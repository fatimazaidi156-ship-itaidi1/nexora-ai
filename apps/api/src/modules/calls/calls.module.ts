import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Call } from './entities/call.entity';
import { CallsService } from './calls.service';
import { CallsController } from './calls.controller';
import { TwilioVoiceController } from './twilio-voice.controller';
import { TwilioAdapter } from './adapters/twilio.adapter';
import { AiEngineModule } from '@modules/ai-engine/ai-engine.module';
import { LeadsModule } from '@modules/leads/leads.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { CrmModule } from '@modules/integrations/crm/crm.module';
import { UsersModule } from '@modules/users/users.module';
import { AiBrainModule } from '@modules/ai-brain/ai-brain.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Call]),
    AiEngineModule,
    LeadsModule,
    NotificationsModule,
    CrmModule,
    UsersModule,
    AiBrainModule,
  ],
  controllers: [CallsController, TwilioVoiceController],
  providers: [CallsService, TwilioAdapter],
  exports: [CallsService],
})
export class CallsModule {}
