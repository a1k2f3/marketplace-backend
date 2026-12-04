import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category, CategoryDocument } from '../categories/category.schema.js';
import { User, UserDocument } from '../users/user.schema.js';
import { VendorProfile, VendorDocument } from '../vendors/vendor.schema.js';
import { MarketplaceService, MarketplaceServiceDocument } from '../services/service.schema.js';
import { Booking, BookingDocument } from '../bookings/booking.schema.js';
import { Review, ReviewDocument } from '../reviews/review.schema.js';
import { AdminActivity, AdminActivityDocument } from './admin-activity.schema.js';
import {
  AdminListQueryDto,
  escapeRegex,
  paginated,
} from './admin-list-query.dto.js';
import { CreateAdminServiceDto, UpdateAdminServiceDto } from './admin-service.dto.js';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Category.name) private readonly categories: Model<CategoryDocument>,
    @InjectModel(VendorProfile.name) private readonly vendors: Model<VendorDocument>,
    @InjectModel(MarketplaceService.name) private readonly services: Model<MarketplaceServiceDocument>,
    @InjectModel(Booking.name) private readonly bookings: Model<BookingDocument>,
    @InjectModel(Review.name) private readonly reviews: Model<ReviewDocument>,
    @InjectModel(AdminActivity.name) private readonly activities: Model<AdminActivityDocument>,
  ) {}

  async dashboard() {
    const [
      customers,
      vendorTotal,
      approvedVendors,
      pendingVendors,
      services,
      bookings,
      pendingBookings,
      completedBookings,
      cancelledBookings,
      reviews,
    ] = await Promise.all([
      this.users.countDocuments({ roles: 'customer' }),
      this.vendors.countDocuments(),
      this.vendors.countDocuments({ approvalStatus: 'Approved' }),
      this.vendors.countDocuments({ approvalStatus: 'Pending' }),
      this.services.countDocuments({ isActive: true }),
      this.bookings.countDocuments(),
      this.bookings.countDocuments({ status: 'Pending' }),
      this.bookings.countDocuments({ status: 'Completed' }),
      this.bookings.countDocuments({ status: 'Cancelled' }),
      this.reviews.countDocuments(),
    ]);
    return {
      customers,
      vendors: vendorTotal,
      approvedVendors,
      pendingVendors,
      activeServices: services,
      bookings,
      pendingBookings,
      completedBookings,
      cancelledBookings,
      reviews,
    };
  }

  async pendingVendors(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = { approvalStatus: 'Pending' };
    if (query.q) {
      filter.businessName = { $regex: escapeRegex(query.q), $options: 'i' };
    }
    const [items, total] = await Promise.all([
      this.vendors
        .find(filter)
      .populate('user', 'name phone createdAt')
        .sort({ createdAt: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.vendors.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async decideVendor(
    vendorId: string,
    adminId: string,
    decision: { decision: 'Approved' | 'Rejected'; reason?: string },
  ) {
    if (!['Approved', 'Rejected'].includes(decision.decision)) {
      throw new BadRequestException('decision must be Approved or Rejected');
    }
    if (decision.decision === 'Rejected' && !decision.reason?.trim()) {
      throw new BadRequestException('A rejection reason is required');
    }
    const vendor = await this.vendors.findById(vendorId);
    if (!vendor) throw new NotFoundException('Vendor application was not found');
    if (vendor.approvalStatus !== 'Pending') {
      throw new BadRequestException('Only pending vendor applications can be decided');
    }
    vendor.approvalStatus = decision.decision;
    vendor.rejectionReason = decision.decision === 'Rejected' ? decision.reason : undefined;
    await vendor.save();
    await this.activities.create({
      admin: adminId,
      action: `vendor.${decision.decision.toLowerCase()}`,
      targetType: 'vendor',
      targetId: vendorId,
      details: decision.reason,
    });
    return vendor;
  }

  async customers(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = { roles: 'customer' };
    if (query.status) {
      if (!['active', 'inactive', 'suspended'].includes(query.status)) {
        throw new BadRequestException('status must be active, inactive, or suspended');
      }
      filter.status = query.status;
    }
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ name: regex }, { phone: regex }];
    }
    const [items, total] = await Promise.all([
      this.users
        .find(filter)
        .select('name phone roles status phoneVerified createdAt lastLoginAt')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.users.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async setCustomerStatus(userId: string, adminId: string, status: string) {
    if (!['active', 'inactive', 'suspended'].includes(status)) {
      throw new BadRequestException('status must be active, inactive, or suspended');
    }
    const user = await this.users.findOneAndUpdate(
      { _id: userId, roles: 'customer' },
      { $set: { status } },
      { new: true, projection: { name: 1, phone: 1, roles: 1, status: 1 } },
    );
    if (!user) throw new NotFoundException('Customer was not found');
    await this.activities.create({
      admin: adminId,
      action: `customer.${status}`,
      targetType: 'user',
      targetId: userId,
    });
    return user;
  }

  async vendorList(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      if (!['Pending', 'Approved', 'Rejected', 'Suspended', 'Verification Required'].includes(query.status)) {
        throw new BadRequestException('Invalid vendor approval status');
      }
      filter.approvalStatus = query.status;
    }
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ businessName: regex }, { phone: regex }, { city: regex }];
    }
    const [items, total] = await Promise.all([
      this.vendors
        .find(filter)
        .populate('user', 'name phone createdAt')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.vendors.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async serviceList(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      if (!['active', 'inactive'].includes(query.status)) {
        throw new BadRequestException('status must be active or inactive');
      }
      filter.isActive = query.status === 'active';
    }
    if (query.q) filter.title = { $regex: escapeRegex(query.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.services
        .find(filter)
        .populate('vendor category')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.services.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async bookingList(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      const statuses = ['Pending', 'Accepted', 'Rejected', 'Rescheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'];
      if (!statuses.includes(query.status)) throw new BadRequestException('Invalid booking status');
      filter.status = query.status;
    }
    if (query.q) filter.reference = { $regex: escapeRegex(query.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.bookings
        .find(filter)
        .populate('service vendor customer')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.bookings.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async reviewList(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      if (!['visible', 'hidden'].includes(query.status)) {
        throw new BadRequestException('status must be visible or hidden');
      }
      filter.moderationStatus = query.status;
    }
    if (query.q) filter.comment = { $regex: escapeRegex(query.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.reviews
        .find(filter)
        .populate('customer vendor booking')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.reviews.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async setServiceStatus(serviceId: string, adminId: string, active: boolean) {
    if (!Types.ObjectId.isValid(serviceId)) {
      throw new BadRequestException('Service ID is invalid');
    }
    const service = await this.services.findByIdAndUpdate(
      serviceId,
      { $set: { isActive: active } },
      { new: true },
    );
    if (!service) throw new NotFoundException('Service was not found');
    await this.activities.create({
      admin: adminId,
      action: active ? 'service.activated' : 'service.deactivated',
      targetType: 'service',
      targetId: serviceId,
    });
    return service;
  }

  async createService(dto: CreateAdminServiceDto, adminId: string) {
    if (!Types.ObjectId.isValid(dto.vendorId) || !Types.ObjectId.isValid(dto.category)) {
      throw new BadRequestException('Vendor and category IDs must be valid');
    }
    const [vendor, category] = await Promise.all([
      this.vendors.findById(dto.vendorId),
      this.categories.findById(dto.category),
    ]);
    if (!vendor) throw new NotFoundException('Vendor was not found');
    if (vendor.approvalStatus !== 'Approved') {
      throw new BadRequestException('Services can only be created for approved vendors');
    }
    if (!category?.isActive) throw new BadRequestException('An active category is required');

    const service = await this.services.create({
      title: dto.title,
      description: dto.description,
      price: dto.price,
      estimatedDurationMinutes: dto.estimatedDurationMinutes,
      location: dto.location,
      isActive: dto.isActive ?? true,
      vendor: vendor._id,
      category: category._id,
      images: dto.images ?? [],
      moderationStatus: 'Approved',
    });
    await this.activities.create({
      admin: adminId,
      action: 'service.created',
      targetType: 'service',
      targetId: service.id,
    });
    return service;
  }

  async updateService(
    serviceId: string,
    adminId: string,
    dto: UpdateAdminServiceDto,
  ) {
    if (!Types.ObjectId.isValid(serviceId)) {
      throw new BadRequestException('Service ID is invalid');
    }
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('At least one service field must be provided');
    }
    const service = await this.services.findById(serviceId);
    if (!service) throw new NotFoundException('Service was not found');
    if (dto.category !== undefined) {
      if (!Types.ObjectId.isValid(dto.category)) {
        throw new BadRequestException('Category ID must be valid');
      }
      const category = await this.categories.findOne({
        _id: dto.category,
        isActive: true,
      });
      if (!category) throw new NotFoundException('Active category was not found');
      service.category = category._id;
    }
    if (dto.title !== undefined) service.title = dto.title.trim();
    if (dto.description !== undefined) service.description = dto.description.trim();
    if (dto.price !== undefined) service.price = dto.price;
    if (dto.estimatedDurationMinutes !== undefined) {
      service.estimatedDurationMinutes = dto.estimatedDurationMinutes;
    }
    if (dto.images !== undefined) service.images = dto.images;
    if (dto.location !== undefined) service.location = dto.location.trim();
    if (dto.isActive !== undefined) service.isActive = dto.isActive;
    await service.save();
    await this.activities.create({
      admin: adminId,
      action: 'service.updated',
      targetType: 'service',
      targetId: service.id,
    });
    return service;
  }

  async exportCsv(report: string) {
    const maxRows = 50_000;
    if (report === 'customers') {
      const filter = { roles: 'customer' as const };
      const total = await this.users.countDocuments(filter);
      if (total > maxRows) throw new BadRequestException('Export exceeds 50000 rows; narrow the report first');
      const rows = await this.users.find(filter)
        .select('name phone status phoneVerified createdAt lastLoginAt')
        .sort({ createdAt: -1 })
        .lean();
      return this.toCsv(
        ['name', 'phone', 'status', 'phoneVerified', 'createdAt', 'lastLoginAt'],
        rows.map((row) => [row.name, row.phone, row.status, row.phoneVerified, row.createdAt, row.lastLoginAt]),
      );
    }
    if (report === 'vendors') {
      const total = await this.vendors.countDocuments();
      if (total > maxRows) throw new BadRequestException('Export exceeds 50000 rows; narrow the report first');
      const rows = await this.vendors.find()
        .populate<{ user: Pick<User, 'name' | 'phone'> | null }>('user', 'name phone')
        .sort({ createdAt: -1 })
        .lean();
      return this.toCsv(
        ['businessName', 'ownerName', 'phone', 'city', 'area', 'approvalStatus', 'averageRating', 'reviewCount', 'createdAt'],
        rows.map((row) => [row.businessName, row.user?.name, row.phone, row.city, row.area, row.approvalStatus, row.averageRating, row.reviewCount, row.createdAt]),
      );
    }
    if (report === 'bookings') {
      const total = await this.bookings.countDocuments();
      if (total > maxRows) throw new BadRequestException('Export exceeds 50000 rows; narrow the report first');
      const rows = await this.bookings.find()
        .populate<{
          service: Pick<MarketplaceService, 'title'> | null;
          customer: Pick<User, 'name' | 'phone'> | null;
          vendor: Pick<VendorProfile, 'businessName'> | null;
        }>('service customer vendor')
        .sort({ createdAt: -1 })
        .lean();
      return this.toCsv(
        ['reference', 'customerName', 'customerPhone', 'guestName', 'guestPhone', 'service', 'vendor', 'status', 'startAt', 'endAt', 'createdAt'],
        rows.map((row) => [
          row.reference,
          row.customer?.name,
          row.customer?.phone,
          row.guestName,
          row.guestPhone,
          row.service?.title,
          row.vendor?.businessName,
          row.status,
          row.startAt,
          row.endAt,
          row.createdAt,
        ]),
      );
    }
    throw new BadRequestException('report must be customers, vendors, or bookings');
  }

  async setReviewModeration(reviewId: string, adminId: string, visible: boolean) {
    const review = await this.reviews.findByIdAndUpdate(
      reviewId,
      { $set: { moderationStatus: visible ? 'visible' : 'hidden' } },
      { new: true },
    );
    if (!review) throw new NotFoundException('Review was not found');
    const [stats] = await this.reviews.aggregate([
      { $match: { vendor: review.vendor, moderationStatus: 'visible' } },
      {
        $group: {
          _id: '$vendor',
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
    ]);
    await this.reviews.db.collection('vendors').updateOne(
      { _id: review.vendor },
      {
        $set: {
          averageRating: stats?.averageRating ?? 0,
          reviewCount: stats?.reviewCount ?? 0,
        },
      },
    );
    await this.activities.create({
      admin: adminId,
      action: visible ? 'review.visible' : 'review.hidden',
      targetType: 'review',
      targetId: reviewId,
    });
    return review;
  }

  async activityLog(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ action: regex }, { targetType: regex }, { targetId: regex }];
    }
    const [items, total] = await Promise.all([
      this.activities
        .find(filter)
        .populate('admin', 'email role')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.activities.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  private toCsv(headers: string[], rows: unknown[][]) {
    const cell = (value: unknown) => {
      let text = value instanceof Date ? value.toISOString() : String(value ?? '');
      if (/^[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
  }
}
