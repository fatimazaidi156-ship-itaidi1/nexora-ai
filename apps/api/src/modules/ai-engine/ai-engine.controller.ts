import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ScriptsService } from './scripts.service';
import { ConversationFlowService } from './conversation-flow.service';
import { CreateScriptDto, ProcessTurnDto, StartSessionDto } from './dto/create-script.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { Public } from '@common/decorators/public.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Controller()
export class AiEngineController {
  constructor(
    private readonly scriptsService: ScriptsService,
    private readonly conversationFlow: ConversationFlowService,
  ) {}

  // ---------- No-code script editor (Admin Panel) ----------

  @Post('scripts')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @AuditLog('script.create')
  async createScript(@Body() dto: CreateScriptDto, @CurrentUser() user: AuthenticatedUser) {
    return this.scriptsService.create(user.tenantId!, dto);
  }

  @Get('scripts')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async findAllScripts(@CurrentUser() user: AuthenticatedUser) {
    return this.scriptsService.findAll(user.tenantId!);
  }

  @Patch('scripts/:id')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @AuditLog('script.update')
  async updateScript(
    @Param('id') id: string,
    @Body() dto: Partial<CreateScriptDto>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.scriptsService.update(user.tenantId!, id, dto);
  }

  // ---------- Conversation engine (called internally by Calls/Chats, and
  // exposed publicly so a web chat widget can talk to it directly) ----------

  @Public()
  @Post('conversations/:tenantId/start')
  async startSession(@Param('tenantId') tenantId: string, @Body() dto: StartSessionDto) {
    return this.conversationFlow.startSession(tenantId, dto.channel, dto.sourceId ?? null);
  }

  @Public()
  @Post('conversations/:sessionId/turn')
  async processTurn(@Param('sessionId') sessionId: string, @Body() dto: ProcessTurnDto) {
    return this.conversationFlow.processTurn(sessionId, dto.message);
  }
}
