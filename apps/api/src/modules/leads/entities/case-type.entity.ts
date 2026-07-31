import { Column, Entity, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

/**
 * A practice area configured per firm (e.g. "Personal Injury", "Family Law").
 * Used by the AI intent classifier to match caller intent to a known case type,
 * and to select the appropriate conversation script.
 */
@Entity('case_types')
@Index(['tenantId'])
export class CaseType extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  keywords: string[];

  @Column({ name: 'default_duration_minutes', type: 'int', default: 30 })
  defaultDurationMinutes: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
