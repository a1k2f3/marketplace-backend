import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { MarketplaceService, MarketplaceServiceDocument } from '../services/service.schema.js';
import { VendorProfile, VendorDocument } from '../vendors/vendor.schema.js';
import { GuestsService } from '../guests/guests.service.js';
import { Booking, BookingDocument, BookingStatus } from './booking.schema.js';
import { BookingSlotLock, BookingSlotLockDocument } from './booking-slot-lock.schema.js';
import { ChangeBookingStatusDto, CreateBookingDto } from './booking.dto.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const ACTIVE_STATUSES: BookingStatus[] = [
  'Pending',
  'Accepted',
  'Rescheduled',
  'Confirmed',
  'In Progress',
];

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking.name) private readonly bookings: Model<BookingDocument>,
    @InjectModel(BookingSlotLock.name)
    private readonly slotLocks: Model<BookingSlotLockDocument>,
    @InjectModel(MarketplaceService.name)
    private readonly services: Model<MarketplaceServiceDocument>,
    @InjectModel(VendorProfile.name)
    private readonly vendors: Model<VendorDocument>,
    private readonly guests: GuestsService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateBookingDto, authorization?: string) {
    const userId = this.resolveRegisteredUserId(authorization);
    const service = await this.services.findById(dto.serviceId);
    if (!service || !service.isActive || service.moderationStatus !== 'Approved') {
      throw new NotFoundException('Service was not found');
    }
    if (service.vendor.toString() !== dto.vendorId) {
      throw new BadRequestException('The service does not belong to this vendor');
    }

    const vendor = await this.vendors.findOne({
      _id: dto.vendorId,
      approvalStatus: 'Approved',
    });
    if (!vendor) throw new NotFoundException('Vendor was not found');

    const startAt = new Date(dto.startAt);
    if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
      throw new BadRequestException('Appointment start time must be in the future');
    }
    const endAt = new Date(
      startAt.getTime() + service.estimatedDurationMinutes * 60 * 1000,
    );
    if (startAt.getUTCMinutes() % 30 !== 0 || startAt.getUTCSeconds() !== 0) {
      throw new BadRequestException('Appointments must start on a 30-minute boundary');
    }

    const weekday = startAt.getUTCDay();
    const time = `${String(startAt.getUTCHours()).padStart(2, '0')}:${String(startAt.getUTCMinutes()).padStart(2, '0')}`;
    const day = startAt.toISOString().slice(0, 10);
    const availability = await this.bookings.db
      .collection('availability')
      .findOne({
        vendor: vendor._id,
        dayOfWeek: weekday,
        startTime: { $lte: time },
        endTime: { $gt: time },
        isActive: true,
      });
    if (!availability) {
      throw new ConflictException('Vendor is not available at the selected time');
    }
    const availabilityEnd = new Date(`${day}T${availability.endTime}:00.000Z`);
    if (endAt > availabilityEnd) {
      throw new ConflictException('Service duration exceeds vendor availability');
    }

    const conflict = await this.bookings.findOne({
      vendor: vendor._id,
      status: { $in: ACTIVE_STATUSES },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
    });
    if (conflict) throw new ConflictException('The selected time overlaps another appointment');

    let guestSession;
    if (!userId) {
      if (!dto.guestSessionToken) {
        throw new UnauthorizedException('Guest session token is required');
      }
      guestSession = await this.guests.resolve(dto.guestSessionToken);
      if (!dto.guestName && !guestSession.name) {
        throw new BadRequestException('guestName is required');
      }
      if (!dto.guestPhone && !guestSession.phone) {
        throw new BadRequestException('guestPhone is required');
      }
    }

    const reference = `IX-${Date.now().toString(36).toUpperCase()}-${randomPart()}`;
    const booking = await this.bookings.create({
      reference,
      vendor: vendor._id,
      service: service._id,
      customer: userId ? new Types.ObjectId(userId) : undefined,
      guestSession: guestSession?._id,
      guestName: dto.guestName ?? guestSession?.name,
      guestPhone: dto.guestPhone ?? guestSession?.phone,
      customerLocation: dto.customerLocation?.trim(),
      startAt,
      endAt,
      description: dto.description,
      status: 'Pending',
      statusHistory: [{ status: 'Pending', changedAt: new Date() }],
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    const locks = this.slotKeys(vendor._id.toString(), startAt, endAt).map(
      (slotKey) => ({
        vendor: vendor._id,
        slotKey,
        booking: booking._id,
      }),
    );
    try {
      await this.slotLocks.insertMany(locks);
    } catch (error) {
      await this.slotLocks.deleteMany({ booking: booking._id });
      await this.bookings.findByIdAndDelete(booking._id);
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('The selected time is no longer available');
      }
      throw error;
    }

    if (userId) {
      await this.notifications.notifyUser(
        userId,
        'booking',
        'Booking request submitted',
        'Your appointment request has been sent to the vendor.',
        { bookingId: booking.id, reference: booking.reference },
      );
    } else if (guestSession) {
      await this.notifications.notifyGuest(
        guestSession.id,
        'booking',
        'Booking request submitted',
        'Your appointment request has been sent to the vendor.',
        { bookingId: booking.id, reference: booking.reference, status: booking.status },
      );
    }
    await this.notifications.notifyUser(
      vendor.user.toString(),
      'booking',
      'New appointment request',
      `A booking request was received for ${service.title}.`,
      { bookingId: booking.id, reference: booking.reference },
    );

    return booking;
  }

  async findForCustomer(userId: string) {
    return this.bookings
      .find({ customer: new Types.ObjectId(userId) })
      .populate('service vendor')
      .sort({ startAt: -1 });
  }

  async findForVendor(userId: string) {
    const vendor = await this.vendors.findOne({ user: new Types.ObjectId(userId) });
    if (!vendor || vendor.approvalStatus !== 'Approved') return [];
    return this.bookings
      .find({ vendor: vendor._id })
      .populate('service customer')
      .sort({ startAt: 1 });
  }

  async findByReference(reference: string, guestToken?: string) {
    const booking = await this.bookings
      .findOne({ reference })
      .populate('service vendor');
    if (!booking) throw new NotFoundException('Booking was not found');
    if (booking.customer) {
      throw new ForbiddenException('Registered booking requires authentication');
    }
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    const guest = await this.guests.resolve(guestToken);
    if (booking.guestSession?.toString() !== guest.id) {
      throw new ForbiddenException('Guest session cannot access this booking');
    }
    return booking;
  }

  async cancelGuestBooking(reference: string, guestToken?: string) {
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    const booking = await this.bookings.findOne({ reference });
    if (!booking || booking.customer) {
      throw new NotFoundException('Guest booking was not found');
    }
    const guest = await this.guests.resolve(guestToken);
    if (booking.guestSession?.toString() !== guest.id) {
      throw new ForbiddenException('Guest session cannot access this booking');
    }
    if (
      !['Pending', 'Accepted', 'Rescheduled', 'Confirmed'].includes(booking.status) ||
      (booking.proposedStartAt ?? booking.startAt) <= new Date()
    ) {
      throw new BadRequestException('This booking can no longer be cancelled');
    }

    const cancelled = await this.bookings.findOneAndUpdate(
      {
        _id: booking._id,
        guestSession: guest._id,
        status: booking.status,
        startAt: booking.startAt,
      },
      {
        $set: { status: 'Cancelled' },
        $push: {
          statusHistory: {
            status: 'Cancelled',
            changedAt: new Date(),
            note: 'Cancelled by guest',
          },
        },
      },
      { new: true },
    );
    if (!cancelled) throw new ConflictException('Booking has already been updated');

    await this.slotLocks.deleteMany({ booking: cancelled._id });
    const vendor = await this.vendors.findById(booking.vendor);
    if (vendor) {
      await this.notifications.notifyUser(
        vendor.user.toString(),
        'booking',
        'Guest cancelled a booking',
        `Guest booking ${cancelled.reference} was cancelled.`,
        { bookingId: cancelled.id, status: 'Cancelled' },
      );
    }
    await this.notifications.notifyGuest(
      guest.id,
      'booking',
      'Booking cancelled',
      `Your booking ${cancelled.reference} was cancelled.`,
      { bookingId: cancelled.id, reference: cancelled.reference, status: 'Cancelled' },
    );
    return cancelled;
  }

  async changeStatus(
    bookingId: string,
    user: { id: string; roles: string[] },
    dto: ChangeBookingStatusDto,
  ) {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking was not found');

    const vendor = await this.vendors.findOne({ _id: booking.vendor });
    const isVendorOwner = vendor?.user.toString() === user.id;
    const isCustomer = booking.customer?.toString() === user.id;
    if (!isVendorOwner && !isCustomer) {
      throw new ForbiddenException('You cannot change this booking');
    }
    if (isVendorOwner && vendor?.approvalStatus !== 'Approved') {
      throw new ForbiddenException('Your vendor profile must be approved to manage bookings');
    }
    if (isCustomer && dto.status !== 'Cancelled') {
      if (!(booking.status === 'Rescheduled' && dto.status === 'Confirmed')) {
        throw new ForbiddenException('Customers may only cancel or confirm a proposed time');
      }
    }
    const transitions: Record<BookingStatus, BookingStatus[]> = {
      Pending: ['Accepted', 'Rejected', 'Rescheduled', 'Cancelled'],
      Accepted: ['Confirmed', 'Rescheduled', 'Cancelled'],
      Rejected: [],
      Rescheduled: ['Confirmed', 'Cancelled'],
      Confirmed: ['In Progress', 'Cancelled'],
      'In Progress': ['Completed'],
      Completed: [],
      Cancelled: [],
    };
    if (!transitions[booking.status].includes(dto.status)) {
      throw new BadRequestException(
        `Cannot change booking status from ${booking.status} to ${dto.status}`,
      );
    }
    if (isVendorOwner && dto.status === 'Rescheduled' && !dto.proposedStartAt) {
      throw new BadRequestException('proposedStartAt is required when rescheduling');
    }

    let replacedSlotKeys: string[] = [];
    let reservedNewSlotKeys: string[] = [];
    if (dto.status === 'Rescheduled') {
      const proposed = new Date(dto.proposedStartAt ?? '');
      if (Number.isNaN(proposed.getTime()) || proposed <= new Date()) {
        throw new BadRequestException('proposedStartAt must be a future date');
      }
      booking.proposedStartAt = proposed;
    }

    if (booking.status === 'Rescheduled' && dto.status === 'Confirmed' && isCustomer) {
      if (!booking.proposedStartAt) {
        throw new BadRequestException('There is no proposed time to confirm');
      }
      const service = await this.services.findById(booking.service);
      if (!service) throw new NotFoundException('Service was not found');
      const proposedStart = booking.proposedStartAt;
      if (proposedStart.getUTCMinutes() % 30 !== 0 || proposedStart.getUTCSeconds() !== 0) {
        throw new BadRequestException('Proposed time must start on a 30-minute boundary');
      }
      const proposedEnd = new Date(
        proposedStart.getTime() + service.estimatedDurationMinutes * 60 * 1000,
      );
      const availability = await this.bookings.db.collection('availability').findOne({
        vendor: booking.vendor,
        dayOfWeek: proposedStart.getUTCDay(),
        startTime: { $lte: `${String(proposedStart.getUTCHours()).padStart(2, '0')}:${String(proposedStart.getUTCMinutes()).padStart(2, '0')}` },
        endTime: { $gt: `${String(proposedStart.getUTCHours()).padStart(2, '0')}:${String(proposedStart.getUTCMinutes()).padStart(2, '0')}` },
        isActive: true,
      });
      if (!availability || proposedEnd > new Date(`${proposedStart.toISOString().slice(0, 10)}T${availability.endTime}:00.000Z`)) {
        throw new ConflictException('Vendor is not available for the proposed time');
      }
      const overlap = await this.bookings.exists({
        _id: { $ne: booking._id },
        vendor: booking.vendor,
        status: { $in: ACTIVE_STATUSES },
        startAt: { $lt: proposedEnd },
        endAt: { $gt: proposedStart },
      });
      if (overlap) throw new ConflictException('The proposed time is no longer available');
      const newKeys = this.slotKeys(booking.vendor.toString(), proposedStart, proposedEnd);
      const oldKeys = this.slotKeys(
        booking.vendor.toString(),
        booking.startAt,
        booking.endAt,
      );
      const oldKeySet = new Set(oldKeys);
      reservedNewSlotKeys = newKeys.filter((key) => !oldKeySet.has(key));
      replacedSlotKeys = oldKeys.filter((key) => !newKeys.includes(key));
      try {
        await this.slotLocks.insertMany(
          reservedNewSlotKeys.map((slotKey) => ({
            vendor: booking.vendor,
            slotKey,
            booking: booking._id,
          })),
        );
      } catch (error) {
        await this.slotLocks.deleteMany({
          booking: booking._id,
          slotKey: { $in: reservedNewSlotKeys },
        });
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException('The proposed time is no longer available');
        }
        throw error;
      }
      booking.startAt = proposedStart;
      booking.endAt = proposedEnd;
      booking.proposedStartAt = undefined;
    }

    booking.status = dto.status;
    booking.statusHistory.push({
      status: dto.status,
      changedAt: new Date(),
      changedBy: new Types.ObjectId(user.id),
      note: dto.note,
    });
    try {
      await booking.save();
    } catch (error) {
      if (reservedNewSlotKeys.length) {
        await this.slotLocks.deleteMany({
          booking: booking._id,
          slotKey: { $in: reservedNewSlotKeys },
        });
      }
      throw error;
    }
    if (replacedSlotKeys.length) {
      await this.slotLocks.deleteMany({
        booking: booking._id,
        slotKey: { $in: replacedSlotKeys },
      });
    }
    if (['Rejected', 'Cancelled', 'Completed'].includes(dto.status)) {
      await this.slotLocks.deleteMany({ booking: booking._id });
    }
    if (booking.customer) {
      await this.notifications.notifyUser(
        booking.customer.toString(),
        'booking',
        `Booking ${dto.status.toLowerCase()}`,
        `Your booking ${booking.reference} is now ${dto.status.toLowerCase()}.`,
        { bookingId: booking.id, status: dto.status },
      );
    } else if (booking.guestSession) {
      await this.notifications.notifyGuest(
        booking.guestSession.toString(),
        'booking',
        `Booking ${dto.status.toLowerCase()}`,
        `Your booking ${booking.reference} is now ${dto.status.toLowerCase()}.`,
        { bookingId: booking.id, reference: booking.reference, status: dto.status },
      );
    }
    if (isCustomer && vendor) {
      await this.notifications.notifyUser(
        vendor.user.toString(),
        'booking',
        `Customer ${dto.status.toLowerCase()}`,
        `Booking ${booking.reference} was updated by the customer.`,
        { bookingId: booking.id, status: dto.status },
      );
    }
    return booking;
  }

  private resolveRegisteredUserId(authorization?: string) {
    if (!authorization) return undefined;
    if (!/^Bearer\s+\S+$/i.test(authorization)) {
      throw new UnauthorizedException('Authorization token is invalid');
    }
    const token = authorization.replace(/^Bearer\s+/i, '');
    let payload: { sub: string; roles?: string[] };
    try {
      payload = this.jwt.verify(token, {
        secret:
          this.config.get<string>('JWT_ACCESS_SECRET') ??
          'replace-with-a-long-random-secret',
      }) as { sub: string; roles?: string[] };
    } catch {
      throw new UnauthorizedException('Authorization token is invalid or expired');
    }
    if (!payload.roles?.includes('customer')) {
      throw new UnauthorizedException('This account cannot create customer bookings');
    }
    return payload.sub;
  }

  private slotKeys(vendorId: string, startAt: Date, endAt: Date) {
    const keys: string[] = [];
    const start = Math.floor(startAt.getTime() / 900000) * 900000;
    const end = endAt.getTime();
    for (let value = start; value < end; value += 900000) {
      keys.push(`${vendorId}:${value}`);
    }
    return keys;
  }
}

function randomPart() {
  return randomBytes(12).toString('hex').toUpperCase();
}
