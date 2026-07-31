import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { User } from '@modules/users/entities/user.entity';
import { CaseType } from './case-type.entity';
import { LeadStatus } from '@common/enums/lead-status.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';
import { LeadSource } from '@common/enums/lead-source.enum';

/**
 * Central record for a prospective client. Created automatically by the AI
 * engine at the end of a call/chat, or manually by staff. Every call, chat,
 * and appointment links back to a Lead.
 */
@Entity('leads')
@Index(['tenantId'])
@Index(['tenantId', 'status'])
export class Lead extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'varchar', length: 150, nullable: true })
  name: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ name: 'case_type_id', type: 'uuid', nullable: true })
  caseTypeId: string | null;

  @ManyToOne(() => CaseType, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'case_type_id' })
  caseType: CaseType | null;

  @Column({ name: 'case_summary', type: 'text', nullable: true })
  caseSummary: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  jurisdiction: string | null;

  @Column({ type: 'enum', enum: UrgencyLevel, default: UrgencyLevel.STANDARD })
  urgency: UrgencyLevel;

  @Column({ type: 'enum', enum: LeadSource })
  source: LeadSource;

  @Column({ type: 'enum', enum: LeadStatus, default: LeadStatus.NEW })
  status: LeadStatus;

  @Column({ name: 'assigned_attorney_id', type: 'uuid', nullable: true })
  assignedAttorneyId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_attorney_id' })
  assignedAttorney: User | null;

  // AI-generated post-call/chat summary (Module 2 AI engine output)
  @Column({ name: 'ai_summary', type: 'text', nullable: true })
  aiSummary: string | null;

  // Free-form structured data captured during qualification
  // e.g. { preferredContactMethod, budgetSensitivity, injuryDate, ... }
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @Column({ name: 'lost_reason', type: 'varchar', length: 255, nullable: true })
  lostReason: string | null;
}
