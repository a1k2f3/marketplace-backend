import { BadRequestException } from '@nestjs/common';
import { Model } from 'mongoose';
import type { AdminActivityDocument } from './admin-activity.schema.js';
import { AdminAccountsService } from './admin-accounts.service.js';
import type { AdminUserDocument } from './admin-user.schema.js';

describe('AdminAccountsService', () => {
  const superAdminId = '000000000000000000000001';

  it('prevents deactivating the last active super admin', async () => {
    const save = vi.fn();
    const admin = {
      id: superAdminId,
      role: 'super_admin',
      isActive: true,
      save,
    } as unknown as AdminUserDocument;
    const admins = {
      findById: vi.fn().mockResolvedValue(admin),
      countDocuments: vi.fn().mockResolvedValue(1),
    } as unknown as Model<AdminUserDocument>;
    const activities = {
      create: vi.fn(),
    } as unknown as Model<AdminActivityDocument>;
    const service = new AdminAccountsService(admins, activities);

    await expect(
      service.update(superAdminId, '000000000000000000000002', {
        isActive: false,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(save).not.toHaveBeenCalled();
  });

  it('prevents an administrator from changing their own role', async () => {
    const save = vi.fn();
    const countDocuments = vi.fn();
    const admin = {
      id: superAdminId,
      role: 'super_admin',
      isActive: true,
      save,
    } as unknown as AdminUserDocument;
    const admins = {
      findById: vi.fn().mockResolvedValue(admin),
      countDocuments,
    } as unknown as Model<AdminUserDocument>;
    const activities = {
      create: vi.fn(),
    } as unknown as Model<AdminActivityDocument>;
    const service = new AdminAccountsService(admins, activities);

    await expect(
      service.update(superAdminId, superAdminId, { role: 'admin' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(countDocuments).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});
