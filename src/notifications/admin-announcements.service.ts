import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/user.schema.js';
import { AdminListQueryDto, escapeRegex, paginated } from '../admin/admin-list-query.dto.js';
import { Notification, NotificationDocument } from './notification.schema.js';
import {
  AdminAnnouncement,
  AdminAnnouncementDocument,
} from './admin-announcement.schema.js';
import { CreateAdminAnnouncementDto } from './admin-announcement.dto.js';

@Injectable()
export class AdminAnnouncementsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AdminAnnouncementsService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    @InjectModel(AdminAnnouncement.name)
    private readonly announcements: Model<AdminAnnouncementDocument>,
    @InjectModel(Notification.name)
    private readonly notifications: Model<NotificationDocument>,
    @InjectModel(User.name)
    private readonly users: Model<UserDocument>,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.processDue().catch((error: unknown) => {
        this.logger.error(
          'Scheduled announcement processing failed',
          error instanceof Error ? error.stack : String(error),
        );
      });
    }, 30_000);
    void this.processDue().catch((error: unknown) => {
      this.logger.error(
        'Scheduled announcement processing failed',
        error instanceof Error ? error.stack : String(error),
      );
    });
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async create(dto: CreateAdminAnnouncementDto, adminId: string) {
    const scheduledAt = new Date(dto.scheduledAt);
    if (!Number.isFinite(scheduledAt.getTime())) {
      throw new BadRequestException('scheduledAt must be a valid date');
    }
    return this.announcements.create({
      title: dto.title.trim(),
      message: dto.message.trim(),
      scheduledAt,
      createdBy: new Types.ObjectId(adminId),
      status: 'scheduled',
    });
  }

  async list(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      const statuses = ['scheduled', 'processing', 'sent', 'failed'];
      if (!statuses.includes(query.status)) {
        throw new BadRequestException('Invalid announcement status');
      }
      filter.status = query.status;
    }
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ title: regex }, { message: regex }];
    }
    const [items, total] = await Promise.all([
      this.announcements
        .find(filter)
        .populate('createdBy', 'email name')
        .sort({ scheduledAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.announcements.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  private async processDue() {
    const due = await this.announcements
      .find({ status: 'scheduled', scheduledAt: { $lte: new Date() } })
      .select('_id')
      .sort({ scheduledAt: 1 })
      .limit(10)
      .lean();

    for (const item of due) {
      const announcement = await this.announcements.findOneAndUpdate(
        { _id: item._id, status: 'scheduled' },
        { $set: { status: 'processing' } },
        { new: true },
      );
      if (!announcement) continue;

      try {
        const cursor = this.users
          .find({ status: 'active', roles: { $in: ['customer', 'vendor'] } })
          .select('_id')
          .lean()
          .cursor();
        let writes: Array<{
          recipient: Types.ObjectId;
          announcement: Types.ObjectId;
          category: string;
          title: string;
          message: string;
          isRead: boolean;
        }> = [];
        for await (const user of cursor) {
          writes.push({
            recipient: user._id,
            announcement: announcement._id,
            category: 'announcement',
            title: announcement.title,
            message: announcement.message,
            isRead: false,
          });
          if (writes.length === 500) {
            await this.notifications.insertMany(writes, { ordered: false });
            writes = [];
          }
        }
        if (writes.length) {
          await this.notifications.insertMany(writes, { ordered: false });
        }
        const recipientCount = await this.notifications.countDocuments({
          announcement: announcement._id,
        });
        announcement.status = 'sent';
        announcement.sentAt = new Date();
        announcement.recipientCount = recipientCount;
        await announcement.save();
      } catch (error) {
        announcement.status = 'failed';
        announcement.failureReason =
          error instanceof Error ? error.message.slice(0, 500) : 'Unknown delivery error';
        await announcement.save();
        this.logger.error(
          `Announcement ${announcement.id} failed`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
