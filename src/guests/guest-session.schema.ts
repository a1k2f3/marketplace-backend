import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type GuestSessionDocument = HydratedDocument<GuestSession>;

@Schema({ timestamps: true, collection: 'guest_sessions' })
export class GuestSession {
  @Prop({ required: true, unique: true, index: true })
  tokenHash: string;

  @Prop({ trim: true })
  name?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ required: true, index: true })
  expiresAt: Date;

  @Prop({ required: true, default: 'active' })
  status: 'active' | 'converted' | 'revoked';

  @Prop()
  recoveryCodeHash?: string;
}

export const GuestSessionSchema = SchemaFactory.createForClass(GuestSession);
GuestSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
