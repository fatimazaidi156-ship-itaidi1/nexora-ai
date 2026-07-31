import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { SystemPromptEngineService } from './system-prompt-engine.service';
import { GenerateReplyDto } from './dto/generate-reply.dto';
import { Public } from '@common/decorators/public.decorator';

/**
 * Public entry point to the AI Brain — CallsService/ChatsService (or a
 * direct widget integration) POST here to get the AI's next reply for a
 * given session. Kept public/tenant-scoped-by-path the same way the
 * Module 2 conversation endpoints are, since callers/chatters aren't
 * authenticated platform users.
 */
@Controller('ai-brain/:tenantId')
export class AiBrainController {
  constructor(private readonly systemPromptEngine: SystemPromptEngineService) {}

  @Public()
  @Post('reply')
  async generateReply(@Param('tenantId') tenantId: string, @Body() dto: GenerateReplyDto) {
    return this.systemPromptEngine.generateReply({
      tenantId,
      sessionId: dto.sessionId,
      contactKey: dto.contactKey,
      userMessage: dto.message,
    });
  }
}
