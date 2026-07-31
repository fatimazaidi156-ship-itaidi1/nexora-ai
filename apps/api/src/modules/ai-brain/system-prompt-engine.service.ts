import { Injectable, Logger } from '@nestjs/common';
import { AiRouterService } from './ai-router.service';
import { SystemPromptService } from './system-prompt.service';
import { KnowledgeBaseService } from './knowledge-base.service';
import { LongTermMemoryService } from './long-term-memory.service';
import { ConversationMemoryService } from './conversation-memory.service';
import { GuardrailsService } from './guardrails.service';
import { LanguageDetectionService } from './language-detection.service';
import { FaqTrainingService } from './ingestion/faq-training.service';
import { AiProvider } from '@common/enums/ai-provider.enum';
import { GuardrailAction } from '@common/enums/guardrail-action.enum';

export interface GenerateReplyInput {
  tenantId: string;
  sessionId: string;
  contactKey?: string | null; // phone/email, for long-term memory lookup
  userMessage: string;
  extraInstructions?: string; // e.g. current conversation-flow stage guidance from ai-engine
}

export interface GenerateReplyResult {
  reply: string;
  language: string;
  provider: AiProvider;
  guardrailTriggered: boolean;
  usedKnowledgeBase: boolean;
}

/**
 * The composition root of the "AI Brain" — the single entry point that
 * ties together every Module 3 subsystem into one call:
 *
 *   guardrail(input) -> detect language -> recall long-term memory
 *   -> retrieve RAG context -> compose system prompt -> load short-term
 *   memory window -> route to best LLM -> guardrail(output) -> persist turn
 *
 * `ConversationFlowService` (Module 2's ai-engine) can call this directly
 * for open-ended turns (e.g. "the caller asked something outside the
 * scripted qualifying questions") while still owning the higher-level
 * stage state machine itself — the two are complementary, not competing.
 */
@Injectable()
export class SystemPromptEngineService {
  private readonly logger = new Logger(SystemPromptEngineService.name);

  constructor(
    private readonly aiRouter: AiRouterService,
    private readonly systemPromptService: SystemPromptService,
    private readonly knowledgeBaseService: KnowledgeBaseService,
    private readonly longTermMemoryService: LongTermMemoryService,
    private readonly conversationMemory: ConversationMemoryService,
    private readonly guardrailsService: GuardrailsService,
    private readonly languageDetection: LanguageDetectionService,
    private readonly faqTrainingService: FaqTrainingService,
  ) {}

  async generateReply(input: GenerateReplyInput): Promise<GenerateReplyResult> {
    const language = this.languageDetection.detect(input.userMessage);

    const inputCheck = await this.guardrailsService.checkInput(input.tenantId, input.sessionId, input.userMessage);
    if (inputCheck.action === GuardrailAction.BLOCKED) {
      await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'user', input.userMessage, language);
      const reply = inputCheck.safeResponse ?? "I'm not able to help with that.";
      await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'assistant', reply, language);
      return { reply, language, provider: AiProvider.CLAUDE, guardrailTriggered: true, usedKnowledgeBase: false };
    }

    // Fast path: exact FAQ match skips the LLM call entirely (cheap + deterministic)
    const exactFaq = await this.faqTrainingService.findExactMatch(input.tenantId, input.userMessage);
    if (exactFaq) {
      await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'user', input.userMessage, language);
      await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'assistant', exactFaq.answer, language);
      return {
        reply: exactFaq.answer,
        language,
        provider: AiProvider.CLAUDE,
        guardrailTriggered: false,
        usedKnowledgeBase: true,
      };
    }

    const [corePrompt, ragContext, memoryContext, contextWindow] = await Promise.all([
      this.systemPromptService.getActive(input.tenantId),
      this.knowledgeBaseService.retrieveAsContext(input.tenantId, input.userMessage),
      input.contactKey ? this.longTermMemoryService.recallAsContext(input.tenantId, input.contactKey) : null,
      this.conversationMemory.getContextWindow(input.sessionId),
    ]);

    const composedSystemPrompt = this.composeSystemPrompt(corePrompt, language, ragContext, memoryContext, input.extraInstructions);

    await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'user', input.userMessage, language);

    const result = await this.aiRouter.route({
      tenantId: input.tenantId,
      sessionId: input.sessionId,
      taskType: 'conversation',
      systemPrompt: composedSystemPrompt,
      messages: [...contextWindow, { role: 'user', content: input.userMessage }],
      maxTokens: 600,
    });

    const outputCheck = await this.guardrailsService.checkOutput(input.tenantId, input.sessionId, result.text);
    const finalReply = outputCheck.action === GuardrailAction.MODIFIED ? (outputCheck.safeResponse ?? result.text) : result.text;

    await this.conversationMemory.recordTurn(input.tenantId, input.sessionId, 'assistant', finalReply, language);

    return {
      reply: finalReply,
      language,
      provider: result.provider,
      guardrailTriggered: inputCheck.action !== GuardrailAction.ALLOWED || outputCheck.action !== GuardrailAction.ALLOWED,
      usedKnowledgeBase: !!ragContext,
    };
  }

  private composeSystemPrompt(
    corePrompt: string,
    language: string,
    ragContext: string | null,
    memoryContext: string | null,
    extraInstructions?: string,
  ): string {
    const parts = [corePrompt];

    if (language !== 'en') {
      parts.push(`IMPORTANT: Respond in the same language as the user's message (detected: ${language}).`);
    }

    if (memoryContext) {
      parts.push(`Known facts about this contact from previous conversations:\n${memoryContext}`);
    }

    if (ragContext) {
      parts.push(
        `Relevant firm knowledge base excerpts (use these to answer factual questions accurately; cite naturally, don't fabricate beyond them):\n${ragContext}`,
      );
    }

    if (extraInstructions) {
      parts.push(extraInstructions);
    }

    parts.push(
      'Never provide legal advice or predict case outcomes. If asked, politely redirect to scheduling a consultation with an attorney.',
    );

    return parts.join('\n\n');
  }
}
