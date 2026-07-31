import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HandoffRequest } from './entities/handoff-request.entity';
import { HandoffReason } from '@common/enums/handoff-reason.enum';
import { HandoffStatus } from '@common/enums/handoff-status.enum';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { UsersService } from '@modules/users/users.service';
import { Role } from '@common/enums/role.enum';

export interface CreateHandoffInput {
  sessionId?: string | null;
  chatId?: string | null;
  callId?: string | null;
  reason: HandoffReason;
  context?: string;
}

/**
 * Human Handoff requirement: a formal, assignable, SLA-trackable queue for
 * AI-to-human escalations, layered on top of the lighter-weight
 * `chats.status = escalated` flag from Module 2. Notifies available staff
 * immediately on creation.
 */
@Injectable()
export class HandoffService {
  constructor(
    @InjectRepository(HandoffRequest)
    private readonly handoffRepository: Repository<HandoffRequest>,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
  ) {}

  async create(tenantId: string, input: CreateHandoffInput): Promise<HandoffRequest> {
    const handoff = this.handoffRepository.create({
      tenantId,
      sessionId: input.sessionId ?? null,
      chatId: input.chatId ?? null,
      callId: input.callId ?? null,
      reason: input.reason,
      context: input.context ?? null,
      status: HandoffStatus.PENDING,
    });
    const saved = await this.handoffRepository.save(handoff);

    const staff = (await this.usersService.findAllByTenant(tenantId)).filter(
      (u) => u.role === Role.FIRM_ADMIN || u.role === Role.INTAKE_STAFF,
    );
    for (const member of staff) {
      await this.notificationsService.notifyUrgentLead(
        tenantId,
        { id: member.id, email: member.email },
        `Human handoff requested (${input.reason}): ${input.context ?? 'no additional context'}`,
      );
    }

    return saved;
  }

  async acknowledge(tenantId: string, id: string, staffUserId: string): Promise<HandoffRequest> {
    const handoff = await this.findById(tenantId, id);
    handoff.status = HandoffStatus.ACKNOWLEDGED;
    handoff.acknowledgedBy = staffUserId;
    handoff.acknowledgedAt = new Date();
    return this.handoffRepository.save(handoff);
  }

  async resolve(tenantId: string, id: string): Promise<HandoffRequest> {
    const handoff = await this.findById(tenantId, id);
    handoff.status = HandoffStatus.RESOLVED;
    handoff.resolvedAt = new Date();
    return this.handoffRepository.save(handoff);
  }

  async findQueue(tenantId: string): Promise<HandoffRequest[]> {
    return this.handoffRepository.find({
      where: { tenantId, status: HandoffStatus.PENDING },
      order: { createdAt: 'ASC' },
    });
  }

  async findById(tenantId: string, id: string): Promise<HandoffRequest> {
    const handoff = await this.handoffRepository.findOne({ where: { id, tenantId } });
    if (!handoff) throw new NotFoundException(`Handoff request ${id} not found`);
    return handoff;
  }

  /** Average time-to-acknowledge in seconds, over resolved/acknowledged requests — feeds analytics. */
  async getAverageResponseTimeSeconds(tenantId: string): Promise<number | null> {
    const handoffs = await this.handoffRepository.find({
      where: { tenantId },
    });
    const withAck = handoffs.filter((h) => h.acknowledgedAt);
    if (withAck.length === 0) return null;

    const totalSeconds = withAck.reduce(
      (sum, h) => sum + (h.acknowledgedAt!.getTime() - h.createdAt.getTime()) / 1000,
      0,
    );
    return Math.round(totalSeconds / withAck.length);
  }
}
