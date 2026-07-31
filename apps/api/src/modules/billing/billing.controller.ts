import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { StripeService } from './stripe.service';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';
import { BillingPlan } from '@common/enums/billing-plan.enum';

@Controller('billing')
export class BillingController {
  constructor(private readonly stripeService: StripeService) {}

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @Get('subscription')
  async getSubscription(@CurrentUser() user: AuthenticatedUser) {
    return this.stripeService.getOrCreateSubscriptionRecord(user.tenantId!);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @Post('checkout-session')
  @AuditLog('billing.checkout_session_created')
  async createCheckout(@Body() dto: CreateCheckoutSessionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.stripeService.createCheckoutSession(
      user.tenantId!,
      dto.plan as BillingPlan,
      dto.successUrl,
      dto.cancelUrl,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @Post('portal-session')
  async createPortalSession(@Body('returnUrl') returnUrl: string, @CurrentUser() user: AuthenticatedUser) {
    return this.stripeService.createBillingPortalSession(user.tenantId!, returnUrl);
  }

  /**
   * Stripe webhook receiver. IMPORTANT: this route must receive the RAW
   * request body (not JSON-parsed) for signature verification — see the
   * raw-body exemption wired in main.ts for the `/billing/webhook` path.
   */
  @Public()
  @Post('webhook')
  async webhook(@Req() req: Request, @Headers('stripe-signature') signature: string) {
    await this.stripeService.handleWebhook((req as any).rawBody ?? Buffer.from(JSON.stringify(req.body)), signature);
    return { received: true };
  }
}
