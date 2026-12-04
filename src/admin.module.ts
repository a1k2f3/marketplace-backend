import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './users/user.schema.js';
import { VendorProfile, VendorSchema } from './vendors/vendor.schema.js';
import { MarketplaceService, MarketplaceServiceSchema } from './services/service.schema.js';
import { Booking, BookingSchema } from './bookings/booking.schema.js';
import { Review, ReviewSchema } from './reviews/review.schema.js';
import { AdminUser, AdminUserSchema } from './admin/admin-user.schema.js';
import { AdminActivity, AdminActivitySchema } from './admin/admin-activity.schema.js';
import { AdminAuthService } from './admin/admin-auth.service.js';
import { AdminController } from './admin/admin.controller.js';
import { AdminService } from './admin/admin.service.js';
import { AdminAccountsService } from './admin/admin-accounts.service.js';
import { Category, CategorySchema } from './categories/category.schema.js';
import { Conversation, ConversationSchema, ChatMessage, ChatMessageSchema } from './chat/chat.schema.js';
import { AdminChatService } from './admin/admin-chat.service.js';
import { GuestSession, GuestSessionSchema } from './guests/guest-session.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: VendorProfile.name, schema: VendorSchema },
      { name: MarketplaceService.name, schema: MarketplaceServiceSchema },
      { name: Booking.name, schema: BookingSchema },
      { name: Review.name, schema: ReviewSchema },
      { name: AdminUser.name, schema: AdminUserSchema },
      { name: AdminActivity.name, schema: AdminActivitySchema },
      { name: Category.name, schema: CategorySchema },
      { name: Conversation.name, schema: ConversationSchema },
      { name: ChatMessage.name, schema: ChatMessageSchema },
      { name: GuestSession.name, schema: GuestSessionSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [AdminController],
  providers: [AdminAuthService, AdminService, AdminAccountsService, AdminChatService],
})
export class AdminModule {}
