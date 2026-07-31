import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { Lead } from '@modules/leads/entities/lead.entity';
import { IntegrationProvider } from '@common/enums/integration-provider.enum';
import { SyncStatus } from '@common/enums/sync-status.enum';

@Entity('crm_sync_logs')
@Index(['tenantId'])
export class CrmSyncLog extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'lead_id', type: 'uuid' })
  leadId: string;

  @ManyToOne(() => Lead, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  @Column({ name: 'crm_provider', type: 'enum', enum: IntegrationProvider })
  crmProvider: IntegrationProvider;

  @Column({ type: 'enum', enum: SyncStatus, default: SyncStatus.PENDING })
  syncStatus: SyncStatus;

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, unknown> | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'attempt_count', type: 'int', default: 0 })
  attemptCount: number;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;
}
