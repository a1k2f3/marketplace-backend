import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { VendorsService } from '../vendors/vendors.service.js';
import { PopularSearch, PopularSearchDocument } from './popular-search.schema.js';
import { MarketplaceService, MarketplaceServiceDocument } from './service.schema.js';
import { CreateServiceDto } from './service.dto.js';

@Injectable()
export class ServicesService {
  constructor(
    @InjectModel(MarketplaceService.name)
    private readonly services: Model<MarketplaceServiceDocument>,
    @InjectModel(PopularSearch.name)
    private readonly popularSearches: Model<PopularSearchDocument>,
    private readonly vendors: VendorsService,
  ) {}

  async create(userId: string, dto: CreateServiceDto) {
    const vendor = await this.vendors.findByUser(userId);
    if (vendor.approvalStatus !== 'Approved') {
      throw new ForbiddenException(
        'Your vendor profile must be approved before publishing services',
      );
    }
    return this.services.create({
      ...dto,
      vendor: vendor._id,
      category: new Types.ObjectId(dto.category),
      moderationStatus: 'Approved',
    });
  }

  async findByVendorUser(userId: string) {
    const vendor = await this.vendors.findByUserOrNull(userId);
    if (!vendor || vendor.approvalStatus !== 'Approved') return [];
    return this.services.find({ vendor: vendor._id }).sort({ createdAt: -1 });
  }

  async update(userId: string, serviceId: string, dto: CreateServiceDto) {
    const vendor = await this.vendors.findByUser(userId);
    if (vendor.approvalStatus !== 'Approved') {
      throw new ForbiddenException('Your vendor profile must be approved to manage services');
    }
    if (!Types.ObjectId.isValid(serviceId) || !Types.ObjectId.isValid(dto.category)) {
      throw new BadRequestException('Service and category IDs must be valid');
    }
    const service = await this.services.findOne({
      _id: serviceId,
      vendor: vendor._id,
    });
    if (!service) throw new NotFoundException('Service was not found');
    service.title = dto.title;
    service.description = dto.description;
    service.category = new Types.ObjectId(dto.category);
    service.price = dto.price;
    service.estimatedDurationMinutes = dto.estimatedDurationMinutes;
    service.images = dto.images ?? [];
    service.location = dto.location;
    service.isActive = dto.isActive ?? service.isActive;
    return service.save();
  }

  async changeStatus(userId: string, serviceId: string, isActive: boolean) {
    const vendor = await this.vendors.findByUser(userId);
    if (vendor.approvalStatus !== 'Approved') {
      throw new ForbiddenException('Your vendor profile must be approved to manage services');
    }
    const service = await this.services.findOneAndUpdate(
      { _id: serviceId, vendor: vendor._id },
      { $set: { isActive } },
      { new: true },
    );
    if (!service) throw new NotFoundException('Service was not found');
    return service;
  }

  async search(filters: {
    q?: string;
    category?: string;
    city?: string;
    minPrice?: string;
    maxPrice?: string;
    latitude?: string;
    longitude?: string;
    radius?: string;
    sort?: string;
    vendorId?: string;
  }) {
    const serviceFilter: Record<string, unknown> = {
      isActive: true,
      moderationStatus: 'Approved',
    };
    if (filters.q) {
      serviceFilter.$text = { $search: filters.q };
    }
    if (filters.category) {
      if (!Types.ObjectId.isValid(filters.category)) {
        throw new BadRequestException('category must be a valid category ID');
      }
      serviceFilter.category = new Types.ObjectId(filters.category);
    }

    const minPrice = filters.minPrice === undefined ? undefined : Number(filters.minPrice);
    const maxPrice = filters.maxPrice === undefined ? undefined : Number(filters.maxPrice);
    if (
      (minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    ) {
      throw new BadRequestException('Price filters must be non-negative and minPrice <= maxPrice');
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      serviceFilter.price = {
        ...(minPrice !== undefined ? { $gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { $lte: maxPrice } : {}),
      };
    }

    let vendorIds: Types.ObjectId[] | undefined;
    if (filters.city) {
      vendorIds = await this.vendors.findApprovedIdsByCity(filters.city);
      serviceFilter.vendor = { $in: vendorIds };
    }

    if (filters.vendorId) {
      if (!Types.ObjectId.isValid(filters.vendorId)) {
        throw new BadRequestException('vendorId must be a valid vendor ID');
      }
      const selectedVendorId = new Types.ObjectId(filters.vendorId);
      vendorIds = vendorIds
        ? vendorIds.filter((id) => id.equals(selectedVendorId))
        : [selectedVendorId];
      serviceFilter.vendor = { $in: vendorIds };
    }

    if (filters.latitude !== undefined || filters.longitude !== undefined) {
      const latitude = Number(filters.latitude);
      const longitude = Number(filters.longitude);
      const radius = filters.radius === undefined ? 25000 : Number(filters.radius);
      if (
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
        !Number.isFinite(radius) || radius <= 0 || radius > 200000
      ) {
        throw new BadRequestException('Valid lat/lng and radius up to 200000 meters are required');
      }
      const nearby = await this.vendors.findNearby(latitude, longitude, radius);
      const nearbyIds = nearby.map((vendor: { _id: Types.ObjectId }) => vendor._id);
      if (vendorIds) {
        const nearbySet = new Set(nearbyIds.map((id: Types.ObjectId) => id.toString()));
        vendorIds = vendorIds.filter((id) => nearbySet.has(id.toString()));
      } else {
        vendorIds = nearbyIds;
      }
      serviceFilter.vendor = { $in: vendorIds };
    }

    if (filters.sort && !['newest', 'price_low', 'price_high', 'rating'].includes(filters.sort)) {
      throw new BadRequestException('sort must be newest, price_low, price_high, or rating');
    }
    await this.recordSearch(filters.q);
    const sort: Record<string, 1 | -1> =
      filters.sort === 'price_low' ? { price: 1 } :
      filters.sort === 'price_high' ? { price: -1 } :
      { createdAt: -1 };
    const results = await this.services
      .find(serviceFilter)
      .populate('category')
      .populate({
        path: 'vendor',
        select: 'businessName description city area address location averageRating reviewCount approvalStatus',
      })
      .sort(sort)
      .limit(100);
    if (filters.sort === 'rating') {
      results.sort((left, right) => {
        const leftVendor = left.vendor as unknown as { averageRating?: number };
        const rightVendor = right.vendor as unknown as { averageRating?: number };
        return (rightVendor.averageRating ?? 0) - (leftVendor.averageRating ?? 0);
      });
    }
    return results;
  }

  async findPopularSearches() {
    return this.popularSearches
      .find({ count: { $gt: 0 } })
      .select('keyword count')
      .sort({ count: -1, lastSearchedAt: -1 })
      .limit(8)
      .lean();
  }

  private async recordSearch(query?: string) {
    const keyword = query
      ?.replace(/[\u0000-\u001f\u007f]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 60)
      .toLowerCase();
    if (!keyword || keyword.length < 2) return;

    await this.popularSearches.findOneAndUpdate(
      { keyword },
      {
        $inc: { count: 1 },
        $set: { lastSearchedAt: new Date() },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  async findPublicById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('service ID is invalid');
    }
    const service = await this.services
      .findOne({
        _id: id,
        isActive: true,
        moderationStatus: 'Approved',
      })
      .populate('category')
      .populate({
        path: 'vendor',
        select: 'businessName description phone city area address location averageRating reviewCount approvalStatus',
      });
    if (!service) throw new NotFoundException('Service was not found');
    return service;
  }
}
