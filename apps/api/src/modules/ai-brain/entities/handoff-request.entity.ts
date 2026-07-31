import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { User } from '@modules/users/entities/user.entity';
import { HandoffReason } from '@common/enums/handoff-reason.enum';
import { HandoffStatus } from '@common/enums/handoff-status.enum';

/**
 * Formal record of an AI-to-human handoff (Human Handoff requirement).
 * Complements the lighter-weight `chats.status = escalated` flag from
 * Module 2 with a queryable, assignable, SLA-trackable queue.
 */
@Entity('handoff_requests')
@Index(['tenantId', 'status'])
export class HandoffRequest extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'session_id', type: 'uuid', nullable: true })
  sessionId: string | null;

  @Column({ name: 'chat_id', type: 'uuid', nullable: true })
  chatId: string | null;

  @Column({ name: 'call_id', type: 'uuid', nullable: true })
  callId: string | null;

  @Column({ type: 'enum', enum: HandoffReason })
  reason: HandoffReason;

  @Column({ type: 'text', nullable: true })
  context: string | null;

  @Column({ type: 'enum', enum: HandoffStatus, default: HandoffStatus.PENDING })
  status: HandoffStatus;

  @Column({ name: 'acknowledged_by', type: 'uuid', nullable: true })
  acknowledgedBy: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'acknowledged_by' })
  acknowledgedByUser: User | null;

  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true })
  acknowledgedAt: Date | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
