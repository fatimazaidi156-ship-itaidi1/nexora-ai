import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Exclude } from 'class-transformer';
import { BaseEntity } from '@common/base.entity';
import { Role } from '@common/enums/role.enum';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

@Entity('users')
@Index(['email', 'tenantId'], { unique: true })
export class User extends BaseEntity {
  // Nullable because Super Admins are not scoped to any single tenant
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.users, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant | null;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  @Exclude({ toPlainOnly: true })
  passwordHash: string;

  @Column({ type: 'enum', enum: Role, default: Role.INTAKE_STAFF })
  role: Role;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @Column({ name: 'refresh_token_hash', type: 'varchar', length: 255, nullable: true })
  @Exclude({ toPlainOnly: true })
  refreshTokenHash: string | null;
}
