import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

/**
 * Reusable, parameterized prompt snippets (Prompt Manager requirement) —
 * e.g. a "qualifying_question" template with {{caseType}} and {{firmName}}
 * placeholders, composed together by SystemPromptEngineService at runtime.
 */
@Entity('prompt_templates')
@Index(['tenantId'])
export class PromptTemplate extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  // e.g. "Hi {{clientName}}, thanks for reaching out to {{firmName}}..."
  @Column({ type: 'text' })
  template: string;

  // Declares which {{placeholders}} this template expects, for admin UI validation
  @Column({ type: 'jsonb', default: () => "'[]'" })
  variables: string[];

  @Column({ type: 'varchar', length: 10, default: 'en' })
  language: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
