import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PopularSearchDocument = HydratedDocument<PopularSearch>;

@Schema({ timestamps: true, collection: 'popular_searches' })
export class PopularSearch {
  @Prop({ required: true, trim: true, unique: true })
  keyword: string;

  @Prop({ default: 0, min: 0 })
  count: number;

  @Prop({ required: true, type: Date })
  lastSearchedAt: Date;
}

export const PopularSearchSchema = SchemaFactory.createForClass(PopularSearch);
PopularSearchSchema.index({ count: -1, lastSearchedAt: -1 });
