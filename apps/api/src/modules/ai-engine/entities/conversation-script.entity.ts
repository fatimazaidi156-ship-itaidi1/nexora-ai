import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { CaseType } from '@modules/leads/entities/case-type.entity';

/**
 * A no-code-editable conversation script for a given practice area.
 * `scriptJson` holds an ordered list of qualifying questions plus the
 * greeting/closing copy, consumed by ConversationFlowService to drive
 * the state machine without hardcoding firm-specific wording.
 */
@Entity('conversation_scripts')
@Index(['tenantId'])
export class ConversationScript extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'case_type_id', type: 'uuid', nullable: true })
  caseTypeId: string | null;

  @ManyToOne(() => CaseType, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'case_type_id' })
  caseType: CaseType | null;

  @Column({ type: 'jsonb' })
  scriptJson: {
    greeting: string;
    questions: Array<{ id: string; prompt: string; field: string; required: boolean }>;
    closing: string;
    disclaimer: string;
  };

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
