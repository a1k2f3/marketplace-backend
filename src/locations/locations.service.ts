import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AdminListQueryDto, escapeRegex, paginated } from '../admin/admin-list-query.dto.js';
import { CreateLocationDto } from './location.dto.js';
import { LocationDocument, MarketplaceLocation } from './location.schema.js';

@Injectable()
export class LocationsService {
  constructor(
    @InjectModel(MarketplaceLocation.name)
    private readonly locations: Model<LocationDocument>,
  ) {}

  async find(type?: string, parent?: string) {
    if (type && !['city', 'area'].includes(type)) {
      throw new BadRequestException('type must be city or area');
    }
    if (parent && !Types.ObjectId.isValid(parent)) {
      throw new BadRequestException('parent must be a valid location ID');
    }
    const filter: {
      isActive: true;
      type?: MarketplaceLocation['type'];
      parent?: Types.ObjectId;
    } = { isActive: true };
    if (type === 'city' || type === 'area') filter.type = type;
    if (parent) filter.parent = new Types.ObjectId(parent);

    return this.locations.find(filter).sort({ name: 1 }).lean();
  }

  async create(dto: CreateLocationDto) {
    await this.validateParent(dto);
    const slug = this.slug(dto.name);
    try {
      return await this.locations.create({
        ...dto,
        slug,
        parent: dto.parent ? new Types.ObjectId(dto.parent) : undefined,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Location already exists');
      }
      throw error;
    }
  }

  async adminList(query: AdminListQueryDto, type?: string) {
    if (type && type !== 'city' && type !== 'area') {
      throw new BadRequestException('type must be city or area');
    }
    const filter: Record<string, unknown> = {};
    if (type === 'city' || type === 'area') filter.type = type;
    if (query.status) {
      if (!['active', 'inactive'].includes(query.status)) {
        throw new BadRequestException('status must be active or inactive');
      }
      filter.isActive = query.status === 'active';
    }
    if (query.q) filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.locations
        .find(filter)
        .populate('parent', 'name type')
        .sort({ type: 1, name: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.locations.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async update(id: string, dto: CreateLocationDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Location ID is invalid');
    }
    const location = await this.locations.findById(id);
    if (!location) throw new NotFoundException('Location was not found');
    await this.validateParent(dto);
    if (
      location.type === 'city' &&
      (dto.type === 'area' || dto.isActive === false) &&
      await this.locations.exists({
        parent: location._id,
        type: 'area',
        isActive: true,
      })
    ) {
      throw new ConflictException('Archive active areas before changing or archiving the city');
    }

    location.type = dto.type;
    location.name = dto.name.trim();
    location.slug = this.slug(dto.name);
    location.parent = dto.parent ? new Types.ObjectId(dto.parent) : undefined;
    if (dto.isActive !== undefined) location.isActive = dto.isActive;
    try {
      return await location.save();
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Location already exists');
      }
      throw error;
    }
  }

  async archive(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Location ID is invalid');
    }
    const location = await this.locations.findById(id);
    if (!location) throw new NotFoundException('Location was not found');
    if (
      location.type === 'city' &&
      await this.locations.exists({
        parent: location._id,
        type: 'area',
        isActive: true,
      })
    ) {
      throw new ConflictException('Archive active areas before archiving the city');
    }
    location.isActive = false;
    return location.save();
  }

  private async validateParent(dto: CreateLocationDto) {
    if (dto.type === 'area' && !dto.parent) {
      throw new BadRequestException('Areas require a parent city');
    }
    if (dto.type === 'city' && dto.parent) {
      throw new BadRequestException('Cities cannot have a parent');
    }
    if (dto.parent) {
      const parent = await this.locations.findOne({
        _id: dto.parent,
        type: 'city',
        isActive: true,
      });
      if (!parent) throw new NotFoundException('Parent city was not found');
    }
  }

  private slug(name: string) {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
}
