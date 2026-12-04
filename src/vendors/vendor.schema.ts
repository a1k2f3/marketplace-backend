import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VendorDocument = HydratedDocument<VendorProfile>;

@Schema({ timestamps: true, collection: 'vendors' })
export class VendorProfile {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true })
  user: Types.ObjectId;

  @Prop({ required: true, trim: true })
  businessName: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ trim: true })
  phone: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true })
  area?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
  })
  location: { type: 'Point'; coordinates: [number, number] };

  @Prop({ enum: ['Pending', 'Approved', 'Rejected', 'Suspended', 'Verification Required'], default: 'Pending', index: true })
  approvalStatus: string;

  @Prop({ trim: true })
  rejectionReason?: string;

  @Prop({ default: false })
  verified: boolean;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ default: 0 })
  averageRating: number;

  @Prop({ default: 0 })
  reviewCount: number;

  createdAt: Date;
  updatedAt: Date;
}

export const VendorSchema = SchemaFactory.createForClass(VendorProfile);
VendorSchema.index({ location: '2dsphere' });
