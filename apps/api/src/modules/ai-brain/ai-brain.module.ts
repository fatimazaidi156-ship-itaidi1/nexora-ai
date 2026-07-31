import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SystemPrompt } from './entities/system-prompt.entity';
import { PromptTemplate } from './entities/prompt-template.entity';
import { LongTermMemory } from './entities/long-term-memory.entity';
import { ConversationTurn } from './entities/conversation-turn.entity';
import { KnowledgeDocument } from './entities/knowledge-document.entity';
import { KnowledgeChunk } from './entities/knowledge-chunk.entity';
import { Faq } from './entities/faq.entity';
import { HandoffRequest } from './entities/handoff-request.entity';
import { GuardrailViolation } from './entities/guardrail-violation.entity';
import { AiUsageLog } from './entities/ai-usage-log.entity';

import { ClaudeProvider } from './providers/claude.provider';
import { OpenAiProvider } from './providers/openai.provider';
import { EmbeddingProvider } from './providers/embedding.provider';

import { AiRouterService } from './ai-router.service';
import { PromptManagerService } from './prompt-manager.service';
import { SystemPromptService } from './system-prompt.service';
import { SystemPromptEngineService } from './system-prompt-engine.service';
import { ConversationMemoryService } from './conversation-memory.service';
import { LongTermMemoryService } from './long-term-memory.service';
import { KnowledgeBaseService } from './knowledge-base.service';
import { GuardrailsService } from './guardrails.service';
import { LanguageDetectionService } from './language-detection.service';
import { HandoffService } from './handoff.service';
import { AiBrainAnalyticsService } from './ai-brain-analytics.service';

import { PdfProcessingService } from './ingestion/pdf-processing.service';
import { FileUploadService } from './ingestion/file-upload.service';
import { WebsiteCrawlerService } from './ingestion/website-crawler.service';
import { FaqTrainingService } from './ingestion/faq-training.service';

import { AiBrainController } from './ai-brain.controller';
import { PromptsController } from './prompts.controller';
import { KnowledgeBaseController } from './knowledge-base.controller';
import { HandoffController } from './handoff.controller';
import { AiBrainAnalyticsController } from './ai-brain-analytics.controller';

import { NotificationsModule } from '@modules/notifications/notifications.module';
import { UsersModule } from '@modules/users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SystemPrompt,
      PromptTemplate,
      LongTermMemory,
      ConversationTurn,
      KnowledgeDocument,
      KnowledgeChunk,
      Faq,
      HandoffRequest,
      GuardrailViolation,
      AiUsageLog,
    ]),
    NotificationsModule,
    UsersModule,
  ],
  controllers: [
    AiBrainController,
    PromptsController,
    KnowledgeBaseController,
    HandoffController,
    AiBrainAnalyticsController,
  ],
  providers: [
    // Providers
    ClaudeProvider,
    OpenAiProvider,
    EmbeddingProvider,
    // Core AI Brain services
    AiRouterService,
    PromptManagerService,
    SystemPromptService,
    SystemPromptEngineService,
    ConversationMemoryService,
    LongTermMemoryService,
    KnowledgeBaseService,
    GuardrailsService,
    LanguageDetectionService,
    HandoffService,
    AiBrainAnalyticsService,
    // Ingestion pipeline
    PdfProcessingService,
    FileUploadService,
    WebsiteCrawlerService,
    FaqTrainingService,
  ],
  exports: [
    AiRouterService,
    SystemPromptEngineService,
    KnowledgeBaseService,
    GuardrailsService,
    ConversationMemoryService,
    LongTermMemoryService,
    HandoffService,
    ClaudeProvider,
    OpenAiProvider,
    EmbeddingProvider,
  ],
})
export class AiBrainModule {}
