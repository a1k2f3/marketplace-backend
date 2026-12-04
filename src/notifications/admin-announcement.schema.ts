import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AdminAnnouncementDocument = HydratedDocument<AdminAnnouncement>;

@Schema({ timestamps: true, collection: 'admin_announcements' })
export class AdminAnnouncement {
  @Prop({ required: true, trim: true, maxlength: 120 })
  title: string;

  @Prop({ required: true, trim: true, maxlength: 4000 })
  message: string;

  @Prop({ required: true, index: true })
  scheduledAt: Date;

  @Prop({
    required: true,
    enum: ['scheduled', 'processing', 'sent', 'failed'],
    default: 'scheduled',
    index: true,
  })
  status: 'scheduled' | 'processing' | 'sent' | 'failed';

  @Prop({ type: Types.ObjectId, ref: 'AdminUser', required: true })
  createdBy: Types.ObjectId;

  @Prop({ default: 0 })
  recipientCount: number;

  @Prop()
  sentAt?: Date;

  @Prop({ maxlength: 500 })
  failureReason?: string;
}

export const AdminAnnouncementSchema =
  SchemaFactory.createForClass(AdminAnnouncement);
AdminAnnouncementSchema.index({ status: 1, scheduledAt: 1 });
