import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Subscription } from './entities/subscription.entity';
import { TenantsService } from '@modules/tenants/tenants.service';
import { BillingPlan } from '@common/enums/billing-plan.enum';
import { BillingStatus } from '@common/enums/billing-status.enum';

/**
 * Stripe integration via direct REST calls (consistent with how every other
 * third-party provider in this codebase is integrated — Twilio, SendGrid,
 * Google Calendar — rather than pulling in the full `stripe` Node SDK).
 * Covers Checkout (self-serve upgrade) + webhook-driven subscription sync.
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly apiKey?: string;
  private readonly webhookSecret?: string;
  private readonly apiBase = 'https://api.stripe.com/v1';
  private readonly priceIds: Record<BillingPlan, string | undefined>;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Subscription)
    private readonly subscriptionsRepository: Repository<Subscription>,
    private readonly tenantsService: TenantsService,
  ) {
    this.apiKey = this.configService.get<string>('stripe.secretKey');
    this.webhookSecret = this.configService.get<string>('stripe.webhookSecret');
    this.priceIds = {
      [BillingPlan.STARTER]: this.configService.get<string>('stripe.priceStarter'),
      [BillingPlan.GROWTH]: this.configService.get<string>('stripe.priceGrowth'),
      [BillingPlan.SCALE]: this.configService.get<string>('stripe.priceScale'),
    };
  }

  get isConfigured(): boolean {
    return !!this.apiKey;
  }

  async getOrCreateSubscriptionRecord(tenantId: string): Promise<Subscription> {
    let sub = await this.subscriptionsRepository.findOne({ where: { tenantId } });
    if (!sub) {
      sub = await this.subscriptionsRepository.save(
        this.subscriptionsRepository.create({
          tenantId,
          plan: BillingPlan.STARTER,
          status: BillingStatus.TRIALING,
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14-day trial
        }),
      );
    }
    return sub;
  }

  async createCheckoutSession(
    tenantId: string,
    plan: BillingPlan,
    successUrl: string,
    cancelUrl: string,
  ): Promise<{ url: string }> {
    if (!this.isConfigured) throw new Error('Stripe is not configured (STRIPE_SECRET_KEY missing)');

    const priceId = this.priceIds[plan];
    if (!priceId) throw new Error(`No Stripe price configured for plan "${plan}"`);

    const tenant = await this.tenantsService.findById(tenantId);
    const sub = await this.getOrCreateSubscriptionRecord(tenantId);

    const customerId = sub.stripeCustomerId ?? (await this.createCustomer(tenant.contactEmail ?? undefined, tenant.name, tenantId));
    if (!sub.stripeCustomerId) {
      sub.stripeCustomerId = customerId;
      await this.subscriptionsRepository.save(sub);
    }

    const body = new URLSearchParams({
      mode: 'subscription',
      customer: customerId,
      success_url: successUrl,
      cancel_url: cancelUrl,
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      'metadata[tenantId]': tenantId,
      'subscription_data[metadata][tenantId]': tenantId,
    });

    const session = await this.stripeRequest('POST', '/checkout/sessions', body);
    return { url: session.url };
  }

  async createBillingPortalSession(tenantId: string, returnUrl: string): Promise<{ url: string }> {
    if (!this.isConfigured) throw new Error('Stripe is not configured');

    const sub = await this.subscriptionsRepository.findOne({ where: { tenantId } });
    if (!sub?.stripeCustomerId) throw new NotFoundException('No Stripe customer on file for this firm yet');

    const body = new URLSearchParams({ customer: sub.stripeCustomerId, return_url: returnUrl });
    const session = await this.stripeRequest('POST', '/billing_portal/sessions', body);
    return { url: session.url };
  }

  /**
   * Verifies the Stripe-Signature header per Stripe's documented HMAC
   * scheme, then applies the event to our local `subscriptions` table.
   * `rawBody` MUST be the raw, unparsed request body — Stripe signs the
   * exact bytes sent, so this endpoint's route must be excluded from the
   * global JSON body parser (see main.ts).
   */
  async handleWebhook(rawBody: Buffer, signatureHeader: string | undefined): Promise<void> {
    if (!this.webhookSecret) {
      this.logger.warn('STRIPE_WEBHOOK_SECRET not set — skipping signature verification (dev only).');
    } else {
      this.verifySignature(rawBody, signatureHeader, this.webhookSecret);
    }

    const event = JSON.parse(rawBody.toString('utf-8'));
    const tenantId: string | undefined =
      event.data?.object?.metadata?.tenantId ?? event.data?.object?.subscription_data?.metadata?.tenantId;

    switch (event.type) {
      case 'checkout.session.completed':
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const obj = event.data.object;
        if (!tenantId) break;
        const sub = await this.getOrCreateSubscriptionRecord(tenantId);
        sub.stripeCustomerId = obj.customer ?? sub.stripeCustomerId;
        sub.stripeSubscriptionId = obj.subscription ?? obj.id ?? sub.stripeSubscriptionId;
        sub.status = this.mapStripeStatus(obj.status);
        sub.currentPeriodEnd = obj.current_period_end ? new Date(obj.current_period_end * 1000) : sub.currentPeriodEnd;
        sub.cancelAtPeriodEnd = !!obj.cancel_at_period_end;
        await this.subscriptionsRepository.save(sub);
        break;
      }
      case 'customer.subscription.deleted': {
        if (!tenantId) break;
        const sub = await this.getOrCreateSubscriptionRecord(tenantId);
        sub.status = BillingStatus.CANCELED;
        await this.subscriptionsRepository.save(sub);
        break;
      }
      case 'invoice.payment_failed': {
        if (!tenantId) break;
        const sub = await this.getOrCreateSubscriptionRecord(tenantId);
        sub.status = BillingStatus.PAST_DUE;
        await this.subscriptionsRepository.save(sub);
        break;
      }
      default:
        this.logger.log(`Unhandled Stripe event type: ${event.type}`);
    }
  }

  private mapStripeStatus(status: string): BillingStatus {
    switch (status) {
      case 'active':
        return BillingStatus.ACTIVE;
      case 'trialing':
        return BillingStatus.TRIALING;
      case 'past_due':
        return BillingStatus.PAST_DUE;
      case 'canceled':
        return BillingStatus.CANCELED;
      default:
        return BillingStatus.INCOMPLETE;
    }
  }

  private verifySignature(rawBody: Buffer, signatureHeader: string | undefined, secret: string): void {
    if (!signatureHeader) throw new Error('Missing Stripe-Signature header');

    const parts = Object.fromEntries(signatureHeader.split(',').map((p) => p.split('=') as [string, string]));
    const timestamp = parts['t'];
    const signature = parts['v1'];
    if (!timestamp || !signature) throw new Error('Malformed Stripe-Signature header');

    const signedPayload = `${timestamp}.${rawBody.toString('utf-8')}`;
    const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      throw new Error('Stripe webhook signature verification failed');
    }
  }

  private async createCustomer(email: string | undefined, name: string, tenantId: string): Promise<string> {
    const body = new URLSearchParams({ name, 'metadata[tenantId]': tenantId });
    if (email) body.set('email', email);
    const customer = await this.stripeRequest('POST', '/customers', body);
    return customer.id;
  }

  private async stripeRequest(method: string, path: string, body: URLSearchParams): Promise<any> {
    const response = await fetch(`${this.apiBase}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    const data = await response.json();
    if (!response.ok) {
      this.logger.error(`Stripe API error on ${path}: ${JSON.stringify(data)}`);
      throw new Error(data.error?.message || `Stripe request to ${path} failed`);
    }
    return data;
  }
}
