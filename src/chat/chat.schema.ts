import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;
export type ChatMessageDocument = HydratedDocument<ChatMessage>;

@Schema({ timestamps: true, collection: 'conversations' })
export class Conversation {
  @Prop({ type: Types.ObjectId, ref: 'VendorProfile', required: true, index: true })
  vendor: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  customer?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'GuestSession', index: true })
  guestSession?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Booking', index: true })
  booking?: Types.ObjectId;

  @Prop({ type: [Types.ObjectId], default: [], index: true })
  participantIds: Types.ObjectId[];

  @Prop({ default: new Date() })
  lastMessageAt: Date;
}

export const ConversationSchema =
  SchemaFactory.createForClass(Conversation);

@Schema({ timestamps: true, collection: 'messages' })
export class ChatMessage {
  @Prop({ type: Types.ObjectId, ref: 'Conversation', required: true, index: true })
  conversation: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  senderUser?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'GuestSession' })
  senderGuest?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  text: string;

  @Prop({ type: [String], default: [] })
  attachments: string[];

  @Prop({ default: false })
  read: boolean;

  @Prop()
  readAt?: Date;
}

export const ChatMessageSchema =
  SchemaFactory.createForClass(ChatMessage);
ChatMessageSchema.index({ conversation: 1, createdAt: -1 });
