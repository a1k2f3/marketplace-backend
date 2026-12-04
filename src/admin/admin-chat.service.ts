import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ChatMessage,
  ChatMessageDocument,
  Conversation,
  ConversationDocument,
} from '../chat/chat.schema.js';

@Injectable()
export class AdminChatService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessageDocument>,
  ) {}

  async listConversations() {
    return this.conversations
      .find()
      .populate({ path: 'vendor', select: 'businessName' })
      .populate({ path: 'customer', select: 'name phone' })
      .populate({ path: 'guestSession', select: 'name phone' })
      .populate({ path: 'booking', select: 'reference', populate: { path: 'service', select: 'title' } })
      .sort({ lastMessageAt: -1 })
      .limit(100)
      .lean();
  }

  async listMessages(conversationId: string) {
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation was not found');
    }
    const exists = await this.conversations.exists({ _id: conversationId });
    if (!exists) throw new NotFoundException('Conversation was not found');
    return this.messages
      .find({ conversation: new Types.ObjectId(conversationId) })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
  }
}
