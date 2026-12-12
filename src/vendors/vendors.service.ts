import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { VendorDocument, VendorProfile } from './vendor.schema.js';
import { UpsertVendorDto } from './vendor.dto.js';

@Injectable()
export class VendorsService {
  constructor(
    @InjectModel(VendorProfile.name)
    private readonly vendors: Model<VendorDocument>,
  ) {}

  async upsertProfile(userId: string, dto: UpsertVendorDto) {
    const existing = await this.vendors.findOne({ user: new Types.ObjectId(userId) });
    if (existing?.approvalStatus === 'Rejected') {
      throw new ForbiddenException('Your vendor application was rejected');
    }
    return this.vendors.findOneAndUpdate(
      { user: new Types.ObjectId(userId) },
      {
        $set: {
          ...dto,
          location: {
            type: 'Point',
            coordinates: [dto.longitude, dto.latitude],
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  async findByUser(userId: string) {
    const vendor = await this.vendors.findOne({ user: new Types.ObjectId(userId) });
    if (!vendor) throw new NotFoundException('Vendor profile was not found');
    return vendor;
  }

  async findByUserOrNull(userId: string) {
    return this.vendors.findOne({ user: new Types.ObjectId(userId) });
  }

  async findPublic(city?: string, location?: string) {
    const filter: Record<string, unknown> = {
      approvalStatus: 'Approved',
      ...(city ? { city } : {}),
    };
    if (location?.trim()) {
      if (location.trim().length > 100) {
        throw new BadRequestException('location must be 100 characters or fewer');
      }
      const escapedLocation = location.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = ['city', 'area', 'address'].map((field) => ({
        [field]: { $regex: escapedLocation, $options: 'i' },
      }));
    }

    return this.vendors
      .find(filter)
      .select('-rejectionReason -user')
      .sort({ averageRating: -1 })
      .lean();
  }

  async findNearby(latitude: number, longitude: number, maxDistanceMeters = 25000) {
    return this.vendors.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [longitude, latitude] },
          distanceField: 'distanceMeters',
          maxDistance: maxDistanceMeters,
          spherical: true,
          query: { approvalStatus: 'Approved' },
        },
      },
      { $project: { rejectionReason: 0, user: 0 } },
      { $limit: 100 },
    ]);
  }

  async findPublicById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('vendor ID is invalid');
    }
    const vendor = await this.vendors.findOne({
      _id: id,
      approvalStatus: 'Approved',
    }).select('-rejectionReason -user');
    if (!vendor) throw new NotFoundException('Vendor was not found');
    return vendor;
  }

  async findApprovedIdsByCity(city: string) {
    const vendors = await this.vendors
      .find({ approvalStatus: 'Approved', city })
      .select('_id')
      .lean();
    return vendors.map((vendor) => vendor._id);
  }
}
