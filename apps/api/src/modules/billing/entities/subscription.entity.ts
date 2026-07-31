import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { BillingStatus } from '@common/enums/billing-status.enum';
import { BillingPlan } from '@common/enums/billing-plan.enum';

/**
 * One row per tenant — mirrors the Stripe Subscription object closely
 * enough to answer "is this firm allowed to use the product right now"
 * without calling Stripe on every request, while staying in sync via
 * webhooks (see StripeWebhookService).
 */
@Entity('subscriptions')
@Index(['tenantId'], { unique: true })
export class Subscription extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @OneToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'stripe_customer_id', type: 'varchar', length: 255, nullable: true })
  stripeCustomerId: string | null;

  @Column({ name: 'stripe_subscription_id', type: 'varchar', length: 255, nullable: true })
  stripeSubscriptionId: string | null;

  @Column({ type: 'enum', enum: BillingPlan, default: BillingPlan.STARTER })
  plan: BillingPlan;

  @Column({ type: 'enum', enum: BillingStatus, default: BillingStatus.TRIALING })
  status: BillingStatus;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd: Date | null;

  @Column({ name: 'cancel_at_period_end', type: 'boolean', default: false })
  cancelAtPeriodEnd: boolean;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt: Date | null;
}
