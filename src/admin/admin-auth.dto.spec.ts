import { validate } from 'class-validator';
import { AdminLoginDto } from './admin-auth.dto.js';

describe('AdminLoginDto', () => {
  const createDto = (password: string) =>
    Object.assign(new AdminLoginDto(), {
      email: 'admin@example.com',
      password,
    });

  it('accepts passwords at the 8- and 20-character boundaries', async () => {
    await expect(validate(createDto('a'.repeat(8)))).resolves.toHaveLength(0);
    await expect(validate(createDto('a'.repeat(20)))).resolves.toHaveLength(0);
  });

  it('rejects passwords outside the 8–20 character range', async () => {
    const tooShort = await validate(createDto('a'.repeat(7)));
    const tooLong = await validate(createDto('a'.repeat(21)));

    expect(tooShort.some(({ property }) => property === 'password')).toBe(true);
    expect(tooLong.some(({ property }) => property === 'password')).toBe(true);
  });
});
