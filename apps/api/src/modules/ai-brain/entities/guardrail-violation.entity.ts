import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { GuardrailType } from '@common/enums/guardrail-type.enum';
import { GuardrailAction } from '@common/enums/guardrail-action.enum';

/**
 * Every time GuardrailsService flags a user message or AI output, a row is
 * written here (AI Guardrails requirement) — feeds both the compliance
 * audit trail and the "guardrail triggers" analytics widget.
 */
@Entity('guardrail_violations')
@Index(['tenantId'])
export class GuardrailViolation extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'session_id', type: 'uuid', nullable: true })
  sessionId: string | null;

  @Column({ type: 'enum', enum: GuardrailType })
  type: GuardrailType;

  @Column({ type: 'enum', enum: GuardrailAction })
  action: GuardrailAction;

  @Column({ name: 'triggering_text', type: 'text', nullable: true })
  triggeringText: string | null;

  @Column({ type: 'text', nullable: true })
  details: string | null;
}
