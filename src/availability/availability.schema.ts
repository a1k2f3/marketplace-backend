import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AvailabilityDocument = HydratedDocument<VendorAvailability>;

@Schema({ timestamps: true, collection: 'availability' })
export class VendorAvailability {
  @Prop({ type: Types.ObjectId, ref: 'VendorProfile', required: true, index: true })
  vendor: Types.ObjectId;

  @Prop({ required: true, min: 0, max: 6 })
  dayOfWeek: number;

  @Prop({ required: true, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ })
  startTime: string;

  @Prop({ required: true, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ })
  endTime: string;

  @Prop({ default: true })
  isActive: boolean;
}

export const AvailabilitySchema =
  SchemaFactory.createForClass(VendorAvailability);
AvailabilitySchema.index(
  { vendor: 1, dayOfWeek: 1, startTime: 1, endTime: 1 },
  { unique: true },
);
