import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConversationSession, ConversationChannel, ConversationStage } from './entities/conversation-session.entity';
import { ConversationScript } from './entities/conversation-script.entity';
import { IntentClassifierService } from './intent-classifier.service';
import { LlmClientService } from './llm-client.service';
import { LeadsService } from '@modules/leads/leads.service';
import { LeadSource } from '@common/enums/lead-source.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';
import { SystemPromptEngineService } from '@modules/ai-brain/system-prompt-engine.service';
import { HandoffService } from '@modules/ai-brain/handoff.service';
import { LongTermMemoryService } from '@modules/ai-brain/long-term-memory.service';
import { HandoffReason } from '@common/enums/handoff-reason.enum';

export interface FlowTurnResult {
  sessionId: string;
  stage: ConversationStage;
  aiMessage: string;
  readyForScheduling: boolean;
  escalate: boolean;
  leadId?: string;
}

const DEFAULT_DISCLAIMER =
  'Please note I am an AI assistant and cannot provide legal advice — an attorney from our firm will follow up with you.';

/**
 * Implements the conversation flow defined in the Phase 1 SRS:
 * greeting -> identify case type -> qualifying questions -> urgency check
 * -> collect contact info -> scheduling -> closing.
 *
 * This service is transport-agnostic: CallsService and ChatsService both
 * drive it turn-by-turn, feeding it raw caller/chat text and receiving back
 * the next AI message to speak/send plus flow-control flags.
 */
@Injectable()
export class ConversationFlowService {
  private readonly logger = new Logger(ConversationFlowService.name);

  constructor(
    @InjectRepository(ConversationSession)
    private readonly sessionsRepository: Repository<ConversationSession>,
    @InjectRepository(ConversationScript)
    private readonly scriptsRepository: Repository<ConversationScript>,
    private readonly intentClassifier: IntentClassifierService,
    private readonly llmClient: LlmClientService,
    private readonly leadsService: LeadsService,
    private readonly systemPromptEngine: SystemPromptEngineService,
    private readonly handoffService: HandoffService,
    private readonly longTermMemoryService: LongTermMemoryService,
  ) {}

  async startSession(
    tenantId: string,
    channel: ConversationChannel,
    sourceId: string | null,
  ): Promise<ConversationSession> {
    const session = this.sessionsRepository.create({
      tenantId,
      channel,
      sourceId,
      stage: 'greeting',
      collectedData: {},
      isActive: true,
    });
    return this.sessionsRepository.save(session);
  }

  async getSession(sessionId: string): Promise<ConversationSession> {
    const session = await this.sessionsRepository.findOne({ where: { id: sessionId } });
    if (!session) throw new NotFoundException(`Conversation session ${sessionId} not found`);
    return session;
  }

  /**
   * Processes one turn of the conversation: given the session and the
   * caller/chat's latest message, advances the state machine and returns
   * the next thing the AI should say.
   */
  async processTurn(sessionId: string, userMessage: string): Promise<FlowTurnResult> {
    const session = await this.getSession(sessionId);

    switch (session.stage) {
      case 'greeting':
        return this.handleGreeting(session);

      case 'identify_case_type':
        return this.handleIdentifyCaseType(session, userMessage);

      case 'qualifying_questions':
        return this.handleQualifyingQuestions(session, userMessage);

      case 'urgency_check':
        return this.handleUrgencyCheck(session, userMessage);

      case 'collect_contact_info':
        return this.handleCollectContactInfo(session, userMessage);

      case 'scheduling':
        return {
          sessionId: session.id,
          stage: session.stage,
          aiMessage: 'Let me check our calendar for available times.',
          readyForScheduling: true,
          escalate: false,
        };

      default:
        return {
          sessionId: session.id,
          stage: session.stage,
          aiMessage: 'This conversation has already ended. Is there anything else I can help with?',
          readyForScheduling: false,
          escalate: false,
        };
    }
  }

  private async handleGreeting(session: ConversationSession): Promise<FlowTurnResult> {
    await this.advanceStage(session, 'identify_case_type');
    return {
      sessionId: session.id,
      stage: session.stage,
      aiMessage:
        "Hi, thanks for reaching out! I'm the AI assistant here to help get you connected with the right attorney. Could you tell me briefly what this is regarding?",
      readyForScheduling: false,
      escalate: false,
    };
  }

  private async handleIdentifyCaseType(
    session: ConversationSession,
    userMessage: string,
  ): Promise<FlowTurnResult> {
    const caseType = await this.intentClassifier.classify(session.tenantId, userMessage);

    if (!caseType) {
      // Practice area not matched — hand off to the AI Brain for a natural,
      // knowledge-base-grounded, guardrail-checked reply (e.g. it may find a
      // relevant FAQ or practice-area page the firm has indexed) rather than
      // a single hardcoded decline message. Session stays in this stage for
      // one more attempt at classification.
      const brainReply = await this.systemPromptEngine.generateReply({
        tenantId: session.tenantId,
        sessionId: session.id,
        userMessage,
        extraInstructions:
          "The caller's issue didn't match any of the firm's configured practice areas. " +
          'Politely clarify what they need, or offer to take a message for the team if nothing fits.',
      });

      return {
        sessionId: session.id,
        stage: session.stage,
        aiMessage: brainReply.reply,
        readyForScheduling: false,
        escalate: false,
      };
    }

    session.caseTypeId = caseType.id;
    session.collectedData = { ...session.collectedData, caseSummary: userMessage };
    await this.advanceStage(session, 'qualifying_questions');

    return {
      sessionId: session.id,
      stage: session.stage,
      aiMessage: `Got it — this sounds like a ${caseType.name} matter. Can you tell me what city or county this took place in, or where you're located?`,
      readyForScheduling: false,
      escalate: false,
    };
  }

  private async handleQualifyingQuestions(
    session: ConversationSession,
    userMessage: string,
  ): Promise<FlowTurnResult> {
    session.collectedData = { ...session.collectedData, jurisdiction: userMessage };
    await this.advanceStage(session, 'urgency_check');

    return {
      sessionId: session.id,
      stage: session.stage,
      aiMessage: 'Understood. Is this an urgent matter that needs immediate attention, or can we schedule a standard consultation?',
      readyForScheduling: false,
      escalate: false,
    };
  }

  private async handleUrgencyCheck(
    session: ConversationSession,
    userMessage: string,
  ): Promise<FlowTurnResult> {
    const urgency = this.intentClassifier.detectUrgency(userMessage);
    session.collectedData = { ...session.collectedData, urgency };

    if (urgency === 'emergency') {
      session.collectedData = { ...session.collectedData, urgencyRaw: userMessage };
      await this.advanceStage(session, 'collect_contact_info');

      // Formal, assignable handoff record (Module 3) — complements the
      // `escalate: true` flag below, which the transport layer (Calls/Chats)
      // uses for its own immediate staff notification.
      await this.handoffService.create(session.tenantId, {
        sessionId: session.id,
        reason: HandoffReason.URGENCY_DETECTED,
        context: `Emergency urgency detected in ${session.channel} session: "${userMessage}"`,
      });

      return {
        sessionId: session.id,
        stage: session.stage,
        aiMessage:
          "This sounds urgent — I'm flagging this for our team to call you back right away. Can I get your name and best phone number?",
        readyForScheduling: false,
        escalate: true,
      };
    }

    await this.advanceStage(session, 'collect_contact_info');
    return {
      sessionId: session.id,
      stage: session.stage,
      aiMessage: "Thanks. Let's get you booked in — can I get your full name, phone number, and email address?",
      readyForScheduling: false,
      escalate: false,
    };
  }

  private async handleCollectContactInfo(
    session: ConversationSession,
    userMessage: string,
  ): Promise<FlowTurnResult> {
    const contactInfo = this.extractContactInfo(userMessage);
    session.collectedData = { ...session.collectedData, ...contactInfo };
    await this.advanceStage(session, 'scheduling');

    // Create the Lead record now that we have enough qualifying data
    const lead = await this.leadsService.create(session.tenantId, {
      name: contactInfo.name,
      phone: contactInfo.phone,
      email: contactInfo.email,
      caseTypeId: session.caseTypeId ?? undefined,
      caseSummary: (session.collectedData.caseSummary as string) ?? undefined,
      jurisdiction: (session.collectedData.jurisdiction as string) ?? undefined,
      urgency: this.mapUrgency(session.collectedData.urgency as string),
      source: session.channel === 'voice' ? LeadSource.PHONE_CALL : LeadSource.WEB_CHAT,
      metadata: session.collectedData,
    });

    // Long-term memory (Module 3) — so a returning caller is recognized by
    // phone/email in a future, entirely separate session without re-asking
    // what we already know.
    const contactKey = contactInfo.phone ?? contactInfo.email;
    if (contactKey) {
      await this.longTermMemoryService.remember(
        session.tenantId,
        contactKey,
        'last_case_type',
        lead.caseType?.name ?? (session.collectedData.caseSummary as string) ?? 'unspecified',
        session.id,
      );
      if (contactInfo.name) {
        await this.longTermMemoryService.remember(session.tenantId, contactKey, 'name', contactInfo.name, session.id);
      }
    }

    return {
      sessionId: session.id,
      stage: session.stage,
      aiMessage: `Thanks, ${contactInfo.name ?? 'there'}! Let me check our calendar for available consultation times.`,
      readyForScheduling: true,
      escalate: (session.collectedData.urgency as string) === 'emergency',
      leadId: lead.id,
    };
  }

  async completeSession(sessionId: string, appointmentBooked: boolean): Promise<string> {
    const session = await this.getSession(sessionId);
    session.stage = 'completed';
    session.isActive = false;
    await this.sessionsRepository.save(session);

    return appointmentBooked
      ? `Perfect, you're all set! You'll receive a confirmation shortly. ${DEFAULT_DISCLAIMER}`
      : `No problem — someone from our team will reach out to find a time that works. ${DEFAULT_DISCLAIMER}`;
  }

  /**
   * Generates a concise, structured summary of the full transcript for the
   * lead record and staff dashboard. Falls back to a simple heuristic
   * summary if the LLM call fails.
   */
  async generateSummary(transcript: string): Promise<string> {
    try {
      const systemPrompt =
        'Summarize this law firm intake conversation in 2-4 sentences for the intake staff. ' +
        'Include case type, urgency, and any key facts. Do not give legal advice or analysis.';
      return await this.llmClient.complete(systemPrompt, transcript);
    } catch (err) {
      this.logger.warn(`Summary generation failed, using fallback: ${(err as Error).message}`);
      return transcript.length > 280 ? `${transcript.slice(0, 280)}...` : transcript;
    }
  }

  private async advanceStage(session: ConversationSession, stage: ConversationStage): Promise<void> {
    session.stage = stage;
    await this.sessionsRepository.save(session);
  }

  private mapUrgency(raw?: string): UrgencyLevel {
    switch (raw) {
      case 'emergency':
        return UrgencyLevel.EMERGENCY;
      case 'high':
        return UrgencyLevel.HIGH;
      default:
        return UrgencyLevel.STANDARD;
    }
  }

  /** Very lightweight extraction — Module 6+ can swap in an LLM-based extractor. */
  private extractContactInfo(text: string): { name?: string; phone?: string; email?: string } {
    const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    const phoneMatch = text.match(/(\+?\d[\d\s().-]{7,}\d)/);
    const remaining = text
      .replace(emailMatch?.[0] ?? '', '')
      .replace(phoneMatch?.[0] ?? '', '')
      .trim();

    return {
      name: remaining || undefined,
      phone: phoneMatch?.[0]?.trim(),
      email: emailMatch?.[0]?.trim(),
    };
  }
}
