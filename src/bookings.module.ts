import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from './bookings/booking.schema.js';
import { BookingSlotLock, BookingSlotLockSchema } from './bookings/booking-slot-lock.schema.js';
import { BookingsController } from './bookings/bookings.controller.js';
import { BookingsService } from './bookings/bookings.service.js';
import { MarketplaceService, MarketplaceServiceSchema } from './services/service.schema.js';
import { VendorProfile, VendorSchema } from './vendors/vendor.schema.js';
import { GuestsModule } from './guests.module.js';
import { NotificationsModule } from './notifications.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Booking.name, schema: BookingSchema },
      { name: BookingSlotLock.name, schema: BookingSlotLockSchema },
      { name: MarketplaceService.name, schema: MarketplaceServiceSchema },
      { name: VendorProfile.name, schema: VendorSchema },
    ]),
    JwtModule.register({}),
    GuestsModule,
    NotificationsModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
