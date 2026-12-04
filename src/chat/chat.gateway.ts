import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Server, Socket } from 'socket.io';
import { Model, Types } from 'mongoose';
import { GuestsService } from '../guests/guests.service.js';
import { Conversation, ConversationDocument, ChatMessage, ChatMessageDocument } from './chat.schema.js';

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly onlineUsers = new Map<string, number>();

  broadcastMessage(conversationId: string, message: unknown) {
    this.server?.to(conversationId).emit('message.received', message);
  }

  constructor(
    @InjectModel(Conversation.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessageDocument>,
    private readonly guests: GuestsService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    const token = this.getBearer(client);
    if (token) {
      try {
        const payload = this.jwt.verify(token, {
          secret:
            this.config.get<string>('JWT_ACCESS_SECRET') ??
            'replace-with-a-long-random-secret',
        }) as { sub: string };
        client.data.userId = payload.sub;
      } catch {
        client.disconnect();
        return;
      }
    }

    const guestToken = client.handshake.auth?.guestSessionToken as
      | string
      | undefined;
    if (guestToken) {
      try {
        const guest = await this.guests.resolve(guestToken);
        client.data.guestSessionId = guest.id;
      } catch {
        client.disconnect();
        return;
      }
    }

    if (!client.data.userId && !client.data.guestSessionId) {
      client.disconnect();
    } else {
      const identity = this.identity(client);
      if (identity) {
        this.onlineUsers.set(
          identity,
          (this.onlineUsers.get(identity) ?? 0) + 1,
        );
        this.server.emit('presence', { identity, online: true });
      }
    }
  }

  handleDisconnect(client: Socket) {
    const identity = this.identity(client);
    if (!identity) return;
    const remaining = Math.max((this.onlineUsers.get(identity) ?? 1) - 1, 0);
    if (remaining === 0) {
      this.onlineUsers.delete(identity);
      this.server.emit('presence', { identity, online: false });
    } else {
      this.onlineUsers.set(identity, remaining);
    }
  }

  @SubscribeMessage('conversation.join')
  async joinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string },
  ) {
    const conversation = await this.conversations.findById(body.conversationId);
    if (!conversation || !this.canAccess(client, conversation)) {
      return { event: 'error', data: { message: 'Conversation access denied' } };
    }
    await client.join(conversation.id);
    const history = await this.messages
      .find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100);
    return { event: 'conversation.history', data: history };
  }

  @SubscribeMessage('message.send')
  async sendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string; text: string; attachments?: string[] },
  ) {
    if (!body.text?.trim()) {
      return { event: 'error', data: { message: 'Message text is required' } };
    }
    const conversation = await this.conversations.findById(body.conversationId);
    if (!conversation || !this.canAccess(client, conversation)) {
      return { event: 'error', data: { message: 'Conversation access denied' } };
    }
    const message = await this.messages.create({
      conversation: conversation._id,
      senderUser: client.data.userId
        ? new Types.ObjectId(client.data.userId)
        : undefined,
      senderGuest: client.data.guestSessionId
        ? new Types.ObjectId(client.data.guestSessionId)
        : undefined,
      text: body.text.trim(),
      attachments: body.attachments ?? [],
    });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    this.server.to(conversation.id).emit('message.received', message);
  }

  @SubscribeMessage('message.read')
  async markRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string },
  ) {
    const conversation = await this.conversations.findById(body.conversationId);
    if (!conversation || !this.canAccess(client, conversation)) return;
    await this.messages.updateMany(
      { conversation: conversation._id, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
    this.server.to(conversation.id).emit('messages.read', {
      conversationId: conversation.id,
      readAt: new Date(),
    });
  }

  private canAccess(client: Socket, conversation: ConversationDocument) {
    if (client.data.userId) {
      return conversation.participantIds.some(
        (id) => id.toString() === client.data.userId,
      );
    }
    if (client.data.guestSessionId) {
      return conversation.guestSession?.toString() === client.data.guestSessionId;
    }
    return false;
  }

  private identity(client: Socket) {
    return (client.data.userId as string | undefined)
      ?? (client.data.guestSessionId as string | undefined);
  }

  private getBearer(client: Socket) {
    const authorization = client.handshake.headers.authorization;
    if (typeof authorization !== 'string') return undefined;
    return authorization.replace(/^Bearer\s+/i, '');
  }
}
