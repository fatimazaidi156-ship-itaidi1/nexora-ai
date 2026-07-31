import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Chat } from './entities/chat.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { ChatsService } from './chats.service';
import { ChatsController } from './chats.controller';
import { ChatsGateway } from './chats.gateway';
import { AiEngineModule } from '@modules/ai-engine/ai-engine.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { CrmModule } from '@modules/integrations/crm/crm.module';
import { LeadsModule } from '@modules/leads/leads.module';
import { UsersModule } from '@modules/users/users.module';
import { AiBrainModule } from '@modules/ai-brain/ai-brain.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Chat, ChatMessage]),
    AiEngineModule,
    NotificationsModule,
    CrmModule,
    LeadsModule,
    UsersModule,
    AiBrainModule,
  ],
  controllers: [ChatsController],
  providers: [ChatsService, ChatsGateway],
  exports: [ChatsService],
})
export class ChatsModule {}
