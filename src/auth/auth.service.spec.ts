import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import { AuthService } from './auth.service.js';
import type { UserDocument } from '../users/user.schema.js';

vi.mock('argon2', () => ({
  default: {
    hash: vi.fn().mockResolvedValue('refresh-token-hash'),
    verify: vi.fn(),
  },
}));

describe('AuthService', () => {
  function createService(user: Partial<UserDocument>) {
    const signAsync = vi.fn().mockResolvedValueOnce('access-token').mockResolvedValueOnce('refresh-token');
    const jwt = { signAsync } as unknown as JwtService;
    const users = {
      findById: vi.fn().mockResolvedValue(user),
    } as unknown as Model<UserDocument>;
    const config = { get: vi.fn() } as unknown as ConfigService;
    return { service: new AuthService(users, jwt, config), signAsync, users };
  }

  it('enables vendor mode for a customer and returns a fresh session', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const user = {
      id: 'customer-1',
      name: 'Customer',
      phone: '+923001234567',
      roles: ['customer'],
      status: 'active',
      save,
    } as unknown as UserDocument;
    const { service, signAsync } = createService(user);

    const session = await service.becomeVendor(user.id);

    expect(user.roles).toEqual(['customer', 'vendor']);
    expect(session.user.roles).toEqual(['customer', 'vendor']);
    expect(session.accessToken).toBe('access-token');
    expect(session.refreshToken).toBe('refresh-token');
    expect(signAsync).toHaveBeenCalledTimes(2);
  });

  it('does not grant vendor mode to a non-customer account', async () => {
    const save = vi.fn();
    const user = {
      id: 'vendor-1',
      roles: ['vendor'],
      status: 'active',
      save,
    } as unknown as UserDocument;
    const { service, signAsync } = createService(user);

    await expect(service.becomeVendor(user.id)).rejects.toBeInstanceOf(ForbiddenException);
    expect(save).not.toHaveBeenCalled();
    expect(signAsync).not.toHaveBeenCalled();
  });
});
