import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
export type UserDocument = HydratedDocument<User>;
export type UserRole = 'customer' | 'vendor' | 'admin';
export type AccountStatus = 'active' | 'inactive' | 'suspended';
@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, trim: true, index: true })
  phone: string;

  @Prop({ trim: true })
  name?: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ type: [String], enum: ['customer', 'vendor', 'admin'], default: ['customer'] })
  roles: UserRole[];

  @Prop({ type: String, enum: ['active', 'inactive', 'suspended'], default: 'active', index: true })
  status: AccountStatus;

  @Prop({ default: false })
  phoneVerified: boolean;

  @Prop({ select: false })
  refreshTokenHash?: string;

  @Prop()
  lastLoginAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
