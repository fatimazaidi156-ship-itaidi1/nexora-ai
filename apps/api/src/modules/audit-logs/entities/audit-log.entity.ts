import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@common/base.entity';

/**
 * Immutable record of every state-changing action taken by a user (or the
 * AI system actor) in the platform. Never updated or deleted — append-only.
 */
@Entity('audit_logs')
@Index(['tenantId', 'createdAt'])
export class AuditLog extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ name: 'actor_role', type: 'varchar', length: 50, nullable: true })
  actorRole: string | null;

  // e.g. "lead.create", "appointment.cancel", "user.deactivate"
  @Column({ type: 'varchar', length: 100 })
  action: string;

  // e.g. "Lead", "Appointment"
  @Column({ type: 'varchar', length: 100, nullable: true })
  entity: string | null;

  @Column({ name: 'entity_id', type: 'uuid', nullable: true })
  entityId: string | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;
}
