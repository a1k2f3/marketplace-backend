import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationDocument } from './notification.schema.js';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notifications: Model<NotificationDocument>,
  ) {}

  forUser(userId: string) {
    return this.notifications
      .find({ recipient: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(100);
  }

  forGuest(guestSessionId: string) {
    return this.notifications
      .find({ guestSession: new Types.ObjectId(guestSessionId) })
      .sort({ createdAt: -1 })
      .limit(100);
  }

  async notifyUser(
    userId: string,
    category: string,
    title: string,
    message: string,
    data?: Record<string, unknown>,
  ) {
    return this.notifications.create({
      recipient: new Types.ObjectId(userId),
      category,
      title,
      message,
      data,
    });
  }

  async notifyGuest(
    guestSessionId: string,
    category: string,
    title: string,
    message: string,
    data?: Record<string, unknown>,
  ) {
    return this.notifications.create({
      guestSession: new Types.ObjectId(guestSessionId),
      category,
      title,
      message,
      data,
    });
  }

  async markRead(id: string, userId: string) {
    const notification = await this.notifications.findOneAndUpdate(
      { _id: id, recipient: new Types.ObjectId(userId) },
      { $set: { isRead: true } },
      { new: true },
    );
    if (!notification) throw new NotFoundException('Notification was not found');
    return notification;
  }
}
