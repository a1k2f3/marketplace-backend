import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LocationDocument = HydratedDocument<MarketplaceLocation>;

@Schema({ timestamps: true, collection: 'locations' })
export class MarketplaceLocation {
  @Prop({ required: true, enum: ['city', 'area'], index: true })
  type: 'city' | 'area';

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true, lowercase: true })
  slug: string;

  @Prop({ type: Types.ObjectId, ref: 'MarketplaceLocation', index: true })
  parent?: Types.ObjectId;

  @Prop({ default: true, index: true })
  isActive: boolean;
}

export const LocationSchema = SchemaFactory.createForClass(MarketplaceLocation);
LocationSchema.index({ type: 1, slug: 1, parent: 1 }, { unique: true });
