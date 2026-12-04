import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category, CategoryDocument } from './category.schema.js';
import { CreateCategoryDto, UpdateCategoryDto } from './category.dto.js';
import { AdminListQueryDto, escapeRegex, paginated } from '../admin/admin-list-query.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name)
    private readonly categories: Model<CategoryDocument>,
  ) {}

  async findPublic() {
    return this.categories
      .find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
  }

  async create(dto: CreateCategoryDto) {
    const slug = dto.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    if (await this.categories.exists({ $or: [{ name: dto.name }, { slug }] })) {
      throw new ConflictException('Category already exists');
    }
    return this.categories.create({ ...dto, slug });
  }

  async adminList(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      if (!['active', 'inactive'].includes(query.status)) {
        throw new BadRequestException('status must be active or inactive');
      }
      filter.isActive = query.status === 'active';
    }
    if (query.q) filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.categories
        .find(filter)
        .sort({ displayOrder: 1, name: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.categories.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async update(id: string, dto: UpdateCategoryDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Category ID is invalid');
    }
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('At least one category field must be provided');
    }
    const category = await this.categories.findById(id);
    if (!category) throw new NotFoundException('Category was not found');
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (await this.categories.exists({ _id: { $ne: category._id }, $or: [{ name }, { slug }] })) {
        throw new ConflictException('Category already exists');
      }
      category.name = name;
      category.slug = slug;
    }
    if (dto.description !== undefined) category.description = dto.description.trim();
    if (dto.image !== undefined) category.image = dto.image.trim();
    if (dto.isActive !== undefined) category.isActive = dto.isActive;
    if (dto.displayOrder !== undefined) category.displayOrder = dto.displayOrder;
    return category.save();
  }

  async archive(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Category ID is invalid');
    }
    const category = await this.categories.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true },
    );
    if (!category) throw new NotFoundException('Category was not found');
    return category;
  }
}
