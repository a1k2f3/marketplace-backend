import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { GuestsModule } from './guests.module.js';
import { ChatController } from './chat/chat.controller.js';
import { ChatGateway } from './chat/chat.gateway.js';
import { ChatService } from './chat/chat.service.js';
import { ChatMessage, ChatMessageSchema, Conversation, ConversationSchema } from './chat/chat.schema.js';
import { VendorProfile, VendorSchema } from './vendors/vendor.schema.js';
import { Booking, BookingSchema } from './bookings/booking.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: ChatMessage.name, schema: ChatMessageSchema },
      { name: VendorProfile.name, schema: VendorSchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
    JwtModule.register({}),
    GuestsModule,
  ],
  controllers: [ChatController],
  providers: [ChatGateway, ChatService],
  exports: [ChatService],
})
export class ChatModule {}
