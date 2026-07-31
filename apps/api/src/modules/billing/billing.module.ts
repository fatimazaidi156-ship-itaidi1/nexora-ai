import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscription } from './entities/subscription.entity';
import { StripeService } from './stripe.service';
import { BillingController } from './billing.controller';
import { TenantsModule } from '@modules/tenants/tenants.module';

@Module({
  imports: [TypeOrmModule.forFeature([Subscription]), TenantsModule],
  controllers: [BillingController],
  providers: [StripeService],
  exports: [StripeService],
})
export class BillingModule {}
