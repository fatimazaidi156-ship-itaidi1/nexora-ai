import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { PromptStatus } from '@common/enums/prompt-status.enum';

/**
 * Versioned system prompt for the AI receptionist (Prompt Versioning
 * requirement). Every edit creates a NEW row rather than mutating an
 * existing one, so the full history is preserved and a firm can roll back
 * instantly by re-publishing an older version.
 */
@Entity('system_prompts')
@Index(['tenantId'])
@Index(['tenantId', 'key', 'version'], { unique: true })
export class SystemPrompt extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  // Logical prompt identifier, e.g. "receptionist_core", "urgency_classifier"
  @Column({ type: 'varchar', length: 100 })
  key: string;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'text' })
  content: string;

  // Free-form notes describing what changed in this version
  @Column({ name: 'change_notes', type: 'text', nullable: true })
  changeNotes: string | null;

  @Column({ type: 'enum', enum: PromptStatus, default: PromptStatus.DRAFT })
  status: PromptStatus;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
}
