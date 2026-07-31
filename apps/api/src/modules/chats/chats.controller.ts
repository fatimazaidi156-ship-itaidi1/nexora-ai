import { Body, Controller, Get, Headers, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { StartChatDto } from './dto/start-chat.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatWebhookDto } from './dto/chat-webhook.dto';
import { Public } from '@common/decorators/public.decorator';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';
import { verifyWebhookSignature } from '@common/utils/webhook-signature.util';

@Controller()
export class ChatsController {
  constructor(private readonly chatsService: ChatsService) {}

  // ---------- Public web chat widget endpoints (REST fallback for the WS gateway) ----------

  @Public()
  @Post('chats/:tenantId/start')
  async start(@Param('tenantId') tenantId: string, @Body() dto: StartChatDto) {
    return this.chatsService.start(tenantId, dto);
  }

  @Public()
  @Post('chats/:tenantId/:chatId/messages')
  async sendMessage(
    @Param('tenantId') tenantId: string,
    @Param('chatId') chatId: string,
    @Body() dto: SendMessageDto & { sessionId: string },
  ) {
    return this.chatsService.sendClientMessage(tenantId, chatId, dto.sessionId, dto.content);
  }

  /** Inbound SMS webhook — enables two-way SMS chat (SRS section 3 & 14). */
  @Public()
  @Post('chats/sms/webhook')
  async smsWebhook(@Body() dto: ChatWebhookDto, @Headers('x-webhook-signature') signature: string) {
    verifyWebhookSignature(JSON.stringify(dto), signature);
    // Find-or-create the chat by visitorId=fromNumber, then route through the same engine
    const { chat, sessionId } = await this.chatsService.start(dto.tenantId, {
      visitorId: dto.fromNumber,
      channel: 'sms',
    });
    return this.chatsService.sendClientMessage(dto.tenantId, chat.id, sessionId, dto.body);
  }

  // ---------- Staff dashboard endpoints ----------

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Get('chats')
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.chatsService.findAll(user.tenantId!);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Get('chats/:id/messages')
  async getMessages(@Param('id') id: string) {
    return this.chatsService.getMessages(id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Patch('chats/:id/takeover')
  @AuditLog('chat.staff_takeover')
  async takeover(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chatsService.assignStaff(user.tenantId!, id, user.userId);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Patch('chats/:id/close')
  @AuditLog('chat.close')
  async close(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chatsService.close(user.tenantId!, id);
  }
}
