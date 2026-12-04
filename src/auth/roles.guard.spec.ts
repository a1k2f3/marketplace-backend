import { hasRequiredRole } from './roles.guard.js';

describe('hasRequiredRole', () => {
  it('uses the administrator role claim instead of the broad admin marker', () => {
    expect(
      hasRequiredRole(
        { roles: ['admin'], adminRole: 'vendor_manager' },
        ['super_admin', 'admin'],
      ),
    ).toBe(false);
  });

  it('does not trust an admin marker when the specific role claim is absent', () => {
    expect(hasRequiredRole({ roles: ['admin'] }, ['admin'])).toBe(false);
  });

  it('continues to honor marketplace user roles', () => {
    expect(hasRequiredRole({ roles: ['vendor'] }, ['vendor'])).toBe(true);
    expect(hasRequiredRole({ roles: ['customer'] }, ['admin'])).toBe(false);
  });
});
