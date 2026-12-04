import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import argon2 from 'argon2';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from '../users/user.schema.js';
import { LoginDto, RefreshDto, RegisterDto, UpdateProfileDto } from './dtos.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    if (await this.users.exists({ phone: dto.phone })) {
      throw new ConflictException('A user with this phone number already exists');
    }

    const passwordHash = await argon2.hash(dto.password);
    const roles: UserRole[] = dto.role === 'vendor'
      ? ['customer', 'vendor']
      : ['customer'];
    const user = await this.users.create({
      phone: dto.phone,
      name: dto.name,
      passwordHash,
      roles,
    });

    return this.issueSession(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .findOne({ phone: dto.phone })
      .select('+passwordHash');
    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid phone number or password');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException('This account is not active');
    }

    user.lastLoginAt = new Date();
    await user.save();
    return this.issueSession(user);
  }

  async becomeVendor(userId: string) {
    const user = await this.users.findById(userId);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('An active customer account is required');
    }
    if (!user.roles.includes('customer')) {
      throw new ForbiddenException('Only customer accounts can enable vendor mode');
    }

    if (!user.roles.includes('vendor')) {
      user.roles.push('vendor');
      await user.save();
    }

    return this.issueSession(user);
  }

  async refresh(dto: RefreshDto) {
    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(dto.refreshToken, {
        secret:
          this.config.get<string>('JWT_REFRESH_SECRET') ??
          'replace-with-a-long-random-secret',
      });
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    const user = await this.users
      .findById(payload.sub)
      .select('+refreshTokenHash');
    if (!user?.refreshTokenHash) {
      throw new UnauthorizedException('Refresh session was not found');
    }
    if (!(await argon2.verify(user.refreshTokenHash, dto.refreshToken))) {
      throw new UnauthorizedException('Refresh session is invalid');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException('This account is not active');
    }
    return this.issueSession(user);
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException('User was not found');
    return this.publicUser(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.users.findOneAndUpdate(
      { _id: userId, roles: 'customer' },
      { $set: { name: dto.name.trim() } },
      { new: true, runValidators: true },
    );
    if (!user) throw new UnauthorizedException('Customer account was not found');
    return this.publicUser(user);
  }

  async logout(userId: string) {
    await this.users.findByIdAndUpdate(userId, { $unset: { refreshTokenHash: 1 } });
    return { success: true };
  }

  private async issueSession(user: UserDocument) {
    const payload = {
      sub: user.id,
      phone: user.phone,
      roles: user.roles,
    };
    const accessToken = await this.jwt.signAsync(payload, {
      secret:
        this.config.get<string>('JWT_ACCESS_SECRET') ??
        'replace-with-a-long-random-secret',
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN') ?? '15m',
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret:
        this.config.get<string>('JWT_REFRESH_SECRET') ??
        'replace-with-a-long-random-secret',
      expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN') ?? '7d',
    });
    user.refreshTokenHash = await argon2.hash(refreshToken);
    await user.save();

    return {
      accessToken,
      refreshToken,
      user: this.publicUser(user),
    };
  }

  private publicUser(user: UserDocument) {
    return {
      id: user.id,
      phone: user.phone,
      name: user.name,
      roles: user.roles,
      status: user.status,
      phoneVerified: user.phoneVerified,
    };
  }
}
