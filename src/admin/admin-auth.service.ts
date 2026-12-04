import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import argon2 from 'argon2';
import { Model } from 'mongoose';
import { AdminUser, AdminUserDocument } from './admin-user.schema.js';
import { AdminLoginDto } from './admin-auth.dto.js';

@Injectable()
export class AdminAuthService {
  constructor(
    @InjectModel(AdminUser.name) private readonly admins: Model<AdminUserDocument>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: AdminLoginDto) {
    let admin = await this.admins
      .findOne({ email: dto.email.toLowerCase(), isActive: true })
      .select('+passwordHash');

    if (!admin && (await this.admins.countDocuments()) === 0) {
      const bootstrapEmail = this.config.get<string>('ADMIN_BOOTSTRAP_EMAIL');
      const bootstrapPassword = this.config.get<string>('ADMIN_BOOTSTRAP_PASSWORD');
      if (
        !bootstrapEmail ||
        !bootstrapPassword ||
        dto.email.toLowerCase() !== bootstrapEmail.toLowerCase() ||
        dto.password !== bootstrapPassword
      ) {
        throw new UnauthorizedException('Invalid administrator credentials');
      }
      admin = await this.admins.create({
        email: bootstrapEmail.toLowerCase(),
        name: this.config.get<string>('ADMIN_BOOTSTRAP_NAME'),
        phone: this.config.get<string>('ADMIN_BOOTSTRAP_PHONE'),
        passwordHash: await argon2.hash(bootstrapPassword),
        role: 'super_admin',
      });
    } else if (
      !admin ||
      !(await argon2.verify(admin.passwordHash, dto.password))
    ) {
      throw new UnauthorizedException('Invalid administrator credentials');
    }

    admin.lastLoginAt = new Date();
    await admin.save();
    const accessToken = await this.jwt.signAsync(
      { sub: admin.id, email: admin.email, roles: ['admin'], adminRole: admin.role },
      {
        secret:
          this.config.get<string>('JWT_ACCESS_SECRET') ??
          'replace-with-a-long-random-secret',
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN') ?? '15m',
      },
    );
    return {
      accessToken,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        phone: admin.phone,
        role: admin.role,
      },
    };
  }
}
