import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BookingDocument = HydratedDocument<Booking>;

export type BookingStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Rescheduled'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

@Schema({ _id: false })
export class BookingStatusChange {
  @Prop({ required: true })
  status: BookingStatus;

  @Prop({ required: true })
  changedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  changedBy?: Types.ObjectId;

  @Prop()
  note?: string;
}

@Schema({ timestamps: true, collection: 'bookings' })
export class Booking {
  @Prop({ required: true, unique: true, index: true })
  reference: string;

  @Prop({ type: Types.ObjectId, ref: 'VendorProfile', required: true, index: true })
  vendor: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'MarketplaceService', required: true, index: true })
  service: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  customer?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'GuestSession', index: true })
  guestSession?: Types.ObjectId;

  @Prop({ trim: true })
  guestName?: string;

  @Prop({ trim: true })
  guestPhone?: string;

  @Prop({ required: true })
  startAt: Date;

  @Prop({ required: true })
  endAt: Date;

  @Prop({ trim: true })
  description?: string;

  @Prop({ trim: true, maxlength: 500 })
  customerLocation?: string;

  @Prop({
    enum: ['Pending', 'Accepted', 'Rejected', 'Rescheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'],
    default: 'Pending',
    index: true,
  })
  status: BookingStatus;

  @Prop({ type: [BookingStatusChange], default: [] })
  statusHistory: BookingStatusChange[];

  @Prop()
  proposedStartAt?: Date;

  @Prop()
  expiresAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);
BookingSchema.index({ vendor: 1, startAt: 1, endAt: 1, status: 1 });
