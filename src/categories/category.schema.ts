import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CategoryDocument = HydratedDocument<Category>;

@Schema({ timestamps: true, collection: 'categories' })
export class Category {
  @Prop({ required: true, trim: true, unique: true })
  name: string;

  @Prop({ trim: true })
  slug: string;

  @Prop({ trim: true })
  description?: string;

  @Prop()
  image?: string;

  @Prop({ type: [{ name: String, slug: String }], default: [] })
  subcategories: { name: string; slug: string }[];

  @Prop({ default: true, index: true })
  isActive: boolean;

  @Prop({ default: 0 })
  displayOrder: number;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
