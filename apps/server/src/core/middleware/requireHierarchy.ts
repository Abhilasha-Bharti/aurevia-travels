
import { ROLE_HIERARCHY, type UserRoleType } from '@aurevia/shared-types';
import { AuthorizationError } from '../errors/index.js';

/**
 * Validates that the authenticated user has sufficient hierarchy to assign or manage the target role.
 * 
 * Rules:
 * 1. User cannot manage a role higher than or equal to their own (except SUPER_ADMIN managing SUPER_ADMINs).
 * 2. Specialized roles cannot create higher roles.
 * 
 * @param req - Express request
 * @param targetRole - The role being created/modified
 */
export function checkHierarchy(userRole: UserRoleType, targetRole: UserRoleType): void {
  const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
  const targetLevel = ROLE_HIERARCHY[targetRole] ?? 0;

  if (userRole === 'super_admin') {
    return; // Super Admin can do anything
  }

  if (userLevel <= targetLevel) {
    throw new AuthorizationError(
      `You do not have permission to assign or manage the role: ${targetRole}`
    );
  }
}
