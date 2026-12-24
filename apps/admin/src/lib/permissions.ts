import { ROLE_DISPLAY, type AuthUser, type PermissionType } from '@aurevia/shared-types';

/**
 * Checks whether the authenticated user satisfies an optional permission requirement.
 * Mirrors backend semantics: `super_admin` holds full access; other roles use their resolved permission list.
 */
export function hasPermission(
  user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined,
  requiredPermission?: PermissionType,
): boolean {
  if (!requiredPermission) return true;
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  return user.permissions?.includes(requiredPermission) ?? false;
}

/**
 * Checks whether the user holds at least one of the listed permissions.
 */
export function hasAnyPermission(
  user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined,
  permissions: readonly PermissionType[],
): boolean {
  if (permissions.length === 0) return true;
  return permissions.some((perm) => hasPermission(user, perm));
}

/**
 * Formats an internal staff user's display role/designation consistently.
 */
export function formatRoleDisplay(
  user: Pick<AuthUser, 'role' | 'designation'> | null | undefined,
): string {
  if (!user) return '';
  if (user.designation?.trim()) return user.designation.trim();
  const display = ROLE_DISPLAY[user.role];
  if (display?.label) return display.label;
  return user.role
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
