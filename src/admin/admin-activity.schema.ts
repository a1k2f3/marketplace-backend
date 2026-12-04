import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AdminActivityDocument = HydratedDocument<AdminActivity>;

@Schema({ timestamps: true, collection: 'admin_activity_logs' })
export class AdminActivity {
  @Prop({ type: Types.ObjectId, ref: 'AdminUser', required: true, index: true })
  admin: Types.ObjectId;

  @Prop({ required: true, trim: true, index: true })
  action: string;

  @Prop({ required: true, trim: true })
  targetType: string;

  @Prop({ required: true, trim: true })
  targetId: string;

  @Prop()
  details?: string;
}

export const AdminActivitySchema = SchemaFactory.createForClass(AdminActivity);
