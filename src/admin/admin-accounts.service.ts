import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import {
  AdminActivity,
  AdminActivityDocument,
} from './admin-activity.schema.js';
import { CreateAdminAccountDto, UpdateAdminAccountDto } from './admin-account.dto.js';
import { AdminListQueryDto, escapeRegex, paginated } from './admin-list-query.dto.js';
import { AdminUser, AdminUserDocument } from './admin-user.schema.js';

@Injectable()
export class AdminAccountsService {
  constructor(
    @InjectModel(AdminUser.name)
    private readonly admins: Model<AdminUserDocument>,
    @InjectModel(AdminActivity.name)
    private readonly activities: Model<AdminActivityDocument>,
  ) {}

  async list(query: AdminListQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.status) {
      if (!['active', 'inactive'].includes(query.status)) {
        throw new BadRequestException('status must be active or inactive');
      }
      filter.isActive = query.status === 'active';
    }
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ email: regex }, { name: regex }, { phone: regex }];
    }
    const [items, total] = await Promise.all([
      this.admins
        .find(filter)
        .select('email name phone role isActive lastLoginAt createdAt')
        .sort({ createdAt: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      this.admins.countDocuments(filter),
    ]);
    return paginated(items, total, query);
  }

  async create(dto: CreateAdminAccountDto, actorId: string) {
    const email = dto.email.trim().toLowerCase();
    if (await this.admins.exists({ email })) {
      throw new ConflictException('An admin with this email already exists');
    }

    const admin = await this.admins.create({
      email,
      name: dto.name.trim(),
      phone: dto.phone?.trim(),
      passwordHash: await argon2.hash(dto.password),
      role: dto.role,
      isActive: true,
    });
    await this.activities.create({
      admin: actorId,
      action: 'admin.created',
      targetType: 'admin',
      targetId: admin.id,
      details: `Role assigned: ${admin.role}`,
    });
    return this.publicAdmin(admin);
  }

  async update(
    id: string,
    actorId: string,
    dto: UpdateAdminAccountDto,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Admin ID is invalid');
    }
    if (
      dto.role === undefined &&
      dto.isActive === undefined &&
      dto.name === undefined &&
      dto.phone === undefined
    ) {
      throw new BadRequestException('At least one admin field must be provided');
    }

    const admin = await this.admins.findById(id);
    if (!admin) throw new NotFoundException('Admin account was not found');

    if (
      admin.id === actorId &&
      (dto.isActive === false ||
        (dto.role !== undefined && dto.role !== admin.role))
    ) {
      throw new BadRequestException('You cannot deactivate or change your own role');
    }

    const removesActiveSuperAdmin =
      admin.role === 'super_admin' &&
      admin.isActive &&
      (dto.isActive === false ||
        (dto.role !== undefined && dto.role !== 'super_admin'));
    if (
      removesActiveSuperAdmin &&
      (await this.admins.countDocuments({
        role: 'super_admin',
        isActive: true,
      })) <= 1
    ) {
      throw new BadRequestException(
        'At least one active super admin must remain',
      );
    }

    if (dto.role !== undefined) admin.role = dto.role;
    if (dto.isActive !== undefined) admin.isActive = dto.isActive;
    if (dto.name !== undefined) admin.name = dto.name.trim();
    if (dto.phone !== undefined) admin.phone = dto.phone.trim();
    await admin.save();

    await this.activities.create({
      admin: actorId,
      action: 'admin.updated',
      targetType: 'admin',
      targetId: admin.id,
      details: JSON.stringify({
        role: dto.role,
        isActive: dto.isActive,
        name: dto.name,
        phone: dto.phone,
      }),
    });
    return this.publicAdmin(admin);
  }

  private publicAdmin(admin: AdminUserDocument) {
    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      phone: admin.phone,
      role: admin.role,
      isActive: admin.isActive,
      lastLoginAt: admin.lastLoginAt,
    };
  }
}
