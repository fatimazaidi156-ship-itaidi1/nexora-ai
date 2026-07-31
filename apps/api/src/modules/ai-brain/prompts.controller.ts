import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SystemPromptService } from './system-prompt.service';
import { PromptManagerService } from './prompt-manager.service';
import { CreateSystemPromptDto, PublishPromptDto } from './dto/create-system-prompt.dto';
import { CreatePromptTemplateDto } from './dto/create-prompt-template.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
@Controller()
export class PromptsController {
  constructor(
    private readonly systemPromptService: SystemPromptService,
    private readonly promptManagerService: PromptManagerService,
  ) {}

  // ---------- System Prompt versioning ----------

  @Post('system-prompts')
  @AuditLog('system_prompt.create_version')
  async createVersion(@Body() dto: CreateSystemPromptDto, @CurrentUser() user: AuthenticatedUser) {
    return this.systemPromptService.createVersion(user.tenantId!, dto.key, dto.content, dto.changeNotes, user.userId);
  }

  @Get('system-prompts/:key/history')
  async history(@Param('key') key: string, @CurrentUser() user: AuthenticatedUser) {
    return this.systemPromptService.getHistory(user.tenantId!, key);
  }

  @Patch('system-prompts/publish')
  @AuditLog('system_prompt.publish')
  async publish(@Body() dto: PublishPromptDto, @CurrentUser() user: AuthenticatedUser) {
    return this.systemPromptService.publish(user.tenantId!, dto.key, dto.version);
  }

  @Patch('system-prompts/rollback')
  @AuditLog('system_prompt.rollback')
  async rollback(@Body() dto: PublishPromptDto, @CurrentUser() user: AuthenticatedUser) {
    return this.systemPromptService.rollback(user.tenantId!, dto.key, dto.version);
  }

  // ---------- Prompt Templates (Prompt Manager) ----------

  @Post('prompt-templates')
  @AuditLog('prompt_template.upsert')
  async upsertTemplate(@Body() dto: CreatePromptTemplateDto, @CurrentUser() user: AuthenticatedUser) {
    return this.promptManagerService.upsert(user.tenantId!, dto);
  }

  @Get('prompt-templates')
  async listTemplates(@CurrentUser() user: AuthenticatedUser) {
    return this.promptManagerService.findAll(user.tenantId!);
  }
}
