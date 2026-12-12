import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Model } from 'mongoose';
import { GuestSession, GuestSessionDocument } from './guest-session.schema.js';
import { CreateGuestSessionDto, UpdateGuestIdentityDto } from './guest.dto.js';

@Injectable()
export class GuestsService {
  constructor(
    @InjectModel(GuestSession.name)
    private readonly sessions: Model<GuestSessionDocument>,
  ) {}

  async create(dto: CreateGuestSessionDto) {
    const token = randomBytes(32).toString('hex');
    const recoveryCode = randomBytes(18).toString('base64url');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const session = await this.sessions.create({
      tokenHash: this.hash(token),
      recoveryCodeHash: this.hash(recoveryCode),
      name: dto.name,
      phone: dto.phone,
      expiresAt,
    });
    return {
      guestSessionId: session.id,
      guestSessionToken: token,
      recoveryCode,
      expiresAt,
    };
  }

  async resolve(token: string) {
    const session = await this.sessions.findOne({
      tokenHash: this.hash(token),
      status: 'active',
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      throw new UnauthorizedException('Guest session is invalid or expired');
    }
    return session;
  }

  async getSession(token: string) {
    const session = await this.resolve(token);
    return {
      id: session.id,
      name: session.name,
      phone: session.phone,
      expiresAt: session.expiresAt,
    };
  }

  async updateIdentity(token: string, dto: UpdateGuestIdentityDto) {
    const session = await this.resolve(token);
    session.name = dto.name.trim();
    if (dto.phone) session.phone = dto.phone;
    await session.save();
    return {
      id: session.id,
      name: session.name,
      phone: session.phone,
      expiresAt: session.expiresAt,
    };
  }

  async recover(recoveryCode: string) {
    const recoveryCodeHash = this.hash(recoveryCode);
    const session = await this.sessions.findOne({
      recoveryCodeHash,
      status: 'active',
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      throw new UnauthorizedException('Recovery code is invalid or expired');
    }

    const token = randomBytes(32).toString('hex');
    const nextRecoveryCode = randomBytes(18).toString('base64url');
    session.tokenHash = this.hash(token);
    session.recoveryCodeHash = this.hash(nextRecoveryCode);
    session.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await session.save();
    return {
      guestSessionId: session.id,
      guestSessionToken: token,
      recoveryCode: nextRecoveryCode,
      expiresAt: session.expiresAt,
    };
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
