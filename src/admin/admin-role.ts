export const ADMIN_ROLES = [
  'super_admin',
  'admin',
  'vendor_manager',
  'support',
  'content_manager',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ACCESS = {
  all: ADMIN_ROLES,
  operations: ['super_admin', 'admin'],
  vendors: ['super_admin', 'admin', 'vendor_manager'],
  content: ['super_admin', 'admin', 'content_manager'],
  supportRead: ['super_admin', 'admin', 'support'],
  superAdmin: ['super_admin'],
} as const;
