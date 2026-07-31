import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { ChatsService } from './chats.service';

interface ClientMessagePayload {
  tenantId: string;
  chatId: string;
  sessionId: string;
  content: string;
}

interface StaffMessagePayload {
  tenantId: string;
  chatId: string;
  content: string;
}

/**
 * Real-time transport for live chat (FR-9: staff can take over a live
 * session). The web chat widget and the staff dashboard both connect here;
 * rooms are keyed by chatId so messages fan out to every connected party
 * (client widget + any staff viewing that conversation) instantly.
 *
 * REST endpoints in ChatsController remain the source of truth / fallback
 * for clients that can't hold a WebSocket connection (e.g. simple SMS-driven
 * chat, handled entirely over the webhook instead of this gateway).
 */
@WebSocketGateway({ cors: { origin: '*' }, namespace: '/chats' })
export class ChatsGateway {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatsGateway.name);

  constructor(private readonly chatsService: ChatsService) {}

  @SubscribeMessage('join')
  handleJoin(@MessageBody() data: { chatId: string }, @ConnectedSocket() client: Socket) {
    client.join(data.chatId);
    this.logger.log(`Socket ${client.id} joined chat room ${data.chatId}`);
  }

  @SubscribeMessage('client_message')
  async handleClientMessage(@MessageBody() payload: ClientMessagePayload) {
    const result = await this.chatsService.sendClientMessage(
      payload.tenantId,
      payload.chatId,
      payload.sessionId,
      payload.content,
    );
    this.server.to(payload.chatId).emit('chat_update', result);
    return result;
  }

  @SubscribeMessage('staff_message')
  async handleStaffMessage(@MessageBody() payload: StaffMessagePayload) {
    const message = await this.chatsService.sendStaffMessage(payload.tenantId, payload.chatId, payload.content);
    this.server.to(payload.chatId).emit('new_message', message);
    return message;
  }

  @SubscribeMessage('staff_takeover')
  async handleStaffTakeover(@MessageBody() payload: { tenantId: string; chatId: string; staffUserId: string }) {
    const chat = await this.chatsService.assignStaff(payload.tenantId, payload.chatId, payload.staffUserId);
    this.server.to(payload.chatId).emit('chat_status_changed', { status: chat.status });
    return chat;
  }
}
