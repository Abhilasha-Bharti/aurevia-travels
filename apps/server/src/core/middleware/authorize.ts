import type { Request, Response, NextFunction } from 'express';
import type { PermissionType, UserRoleType } from '@aurevia/shared-types';
import { RolePermissions } from '@aurevia/shared-types';
import { AuthorizationError } from '../errors/index.js';

/**
 * Authorization middleware factory.
 * Checks that the authenticated user's role has the required permission.
 *
 * Must be used AFTER the `authenticate` middleware.
 *
 * @param requiredPermission - The permission string to check (e.g., "destinations:create")
 */
export function authorize(requiredPermission: PermissionType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AuthorizationError('Authentication required before authorization'));
      return;
    }

    const userRole = req.user.role as UserRoleType;
    const permissions = RolePermissions[userRole];

    if (!permissions) {
      next(new AuthorizationError(`Unknown role: ${userRole}`));
      return;
    }

    if (!permissions.includes(requiredPermission)) {
      next(
        new AuthorizationError(
          `Permission '${requiredPermission}' is required for this action`,
        ),
      );
      return;
    }

    next();
  };
}
