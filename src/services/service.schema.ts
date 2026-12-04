import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MarketplaceServiceDocument = HydratedDocument<MarketplaceService>;

@Schema({ timestamps: true, collection: 'services' })
export class MarketplaceService {
  @Prop({ type: Types.ObjectId, ref: 'VendorProfile', required: true, index: true })
  vendor: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Category', required: true, index: true })
  category: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ required: true, min: 0 })
  price: number;

  @Prop({ required: true, min: 1 })
  estimatedDurationMinutes: number;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ default: true, index: true })
  isActive: boolean;

  @Prop({ enum: ['Pending', 'Approved', 'Rejected'], default: 'Approved', index: true })
  moderationStatus: 'Pending' | 'Approved' | 'Rejected';

  @Prop({ trim: true })
  location?: string;
}

export const MarketplaceServiceSchema =
  SchemaFactory.createForClass(MarketplaceService);
MarketplaceServiceSchema.index({ title: 'text', description: 'text' });
