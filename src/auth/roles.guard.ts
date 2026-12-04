import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRole } from '../admin/admin-role.js';
import { ROLES_KEY } from './roles.decorator.js';

type RoleUser = { roles?: string[]; adminRole?: AdminRole };

export function hasRequiredRole(
  user: RoleUser | undefined,
  requiredRoles: string[],
): boolean {
  if (user?.adminRole) return requiredRoles.includes(user.adminRole);
  if (user?.roles?.includes('admin')) return false;
  return requiredRoles.some((role) => user?.roles?.includes(role));
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles?.length) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as RoleUser | undefined;
    return hasRequiredRole(user, requiredRoles);
  }
}
