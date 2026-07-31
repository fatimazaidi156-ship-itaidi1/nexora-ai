import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationScript } from './entities/conversation-script.entity';
import { ConversationSession } from './entities/conversation-session.entity';
import { LlmClientService } from './llm-client.service';
import { IntentClassifierService } from './intent-classifier.service';
import { ConversationFlowService } from './conversation-flow.service';
import { ScriptsService } from './scripts.service';
import { AiEngineController } from './ai-engine.controller';
import { LeadsModule } from '@modules/leads/leads.module';
import { AiBrainModule } from '@modules/ai-brain/ai-brain.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ConversationScript, ConversationSession]),
    LeadsModule,
    AiBrainModule,
  ],
  controllers: [AiEngineController],
  providers: [LlmClientService, IntentClassifierService, ConversationFlowService, ScriptsService],
  exports: [ConversationFlowService, LlmClientService, IntentClassifierService],
})
export class AiEngineModule {}
