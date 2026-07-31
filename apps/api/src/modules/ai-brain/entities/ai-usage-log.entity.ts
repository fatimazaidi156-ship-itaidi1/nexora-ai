import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { AiProvider } from '@common/enums/ai-provider.enum';

/**
 * One row per LLM call (AI Router + Conversation Analytics requirements) —
 * which provider/model handled it, latency, token counts (when available),
 * and whether it succeeded, so AiRouterService's model selection and the
 * admin analytics dashboard both have real usage data to work from.
 */
@Entity('ai_usage_logs')
@Index(['tenantId', 'createdAt'])
export class AiUsageLog extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'session_id', type: 'uuid', nullable: true })
  sessionId: string | null;

  @Column({ type: 'enum', enum: AiProvider })
  provider: AiProvider;

  @Column({ type: 'varchar', length: 100 })
  model: string;

  // What kind of call this was — helps the router evaluate per-task performance
  @Column({ type: 'varchar', length: 50 })
  taskType: string; // 'conversation' | 'classification' | 'summary' | 'embedding'

  @Column({ name: 'latency_ms', type: 'int', nullable: true })
  latencyMs: number | null;

  @Column({ name: 'input_tokens', type: 'int', nullable: true })
  inputTokens: number | null;

  @Column({ name: 'output_tokens', type: 'int', nullable: true })
  outputTokens: number | null;

  @Column({ type: 'boolean', default: true })
  success: boolean;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;
}
