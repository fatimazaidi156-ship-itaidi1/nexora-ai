import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Call } from './entities/call.entity';
import { CallWebhookDto } from './dto/call-webhook.dto';
import { CallDirection } from '@common/enums/call-direction.enum';
import { CallOutcome } from '@common/enums/call-outcome.enum';
import { ConversationFlowService } from '@modules/ai-engine/conversation-flow.service';
import { LeadsService } from '@modules/leads/leads.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { CrmService } from '@modules/integrations/crm/crm.service';
import { UsersService } from '@modules/users/users.service';
import { Role } from '@common/enums/role.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';
import { HandoffService } from '@modules/ai-brain/handoff.service';
import { HandoffReason } from '@common/enums/handoff-reason.enum';

@Injectable()
export class CallsService {
  private readonly logger = new Logger(CallsService.name);

  constructor(
    @InjectRepository(Call)
    private readonly callsRepository: Repository<Call>,
    private readonly conversationFlow: ConversationFlowService,
    private readonly leadsService: LeadsService,
    private readonly notificationsService: NotificationsService,
    private readonly crmService: CrmService,
    private readonly usersService: UsersService,
    private readonly handoffService: HandoffService,
  ) {}

  async findAll(tenantId: string) {
    return this.callsRepository.find({ where: { tenantId }, relations: ['lead'], order: { createdAt: 'DESC' } });
  }

  async findById(tenantId: string, id: string): Promise<Call> {
    const call = await this.callsRepository.findOne({ where: { id, tenantId }, relations: ['lead'] });
    if (!call) throw new NotFoundException(`Call ${id} not found`);
    return call;
  }

  async getTranscript(tenantId: string, id: string): Promise<{ transcript: string | null }> {
    const call = await this.findById(tenantId, id);
    return { transcript: call.transcript };
  }

  /**
   * Normalized webhook handler — the voice provider's raw payload (Twilio,
   * etc.) should be adapted into CallWebhookDto by a provider-specific
   * controller-level transform before reaching this method (FR-1, FR-2, FR-11).
   */
  async handleWebhookEvent(dto: CallWebhookDto): Promise<Call> {
    let call = await this.callsRepository.findOne({
      where: { tenantId: dto.tenantId, providerCallId: dto.providerCallId },
    });

    if (!call) {
      call = this.callsRepository.create({
        tenantId: dto.tenantId,
        providerCallId: dto.providerCallId,
        direction: CallDirection.INBOUND,
        fromNumber: dto.fromNumber ?? null,
        toNumber: dto.toNumber ?? null,
        outcome: CallOutcome.IN_PROGRESS,
        startedAt: new Date(),
      });

      // Kick off a new AI conversation session for this call (FR-1)
      const session = await this.conversationFlow.startSession(dto.tenantId, 'voice', null);
      call = await this.callsRepository.save(call);
      // Session -> Call linkage stored in the session's sourceId retroactively
      // (kept simple here; a dedicated join table can replace this in a later module)
      this.logger.log(`Started conversation session ${session.id} for call ${call.id}`);
    }

    switch (dto.event) {
      case 'no-answer':
      case 'busy':
      case 'failed':
        call.outcome = CallOutcome.MISSED;
        call.endedAt = new Date();
        await this.handleMissedCall(call);
        break;

      case 'voicemail':
        call.outcome = CallOutcome.VOICEMAIL;
        call.endedAt = new Date();
        break;

      case 'completed':
        call.duration = dto.duration ?? call.duration;
        call.recordingUrl = dto.recordingUrl ?? call.recordingUrl;
        call.transcript = dto.transcript ?? call.transcript;
        call.endedAt = new Date();
        await this.callsRepository.save(call);
        await this.handleCallCompleted(call);
        break;

      default:
        break; // 'ringing' / 'in-progress' just keep the row alive
    }

    return this.callsRepository.save(call);
  }

  /** Runs post-call processing: AI summary, lead linkage, urgent-lead alerting, CRM sync (FR-7, FR-10, FR-14). */
  private async handleCallCompleted(call: Call): Promise<void> {
    if (call.transcript) {
      const summary = await this.conversationFlow.generateSummary(call.transcript);
      call.aiSummary = summary;
      await this.callsRepository.save(call);

      if (call.leadId) {
        await this.leadsService.attachAiSummary(call.leadId, summary);
      }
    }

    call.outcome = call.leadId ? CallOutcome.QUALIFIED_LEAD : CallOutcome.NOT_QUALIFIED;
    await this.callsRepository.save(call);

    if (call.leadId) {
      const lead = await this.leadsService.findById(call.tenantId, call.leadId);

      // Urgent lead alert (FR-10)
      if (lead.urgency === UrgencyLevel.EMERGENCY || lead.urgency === UrgencyLevel.HIGH) {
        await this.handoffService.create(call.tenantId, {
          callId: call.id,
          reason: HandoffReason.URGENCY_DETECTED,
          context: `Urgent call from ${lead.name ?? 'unknown caller'}: ${lead.caseSummary ?? 'no summary'} (urgency: ${lead.urgency})`,
        });

        const staff = (await this.usersService.findAllByTenant(call.tenantId)).filter(
          (u) => u.role === Role.FIRM_ADMIN || u.role === Role.INTAKE_STAFF,
        );
        for (const member of staff) {
          await this.notificationsService.notifyUrgentLead(
            call.tenantId,
            { id: member.id, email: member.email },
            `${lead.name ?? 'Unknown'} — ${lead.caseSummary ?? 'no summary'} (urgency: ${lead.urgency})`,
          );
        }
      }

      // CRM push (FR-7)
      await this.crmService.syncLead(call.tenantId, lead);
    }
  }

  /** Missed-call text-back automation (SRS section 14). */
  private async handleMissedCall(call: Call): Promise<void> {
    if (call.fromNumber) {
      await this.notificationsService.notifyMissedCall(
        call.tenantId,
        call.fromNumber,
        `https://app.nexora.ai/book/${call.tenantId}`,
      );
    }
  }

  /** Links a Lead created mid-call (by the AI engine) back onto the Call row. */
  async attachLead(callId: string, leadId: string): Promise<void> {
    await this.callsRepository.update(callId, { leadId });
  }

  /**
   * Creates (or returns the existing) Call row for a live Twilio voice
   * session, used by TwilioVoiceController at the start of a real-time
   * call — distinct from `handleWebhookEvent`, which processes the
   * post-call batch webhook (recording/transcript/duration).
   */
  async registerInboundTwilioCall(
    tenantId: string,
    providerCallId: string,
    fromNumber?: string,
    toNumber?: string,
  ): Promise<Call> {
    let call = await this.callsRepository.findOne({ where: { tenantId, providerCallId } });
    if (call) return call;

    call = this.callsRepository.create({
      tenantId,
      providerCallId,
      direction: CallDirection.INBOUND,
      fromNumber: fromNumber ?? null,
      toNumber: toNumber ?? null,
      outcome: CallOutcome.IN_PROGRESS,
      startedAt: new Date(),
    });
    return this.callsRepository.save(call);
  }
}
