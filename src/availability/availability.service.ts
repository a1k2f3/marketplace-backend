import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Booking, BookingDocument } from '../bookings/booking.schema.js';
import { VendorsService } from '../vendors/vendors.service.js';
import { AvailabilityDocument, VendorAvailability } from './availability.schema.js';
import { UpsertAvailabilityDto } from './availability.dto.js';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectModel(VendorAvailability.name)
    private readonly availability: Model<AvailabilityDocument>,
    @InjectModel(Booking.name)
    private readonly bookings: Model<BookingDocument>,
    private readonly vendors: VendorsService,
  ) {}

  async upsert(userId: string, dto: UpsertAvailabilityDto) {
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('startTime must be before endTime');
    }
    const vendor = await this.vendors.findByUser(userId);
    if (vendor.approvalStatus !== 'Approved') {
      throw new ForbiddenException('Your vendor profile must be approved to manage availability');
    }
    return this.availability.findOneAndUpdate(
      {
        vendor: vendor._id,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
      { $set: { isActive: dto.isActive ?? true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  async findByUser(userId: string) {
    const vendor = await this.vendors.findByUserOrNull(userId);
    if (!vendor || vendor.approvalStatus !== 'Approved') return [];
    return this.availability.find({ vendor: vendor._id }).sort({
      dayOfWeek: 1,
      startTime: 1,
    });
  }

  async getSlots(vendorId: string, date: string, durationMinutes: number) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('date must use YYYY-MM-DD format');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
      throw new BadRequestException('duration must be from 1 to 1440 minutes');
    }
    await this.vendors.findPublicById(vendorId);

    const day = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
      throw new BadRequestException('date is invalid');
    }
    const windows = await this.availability.find({
      vendor: new Types.ObjectId(vendorId),
      dayOfWeek: day.getUTCDay(),
      isActive: true,
    });

    const slots: string[] = [];
    const dayStart = new Date(`${date}T00:00:00.000Z`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const bookings = await this.bookings
      .find({
        vendor: new Types.ObjectId(vendorId),
        status: { $in: ['Pending', 'Accepted', 'Rescheduled', 'Confirmed', 'In Progress'] },
        startAt: { $lt: dayEnd },
        endAt: { $gt: dayStart },
      })
      .select('startAt endAt')
      .lean();
    for (const window of windows) {
      let [hour, minute] = window.startTime.split(':').map(Number);
      const startMinute = Math.ceil((hour * 60 + minute) / 30) * 30;
      hour = Math.floor(startMinute / 60);
      minute = startMinute % 60;
      const [endHour, endMinute] = window.endTime.split(':').map(Number);
      while (hour * 60 + minute < endHour * 60 + endMinute) {
        const start = new Date(
          `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`,
        );
        const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
        const windowEnd = new Date(
          `${date}T${String(endHour).padStart(2, '0')}:${String(endMinute).padStart(2, '0')}:00.000Z`,
        );
        const overlaps = bookings.some(
          (booking) =>
            new Date(booking.startAt).getTime() < end.getTime() &&
            new Date(booking.endAt).getTime() > start.getTime(),
        );
        if (end <= windowEnd && start > new Date() && !overlaps) {
          slots.push(start.toISOString());
        }
        minute += 30;
        if (minute >= 60) {
          hour += 1;
          minute -= 60;
        }
      }
    }
    return { date, vendorId, slots };
  }
}
