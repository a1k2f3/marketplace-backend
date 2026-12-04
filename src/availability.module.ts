import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AvailabilityController } from './availability/availability.controller.js';
import { AvailabilityService } from './availability/availability.service.js';
import { AvailabilitySchema, VendorAvailability } from './availability/availability.schema.js';
import { VendorsModule } from './vendors.module.js';
import { Booking, BookingSchema } from './bookings/booking.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: VendorAvailability.name, schema: AvailabilitySchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
    VendorsModule,
  ],
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
