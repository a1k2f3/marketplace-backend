import { createHash } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { Model } from 'mongoose';
import { GuestSessionDocument } from './guest-session.schema.js';
import { GuestsService } from './guests.service.js';

describe('GuestsService', () => {
  it('updates guest identity only after resolving the session token', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const session = {
      id: 'guest-1',
      name: 'Old name',
      phone: '+923001234567',
      expiresAt: new Date(Date.now() + 60_000),
      save,
    } as unknown as GuestSessionDocument;
    const findOne = vi.fn().mockResolvedValue(session);
    const model = { findOne } as unknown as Model<GuestSessionDocument>;
    const service = new GuestsService(model);

    const updated = await service.updateIdentity('secret-token', {
      name: ' New name ',
      phone: '+923009876543',
    });

    expect(findOne).toHaveBeenCalledWith({
      tokenHash: createHash('sha256').update('secret-token').digest('hex'),
      status: 'active',
      expiresAt: { $gt: expect.any(Date) },
    });
    expect(session.name).toBe('New name');
    expect(session.phone).toBe('+923009876543');
    expect(save).toHaveBeenCalledOnce();
    expect(updated).toMatchObject({ id: 'guest-1', name: 'New name', phone: '+923009876543' });
  });

  it('rejects identity updates for an invalid session token', async () => {
    const model = { findOne: vi.fn().mockResolvedValue(null) } as unknown as Model<GuestSessionDocument>;
    const service = new GuestsService(model);

    await expect(service.updateIdentity('invalid-token', {
      name: 'Guest name',
      phone: '+923001234567',
    })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('keeps the existing phone when a guest omits it', async () => {
    const session = {
      id: 'guest-1',
      name: 'Old name',
      phone: '+923001234567',
      expiresAt: new Date(Date.now() + 60_000),
      save: vi.fn().mockResolvedValue(undefined),
    } as unknown as GuestSessionDocument;
    const model = {
      findOne: vi.fn().mockResolvedValue(session),
    } as unknown as Model<GuestSessionDocument>;
    const service = new GuestsService(model);

    await service.updateIdentity('secret-token', { name: 'Guest name' });

    expect(session.name).toBe('Guest name');
    expect(session.phone).toBe('+923001234567');
  });
});
