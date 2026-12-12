import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ChatMessage,
  ChatMessageDocument,
  Conversation,
  ConversationDocument,
} from './chat.schema.js';
import { VendorProfile, VendorDocument } from '../vendors/vendor.schema.js';
import { Booking, BookingDocument } from '../bookings/booking.schema.js';
import { GuestsService } from '../guests/guests.service.js';
import { ChatGateway } from './chat.gateway.js';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessageDocument>,
    @InjectModel(VendorProfile.name)
    private readonly vendors: Model<VendorDocument>,
    @InjectModel(Booking.name)
    private readonly bookings: Model<BookingDocument>,
    private readonly guests: GuestsService,
    private readonly gateway: ChatGateway,
  ) {}

  async createForUser(userId: string, vendorId: string, bookingId?: string) {
    const vendor = await this.vendors.findOne({ _id: vendorId, approvalStatus: 'Approved' });
    if (!vendor) throw new NotFoundException('Vendor was not found');
    let booking;
    if (bookingId) {
      booking = await this.bookings.findOne({
        _id: bookingId,
        vendor: vendor._id,
        customer: new Types.ObjectId(userId),
      });
      if (!booking) throw new ForbiddenException('Booking access denied');
    }
    const participants = [new Types.ObjectId(userId), vendor.user];
    return this.conversations.findOneAndUpdate(
      {
        vendor: vendor._id,
        customer: new Types.ObjectId(userId),
        booking: booking?._id ?? { $exists: false },
      },
      {
        $setOnInsert: {
          vendor: vendor._id,
          customer: new Types.ObjectId(userId),
          booking: booking?._id,
          participantIds: participants,
          lastMessageAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).populate('vendor');
  }

  async createForGuest(guestToken: string, vendorId: string, bookingId?: string) {
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    const guest = await this.guests.resolve(guestToken);
    const vendor = await this.vendors.findOne({ _id: vendorId, approvalStatus: 'Approved' });
    if (!vendor) throw new NotFoundException('Vendor was not found');
    let booking;
    if (bookingId) {
      booking = await this.bookings.findOne({
        _id: bookingId,
        vendor: vendor._id,
        guestSession: guest._id,
      });
      if (!booking) throw new ForbiddenException('Booking access denied');
    }
    return this.conversations.findOneAndUpdate(
      {
        vendor: vendor._id,
        guestSession: guest._id,
        booking: booking?._id ?? { $exists: false },
      },
      {
        $setOnInsert: {
          vendor: vendor._id,
          guestSession: guest._id,
          booking: booking?._id,
          participantIds: [vendor.user],
          lastMessageAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).populate('vendor');
  }

  async findForUser(userId: string) {
    return this.conversations
      .find({ participantIds: new Types.ObjectId(userId) })
      .populate('vendor')
      .populate({ path: 'guestSession', select: 'name phone' })
      .populate({ path: 'booking', populate: { path: 'service' } })
      .sort({ lastMessageAt: -1 });
  }

  async history(conversationId: string, userId: string) {
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation was not found');
    }
    const conversation = await this.conversations.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation was not found');
    if (!conversation.participantIds.some((id) => id.toString() === userId)) {
      throw new ForbiddenException('Conversation access denied');
    }
    await this.messages.updateMany(
      {
        conversation: conversation._id,
        senderUser: { $ne: new Types.ObjectId(userId) },
        read: false,
      },
      { $set: { read: true, readAt: new Date() } },
    );
    const messages = await this.messages
      .find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100);
    return messages.map((message) => ({
      ...message.toObject(),
      isMine: message.senderUser?.toString() === userId,
    }));
  }

  async sendMessage(conversationId: string, userId: string, text: string) {
    const messageText = this.validateMessageText(text);
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation was not found');
    }
    const conversation = await this.conversations.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation was not found');
    if (!conversation.participantIds.some((id) => id.toString() === userId)) {
      throw new ForbiddenException('Conversation access denied');
    }

    const message = await this.messages.create({
      conversation: conversation._id,
      senderUser: new Types.ObjectId(userId),
      text: messageText,
    });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    this.gateway.broadcastMessage(conversation.id, message);
    return { ...message.toObject(), isMine: true };
  }

  async guestHistory(conversationId: string, guestToken?: string) {
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation was not found');
    }
    const guest = await this.guests.resolve(guestToken);
    const conversation = await this.conversations.findOne({
      _id: conversationId,
      guestSession: guest._id,
    });
    if (!conversation) throw new NotFoundException('Conversation was not found');
    await this.messages.updateMany(
      {
        conversation: conversation._id,
        senderGuest: { $ne: guest._id },
        read: false,
      },
      { $set: { read: true, readAt: new Date() } },
    );
    const messages = await this.messages
      .find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100);
    return messages.map((message) => ({
      ...message.toObject(),
      isMine: message.senderGuest?.toString() === guest.id,
    }));
  }

  async sendGuestMessage(conversationId: string, guestToken: string, text: string) {
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation was not found');
    }
    const messageText = this.validateMessageText(text);
    const guest = await this.guests.resolve(guestToken);
    const conversation = await this.conversations.findOne({
      _id: conversationId,
      guestSession: guest._id,
    });
    if (!conversation) throw new NotFoundException('Conversation was not found');

    const message = await this.messages.create({
      conversation: conversation._id,
      senderGuest: guest._id,
      text: messageText,
    });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    this.gateway.broadcastMessage(conversation.id, message);
    return { ...message.toObject(), isMine: true };
  }

  private validateMessageText(text: string) {
    const messageText = text?.trim();
    if (!messageText || messageText.length > 4000) {
      throw new BadRequestException('Message must contain 1 to 4000 characters');
    }
    return messageText;
  }
}
