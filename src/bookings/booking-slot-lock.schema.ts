import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BookingSlotLockDocument = HydratedDocument<BookingSlotLock>;

@Schema({ collection: 'booking_slot_locks', timestamps: false })
export class BookingSlotLock {
  @Prop({ required: true, index: true })
  vendor: Types.ObjectId;

  @Prop({ required: true })
  slotKey: string;

  @Prop({ type: Types.ObjectId, ref: 'Booking', required: true })
  booking: Types.ObjectId;
}

export const BookingSlotLockSchema =
  SchemaFactory.createForClass(BookingSlotLock);
BookingSlotLockSchema.index({ vendor: 1, slotKey: 1 }, { unique: true });
