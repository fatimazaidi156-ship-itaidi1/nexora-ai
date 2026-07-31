import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

export type ConversationChannel = 'voice' | 'chat';

export type ConversationStage =
  | 'greeting'
  | 'identify_case_type'
  | 'qualifying_questions'
  | 'urgency_check'
  | 'collect_contact_info'
  | 'scheduling'
  | 'closing'
  | 'completed'
  | 'escalated';

/**
 * Tracks the live state of one AI conversation (voice call or chat session)
 * as it moves through the flow defined in ConversationFlowService. This is
 * the "memory" the AI engine reads/writes on every turn.
 */
@Entity('conversation_sessions')
@Index(['tenantId'])
export class ConversationSession extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'varchar', length: 10 })
  channel: ConversationChannel;

  // FK to calls.id or chats.id depending on `channel` (polymorphic, not a hard FK)
  @Column({ name: 'source_id', type: 'uuid', nullable: true })
  sourceId: string | null;

  @Column({ type: 'varchar', length: 30, default: 'greeting' })
  stage: ConversationStage;

  @Column({ name: 'case_type_id', type: 'uuid', nullable: true })
  caseTypeId: string | null;

  // Answers collected so far, keyed by script question `field`
  @Column({ type: 'jsonb', default: () => "'{}'" })
  collectedData: Record<string, unknown>;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
