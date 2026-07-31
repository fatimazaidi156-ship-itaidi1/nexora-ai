import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

/**
 * Durable facts that persist ACROSS conversations for a given lead/contact
 * (Long-term Memory requirement) — distinct from ConversationSession's
 * `collectedData`, which is scoped to a single call/chat. Keyed by a stable
 * identifier (phone or email) so a returning caller is recognized even in
 * a brand-new session.
 */
@Entity('long_term_memories')
@Index(['tenantId', 'contactKey'])
export class LongTermMemory extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  // Normalized phone number or email used to recognize a returning contact
  @Column({ name: 'contact_key', type: 'varchar', length: 255 })
  contactKey: string;

  // e.g. "prefers_email_contact", "previous_case_type", "opted_out_of_sms"
  @Column({ type: 'varchar', length: 100 })
  fact: string;

  @Column({ type: 'text' })
  value: string;

  @Column({ name: 'source_session_id', type: 'uuid', nullable: true })
  sourceSessionId: string | null;
}
