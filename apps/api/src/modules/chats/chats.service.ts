import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Chat } from './entities/chat.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { StartChatDto } from './dto/start-chat.dto';
import { ChatChannel } from '@common/enums/chat-channel.enum';
import { ChatStatus } from '@common/enums/chat-status.enum';
import { MessageSender } from '@common/enums/message-sender.enum';
import { ConversationFlowService } from '@modules/ai-engine/conversation-flow.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { CrmService } from '@modules/integrations/crm/crm.service';
import { LeadsService } from '@modules/leads/leads.service';
import { UsersService } from '@modules/users/users.service';
import { Role } from '@common/enums/role.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';
import { HandoffService } from '@modules/ai-brain/handoff.service';
import { HandoffReason } from '@common/enums/handoff-reason.enum';

export interface ChatTurnResult {
  chatId: string;
  sessionId: string;
  messages: ChatMessage[];
  status: ChatStatus;
}

@Injectable()
export class ChatsService {
  private readonly logger = new Logger(ChatsService.name);
  // sessionId per chat kept in-memory-adjacent via chat metadata would be cleaner;
  // for Module 2 we store the mapping directly on the chat row via a side table
  // substitute: reuse ConversationSession.sourceId = chat.id (set on creation).

  constructor(
    @InjectRepository(Chat)
    private readonly chatsRepository: Repository<Chat>,
    @InjectRepository(ChatMessage)
    private readonly messagesRepository: Repository<ChatMessage>,
    private readonly conversationFlow: ConversationFlowService,
    private readonly notificationsService: NotificationsService,
    private readonly crmService: CrmService,
    private readonly leadsService: LeadsService,
    private readonly usersService: UsersService,
    private readonly handoffService: HandoffService,
  ) {}

  async start(tenantId: string, dto: StartChatDto): Promise<{ chat: Chat; sessionId: string; greeting: ChatMessage }> {
    const chat = await this.chatsRepository.save(
      this.chatsRepository.create({
        tenantId,
        channel: (dto.channel as ChatChannel) ?? ChatChannel.WEB_WIDGET,
        visitorId: dto.visitorId,
        status: ChatStatus.AI_HANDLING,
      }),
    );

    const session = await this.conversationFlow.startSession(tenantId, 'chat', chat.id);
    const firstTurn = await this.conversationFlow.processTurn(session.id, ''); // triggers greeting stage

    const greeting = await this.saveMessage(chat.id, MessageSender.AI, firstTurn.aiMessage);

    return { chat, sessionId: session.id, greeting };
  }

  /**
   * Handles one message from the client. If the chat is currently
   * AI-handled, routes through the conversation engine (FR-3, FR-4, FR-9);
   * if it's been escalated to a human, simply persists the message for the
   * assigned staff member to see and respond to via ChatsGateway.
   */
  async sendClientMessage(tenantId: string, chatId: string, sessionId: string, content: string): Promise<ChatTurnResult> {
    const chat = await this.findById(tenantId, chatId);
    await this.saveMessage(chatId, MessageSender.CLIENT, content);

    if (chat.status === ChatStatus.HUMAN_HANDLING || chat.status === ChatStatus.ESCALATED) {
      const messages = await this.getMessages(chatId);
      return { chatId, sessionId, messages, status: chat.status };
    }

    const turn = await this.conversationFlow.processTurn(sessionId, content);
    const aiMessage = await this.saveMessage(chatId, MessageSender.AI, turn.aiMessage);

    if (turn.leadId) {
      await this.chatsRepository.update(chatId, { leadId: turn.leadId });
    }

    if (turn.escalate) {
      await this.escalate(tenantId, chatId);
    }

    if (turn.stage === 'completed') {
      await this.close(tenantId, chatId);
      if (turn.leadId) {
        const lead = await this.leadsService.findById(tenantId, turn.leadId);
        await this.crmService.syncLead(tenantId, lead);
      }
    }

    const messages = await this.getMessages(chatId);
    return { chatId, sessionId, messages, status: chat.status };
  }

  /** Staff takes over a live chat session (FR-9). */
  async escalate(tenantId: string, chatId: string): Promise<Chat> {
    const chat = await this.findById(tenantId, chatId);
    chat.status = ChatStatus.ESCALATED;
    await this.chatsRepository.save(chat);

    // Formal, assignable handoff record (Module 3) alongside the immediate
    // staff notification below, so escalated chats show up in the shared
    // Human Handoff queue regardless of which transport (call/chat) raised them.
    await this.handoffService.create(tenantId, {
      chatId: chat.id,
      reason: HandoffReason.CLIENT_REQUESTED,
      context: `Live chat ${chat.id} escalated to a human`,
    });

    const staff = (await this.usersService.findAllByTenant(tenantId)).filter(
      (u) => u.role === Role.FIRM_ADMIN || u.role === Role.INTAKE_STAFF,
    );
    for (const member of staff) {
      await this.notificationsService.notifyUrgentLead(
        tenantId,
        { id: member.id, email: member.email },
        `A live chat needs human attention (chat ${chat.id})`,
      );
    }

    return chat;
  }

  async assignStaff(tenantId: string, chatId: string, staffUserId: string): Promise<Chat> {
    const chat = await this.findById(tenantId, chatId);
    chat.assignedStaffId = staffUserId;
    chat.status = ChatStatus.HUMAN_HANDLING;
    return this.chatsRepository.save(chat);
  }

  async sendStaffMessage(tenantId: string, chatId: string, content: string): Promise<ChatMessage> {
    await this.findById(tenantId, chatId); // ensures tenant ownership
    return this.saveMessage(chatId, MessageSender.STAFF, content);
  }

  async close(tenantId: string, chatId: string): Promise<Chat> {
    const chat = await this.findById(tenantId, chatId);
    chat.status = ChatStatus.CLOSED;
    chat.closedAt = new Date();
    return this.chatsRepository.save(chat);
  }

  async findById(tenantId: string, id: string): Promise<Chat> {
    const chat = await this.chatsRepository.findOne({ where: { id, tenantId } });
    if (!chat) throw new NotFoundException(`Chat ${id} not found`);
    return chat;
  }

  async findAll(tenantId: string): Promise<Chat[]> {
    return this.chatsRepository.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  async getMessages(chatId: string): Promise<ChatMessage[]> {
    return this.messagesRepository.find({ where: { chatId }, order: { createdAt: 'ASC' } });
  }

  private async saveMessage(chatId: string, sender: MessageSender, content: string): Promise<ChatMessage> {
    const message = this.messagesRepository.create({ chatId, sender, content });
    return this.messagesRepository.save(message);
  }
}
