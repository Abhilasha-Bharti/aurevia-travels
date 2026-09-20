// ─── Roles & Permissions ────────────────────────────────────
// Role and permission definitions for the RBAC system.
// Backend is authoritative — these types define the contract.
// ─────────────────────────────────────────────────────────────

/** System-defined user roles */
export const UserRole = {
  CUSTOMER: 'customer',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
  OPERATIONS: 'operations',
  SALES: 'sales',
  CONTENT_MANAGER: 'content_manager',
  FINANCE: 'finance',
} as const;

export type UserRoleType = (typeof UserRole)[keyof typeof UserRole];

/** Resource-action permission format: "resource:action" */
export const Permission = {
  // Destinations
  DESTINATIONS_READ: 'destinations:read',
  DESTINATIONS_CREATE: 'destinations:create',
  DESTINATIONS_UPDATE: 'destinations:update',
  DESTINATIONS_DELETE: 'destinations:delete',

  // Accommodations
  ACCOMMODATIONS_READ: 'accommodations:read',
  ACCOMMODATIONS_CREATE: 'accommodations:create',
  ACCOMMODATIONS_UPDATE: 'accommodations:update',
  ACCOMMODATIONS_DELETE: 'accommodations:delete',

  // Transportation
  TRANSPORTATION_READ: 'transportation:read',
  TRANSPORTATION_CREATE: 'transportation:create',
  TRANSPORTATION_UPDATE: 'transportation:update',
  TRANSPORTATION_DELETE: 'transportation:delete',

  // Bookings
  BOOKINGS_READ: 'bookings:read',
  BOOKINGS_CREATE: 'bookings:create',
  BOOKINGS_UPDATE: 'bookings:update',
  BOOKINGS_APPROVE: 'bookings:approve',
  BOOKINGS_CANCEL: 'bookings:cancel',

  // Users
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_DELETE: 'users:delete',
  USERS_MANAGE: 'users:manage',

  // Roles
  ROLES_MANAGE: 'roles:manage',

  // Payments
  PAYMENTS_READ: 'payments:read',
  PAYMENTS_PROCESS: 'payments:process',
  PAYMENTS_REFUND: 'payments:refund',

  // Content
  CONTENT_READ: 'content:read',
  CONTENT_CREATE: 'content:create',
  CONTENT_UPDATE: 'content:update',
  CONTENT_DELETE: 'content:delete',

  // Reports
  REPORTS_READ: 'reports:read',

  // Audit
  AUDIT_READ: 'audit:read',
} as const;

export type PermissionType = (typeof Permission)[keyof typeof Permission];

/**
 * Default permissions per role.
 * Backend uses this as the source of truth for authorization.
 */
export const RolePermissions: Record<UserRoleType, readonly PermissionType[]> = {
  [UserRole.CUSTOMER]: [
    Permission.DESTINATIONS_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.TRANSPORTATION_READ,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_CREATE,
  ],

  [UserRole.ADMIN]: Object.values(Permission),

  [UserRole.SUPER_ADMIN]: Object.values(Permission),

  [UserRole.OPERATIONS]: [
    Permission.DESTINATIONS_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ACCOMMODATIONS_CREATE,
    Permission.ACCOMMODATIONS_UPDATE,
    Permission.TRANSPORTATION_READ,
    Permission.TRANSPORTATION_CREATE,
    Permission.TRANSPORTATION_UPDATE,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_UPDATE,
    Permission.BOOKINGS_APPROVE,
    Permission.USERS_READ,
  ],

  [UserRole.SALES]: [
    Permission.DESTINATIONS_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.TRANSPORTATION_READ,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_CREATE,
    Permission.BOOKINGS_UPDATE,
    Permission.USERS_READ,
    Permission.USERS_CREATE,
    Permission.PAYMENTS_READ,
  ],

  [UserRole.CONTENT_MANAGER]: [
    Permission.DESTINATIONS_READ,
    Permission.DESTINATIONS_CREATE,
    Permission.DESTINATIONS_UPDATE,
    Permission.ACCOMMODATIONS_READ,
    Permission.CONTENT_READ,
    Permission.CONTENT_CREATE,
    Permission.CONTENT_UPDATE,
    Permission.CONTENT_DELETE,
  ],

  [UserRole.FINANCE]: [
    Permission.BOOKINGS_READ,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_PROCESS,
    Permission.PAYMENTS_REFUND,
    Permission.REPORTS_READ,
  ],
} as const;
