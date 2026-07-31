import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { IntegrationProvider } from '@common/enums/integration-provider.enum';
import { IntegrationStatus } from '@common/enums/integration-status.enum';

/**
 * Stores connection state + encrypted credentials for every third-party
 * integration a firm has connected (Google Calendar, CRM, etc).
 * `credentialsEncrypted` should be encrypted at the application layer
 * before being persisted (e.g. via a KMS-backed encryption service) —
 * left as a plain jsonb column here with the expectation that a
 * production deployment wires in field-level encryption.
 */
@Entity('integrations')
@Index(['tenantId', 'provider'], { unique: true })
export class Integration extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'enum', enum: IntegrationProvider })
  provider: IntegrationProvider;

  @Column({ name: 'credentials_encrypted', type: 'jsonb', nullable: true })
  credentialsEncrypted: Record<string, unknown> | null;

  @Column({ type: 'enum', enum: IntegrationStatus, default: IntegrationStatus.PENDING })
  status: IntegrationStatus;

  @Column({ name: 'last_synced_at', type: 'timestamptz', nullable: true })
  lastSyncedAt: Date | null;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError: string | null;
}
