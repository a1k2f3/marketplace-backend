import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Notification, NotificationSchema } from './notifications/notification.schema.js';
import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { AdminAnnouncement, AdminAnnouncementSchema } from './notifications/admin-announcement.schema.js';
import { AdminAnnouncementsController } from './notifications/admin-announcements.controller.js';
import { AdminAnnouncementsService } from './notifications/admin-announcements.service.js';
import { User, UserSchema } from './users/user.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: AdminAnnouncement.name, schema: AdminAnnouncementSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [NotificationsController, AdminAnnouncementsController],
  providers: [NotificationsService, AdminAnnouncementsService],
  exports: [NotificationsService, AdminAnnouncementsService],
})
export class NotificationsModule {}
