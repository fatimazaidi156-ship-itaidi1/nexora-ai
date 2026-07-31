import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Integration } from './entities/integration.entity';
import { CrmSyncLog } from './entities/crm-sync-log.entity';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';
import { ClioProvider } from './providers/clio.provider';
import { HubspotProvider } from './providers/hubspot.provider';
import { GenericWebhookProvider } from './providers/generic-webhook.provider';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { UsersModule } from '@modules/users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([Integration, CrmSyncLog]), NotificationsModule, UsersModule],
  controllers: [CrmController],
  providers: [CrmService, ClioProvider, HubspotProvider, GenericWebhookProvider],
  exports: [CrmService],
})
export class CrmModule {}
