import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { Lead } from '@modules/leads/entities/lead.entity';
import { User } from '@modules/users/entities/user.entity';
import { ChatChannel } from '@common/enums/chat-channel.enum';
import { ChatStatus } from '@common/enums/chat-status.enum';

@Entity('chats')
@Index(['tenantId'])
export class Chat extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'lead_id', type: 'uuid', nullable: true })
  leadId: string | null;

  @ManyToOne(() => Lead, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead | null;

  @Column({ type: 'enum', enum: ChatChannel, default: ChatChannel.WEB_WIDGET })
  channel: ChatChannel;

  // Visitor identifier for anonymous web-widget sessions (browser-generated UUID)
  @Column({ name: 'visitor_id', type: 'varchar', length: 100, nullable: true })
  visitorId: string | null;

  @Column({ type: 'enum', enum: ChatStatus, default: ChatStatus.AI_HANDLING })
  status: ChatStatus;

  // Staff member who took over the chat, if escalated (FR-9)
  @Column({ name: 'assigned_staff_id', type: 'uuid', nullable: true })
  assignedStaffId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_staff_id' })
  assignedStaff: User | null;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;
}
