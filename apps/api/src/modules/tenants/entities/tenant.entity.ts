import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { TenantStatus } from '@common/enums/tenant-status.enum';
import { User } from '@modules/users/entities/user.entity';

@Entity('tenants')
export class Tenant extends BaseEntity {
  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  subdomain: string;

  @Column({ type: 'varchar', length: 50, default: 'starter' })
  planType: string;

  @Column({ type: 'varchar', length: 100, default: 'UTC' })
  timezone: string;

  @Column({ type: 'jsonb', nullable: true })
  businessHours: Record<string, { open: string; close: string; closed?: boolean }> | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logoUrl: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  contactEmail: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  contactPhone: string | null;

  @Column({ type: 'enum', enum: TenantStatus, default: TenantStatus.TRIAL })
  status: TenantStatus;

  @OneToMany(() => User, (user) => user.tenant)
  users: User[];
}
