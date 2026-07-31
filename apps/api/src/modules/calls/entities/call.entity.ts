import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { Lead } from '@modules/leads/entities/lead.entity';
import { CallDirection } from '@common/enums/call-direction.enum';
import { CallOutcome } from '@common/enums/call-outcome.enum';

/**
 * A single inbound/outbound phone call handled by the AI voice receptionist
 * (or a human, once transferred). Populated primarily via the voice
 * provider's webhook (see CallsController.handleWebhook).
 */
@Entity('calls')
@Index(['tenantId'])
@Index(['providerCallId'])
export class Call extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'lead_id', type: 'uuid', nullable: true })
  leadId: string | null;

  @ManyToOne(() => Lead, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead | null;

  // The call SID/ID from the voice provider (e.g. Twilio CallSid)
  @Column({ name: 'provider_call_id', type: 'varchar', length: 100, nullable: true })
  providerCallId: string | null;

  @Column({ type: 'enum', enum: CallDirection, default: CallDirection.INBOUND })
  direction: CallDirection;

  @Column({ name: 'from_number', type: 'varchar', length: 30, nullable: true })
  fromNumber: string | null;

  @Column({ name: 'to_number', type: 'varchar', length: 30, nullable: true })
  toNumber: string | null;

  @Column({ type: 'int', default: 0 })
  duration: number; // seconds

  @Column({ name: 'recording_url', type: 'varchar', length: 500, nullable: true })
  recordingUrl: string | null;

  @Column({ type: 'text', nullable: true })
  transcript: string | null;

  @Column({ name: 'ai_summary', type: 'text', nullable: true })
  aiSummary: string | null;

  @Column({ type: 'enum', enum: CallOutcome, default: CallOutcome.IN_PROGRESS })
  outcome: CallOutcome;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date | null;
}
