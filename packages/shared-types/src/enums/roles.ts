// ─── Roles & Permissions ────────────────────────────────────
// Role and permission definitions for the RBAC system.
// Backend is authoritative — these types define the contract.
// ─────────────────────────────────────────────────────────────

/** System-defined user roles */
export const UserRole = {
  CUSTOMER: 'customer',
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  MANAGER: 'manager',
  SALES_EXECUTIVE: 'sales_executive',
  TRAVEL_CONSULTANT: 'travel_consultant',
  OPERATIONS_EXECUTIVE: 'operations_executive',
  CONTENT_MANAGER: 'content_manager',
  FINANCE_MANAGER: 'finance_manager',
  SUPPORT_EXECUTIVE: 'support_executive',
  PARTNER_MANAGER: 'partner_manager',
  ANALYST: 'analyst',
  VIEWER: 'viewer',
} as const;

export type UserRoleType = (typeof UserRole)[keyof typeof UserRole];

/** All internal (non-customer) roles */
export const INTERNAL_ROLES: readonly UserRoleType[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.MANAGER,
  UserRole.SALES_EXECUTIVE,
  UserRole.TRAVEL_CONSULTANT,
  UserRole.OPERATIONS_EXECUTIVE,
  UserRole.CONTENT_MANAGER,
  UserRole.FINANCE_MANAGER,
  UserRole.SUPPORT_EXECUTIVE,
  UserRole.PARTNER_MANAGER,
  UserRole.ANALYST,
  UserRole.VIEWER,
] as const;

/**
 * Role hierarchy levels — higher number = higher authority.
 * Used to enforce: a user cannot create/modify users with equal or higher authority.
 */
export const ROLE_HIERARCHY: Record<UserRoleType, number> = {
  [UserRole.CUSTOMER]: 0,
  [UserRole.VIEWER]: 10,
  [UserRole.ANALYST]: 20,
  [UserRole.SUPPORT_EXECUTIVE]: 30,
  [UserRole.PARTNER_MANAGER]: 30,
  [UserRole.SALES_EXECUTIVE]: 30,
  [UserRole.TRAVEL_CONSULTANT]: 30,
  [UserRole.OPERATIONS_EXECUTIVE]: 30,
  [UserRole.CONTENT_MANAGER]: 30,
  [UserRole.FINANCE_MANAGER]: 30,
  [UserRole.MANAGER]: 50,
  [UserRole.ADMIN]: 80,
  [UserRole.SUPER_ADMIN]: 100,
} as const;

/** Resource-action permission format: "resource:action" */
export const Permission = {
  // Dashboard
  DASHBOARD_READ: 'dashboard:read',

  // Destinations
  DESTINATIONS_READ: 'destinations:read',
  DESTINATIONS_CREATE: 'destinations:create',
  DESTINATIONS_UPDATE: 'destinations:update',
  DESTINATIONS_ARCHIVE: 'destinations:archive',

  // Places
  PLACES_READ: 'places:read',
  PLACES_CREATE: 'places:create',
  PLACES_UPDATE: 'places:update',
  PLACES_ARCHIVE: 'places:archive',

  // Hotels (Accommodations)
  ACCOMMODATIONS_READ: 'accommodations:read',
  ACCOMMODATIONS_CREATE: 'accommodations:create',
  ACCOMMODATIONS_UPDATE: 'accommodations:update',
  ACCOMMODATIONS_DELETE: 'accommodations:delete',

  // Rooms
  ROOMS_READ: 'rooms:read',
  ROOMS_CREATE: 'rooms:create',
  ROOMS_UPDATE: 'rooms:update',
  ROOMS_ARCHIVE: 'rooms:archive',

  // Cabs / Transportation
  TRANSPORTATION_READ: 'transportation:read',
  TRANSPORTATION_CREATE: 'transportation:create',
  TRANSPORTATION_UPDATE: 'transportation:update',
  TRANSPORTATION_DELETE: 'transportation:delete',

  // Experiences
  EXPERIENCES_READ: 'experiences:read',
  EXPERIENCES_CREATE: 'experiences:create',
  EXPERIENCES_UPDATE: 'experiences:update',
  EXPERIENCES_ARCHIVE: 'experiences:archive',

  // Guides
  GUIDES_READ: 'guides:read',
  GUIDES_CREATE: 'guides:create',
  GUIDES_UPDATE: 'guides:update',
  GUIDES_ARCHIVE: 'guides:archive',

  // Photographers
  PHOTOGRAPHERS_READ: 'photographers:read',
  PHOTOGRAPHERS_CREATE: 'photographers:create',
  PHOTOGRAPHERS_UPDATE: 'photographers:update',
  PHOTOGRAPHERS_ARCHIVE: 'photographers:archive',

  // Packages
  PACKAGES_READ: 'packages:read',
  PACKAGES_CREATE: 'packages:create',
  PACKAGES_UPDATE: 'packages:update',
  PACKAGES_ARCHIVE: 'packages:archive',

  // Leads
  LEADS_READ: 'leads:read',
  LEADS_CREATE: 'leads:create',
  LEADS_UPDATE: 'leads:update',
  LEADS_ARCHIVE: 'leads:archive',

  // Customers
  CUSTOMERS_READ: 'customers:read',
  CUSTOMERS_CREATE: 'customers:create',
  CUSTOMERS_UPDATE: 'customers:update',

  // Trip Requests
  TRIP_REQUESTS_READ: 'trip_requests:read',
  TRIP_REQUESTS_CREATE: 'trip_requests:create',
  TRIP_REQUESTS_UPDATE: 'trip_requests:update',

  // Quotations
  QUOTATIONS_READ: 'quotations:read',
  QUOTATIONS_CREATE: 'quotations:create',
  QUOTATIONS_UPDATE: 'quotations:update',

  // Bookings
  BOOKINGS_READ: 'bookings:read',
  BOOKINGS_CREATE: 'bookings:create',
  BOOKINGS_UPDATE: 'bookings:update',
  BOOKINGS_CANCEL: 'bookings:cancel',

  // Payments
  PAYMENTS_READ: 'payments:read',
  PAYMENTS_CREATE: 'payments:create',
  PAYMENTS_UPDATE: 'payments:update',

  // Refunds
  REFUNDS_READ: 'refunds:read',
  REFUNDS_CREATE: 'refunds:create',
  REFUNDS_APPROVE: 'refunds:approve',

  // Users / Employees
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_ARCHIVE: 'users:archive',

  // Roles
  ROLES_READ: 'roles:read',
  ROLES_MANAGE: 'roles:manage',

  // Media
  MEDIA_READ: 'media:read',
  MEDIA_CREATE: 'media:create',
  MEDIA_UPDATE: 'media:update',
  MEDIA_DELETE: 'media:delete',

  // Reports
  REPORTS_READ: 'reports:read',
  REPORTS_EXPORT: 'reports:export',

  // Audit
  AUDIT_READ: 'audit:read',

  // Settings
  SETTINGS_READ: 'settings:read',
  SETTINGS_UPDATE: 'settings:update',

  // Content (legacy — kept for backward compatibility)
  CONTENT_READ: 'content:read',
  CONTENT_CREATE: 'content:create',
  CONTENT_UPDATE: 'content:update',
  CONTENT_DELETE: 'content:delete',
} as const;

export type PermissionType = (typeof Permission)[keyof typeof Permission];

/** All permission values as an array */
const ALL_PERMISSIONS = Object.values(Permission);

/**
 * Default permissions per role.
 * Backend uses this as the source of truth for authorization.
 */
export const RolePermissions: Record<UserRoleType, readonly PermissionType[]> = {
  // ─── Customer (public) ─────────────────────────────────────
  [UserRole.CUSTOMER]: [
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.TRANSPORTATION_READ,
    Permission.EXPERIENCES_READ,
    Permission.PACKAGES_READ,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_CREATE,
  ],

  // ─── Super Admin ───────────────────────────────────────────
  [UserRole.SUPER_ADMIN]: ALL_PERMISSIONS,

  // ─── Admin ─────────────────────────────────────────────────
  [UserRole.ADMIN]: ALL_PERMISSIONS.filter(
    (p) => p !== Permission.SETTINGS_UPDATE && p !== Permission.ROLES_MANAGE,
  ),

  // ─── Manager ───────────────────────────────────────────────
  [UserRole.MANAGER]: [
    Permission.DASHBOARD_READ,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ACCOMMODATIONS_CREATE,
    Permission.ACCOMMODATIONS_UPDATE,
    Permission.ROOMS_READ,
    Permission.ROOMS_CREATE,
    Permission.ROOMS_UPDATE,
    Permission.TRANSPORTATION_READ,
    Permission.TRANSPORTATION_CREATE,
    Permission.TRANSPORTATION_UPDATE,
    Permission.EXPERIENCES_READ,
    Permission.EXPERIENCES_CREATE,
    Permission.EXPERIENCES_UPDATE,
    Permission.GUIDES_READ,
    Permission.GUIDES_CREATE,
    Permission.GUIDES_UPDATE,
    Permission.PHOTOGRAPHERS_READ,
    Permission.PHOTOGRAPHERS_CREATE,
    Permission.PHOTOGRAPHERS_UPDATE,
    Permission.PACKAGES_READ,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_UPDATE,
    Permission.CUSTOMERS_READ,
    Permission.LEADS_READ,
    Permission.REPORTS_READ,
    Permission.MEDIA_READ,
    Permission.MEDIA_CREATE,
    Permission.MEDIA_UPDATE,
  ],

  // ─── Sales Executive ───────────────────────────────────────
  [UserRole.SALES_EXECUTIVE]: [
    Permission.DASHBOARD_READ,
    Permission.LEADS_READ,
    Permission.LEADS_CREATE,
    Permission.LEADS_UPDATE,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_CREATE,
    Permission.CUSTOMERS_UPDATE,
    Permission.TRIP_REQUESTS_READ,
    Permission.TRIP_REQUESTS_CREATE,
    Permission.TRIP_REQUESTS_UPDATE,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_CREATE,
    Permission.QUOTATIONS_UPDATE,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.EXPERIENCES_READ,
    Permission.PACKAGES_READ,
    Permission.BOOKINGS_READ,
  ],

  // ─── Travel Consultant ────────────────────────────────────
  [UserRole.TRAVEL_CONSULTANT]: [
    Permission.DASHBOARD_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_UPDATE,
    Permission.TRIP_REQUESTS_READ,
    Permission.TRIP_REQUESTS_CREATE,
    Permission.TRIP_REQUESTS_UPDATE,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_CREATE,
    Permission.QUOTATIONS_UPDATE,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.TRANSPORTATION_READ,
    Permission.EXPERIENCES_READ,
    Permission.GUIDES_READ,
    Permission.PHOTOGRAPHERS_READ,
    Permission.PACKAGES_READ,
    Permission.BOOKINGS_READ,
  ],

  // ─── Operations Executive ─────────────────────────────────
  [UserRole.OPERATIONS_EXECUTIVE]: [
    Permission.DASHBOARD_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ACCOMMODATIONS_UPDATE,
    Permission.ROOMS_READ,
    Permission.ROOMS_UPDATE,
    Permission.TRANSPORTATION_READ,
    Permission.TRANSPORTATION_UPDATE,
    Permission.EXPERIENCES_READ,
    Permission.EXPERIENCES_UPDATE,
    Permission.GUIDES_READ,
    Permission.GUIDES_UPDATE,
    Permission.PHOTOGRAPHERS_READ,
    Permission.PHOTOGRAPHERS_UPDATE,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_UPDATE,
    Permission.CUSTOMERS_READ,
    Permission.TRIP_REQUESTS_READ,
  ],

  // ─── Content Manager ──────────────────────────────────────
  [UserRole.CONTENT_MANAGER]: [
    Permission.DASHBOARD_READ,
    Permission.DESTINATIONS_READ,
    Permission.DESTINATIONS_CREATE,
    Permission.DESTINATIONS_UPDATE,
    Permission.DESTINATIONS_ARCHIVE,
    Permission.PLACES_READ,
    Permission.PLACES_CREATE,
    Permission.PLACES_UPDATE,
    Permission.PLACES_ARCHIVE,
    Permission.EXPERIENCES_READ,
    Permission.EXPERIENCES_CREATE,
    Permission.EXPERIENCES_UPDATE,
    Permission.EXPERIENCES_ARCHIVE,
    Permission.PACKAGES_READ,
    Permission.PACKAGES_CREATE,
    Permission.PACKAGES_UPDATE,
    Permission.PACKAGES_ARCHIVE,
    Permission.MEDIA_READ,
    Permission.MEDIA_CREATE,
    Permission.MEDIA_UPDATE,
    Permission.MEDIA_DELETE,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.CONTENT_READ,
    Permission.CONTENT_CREATE,
    Permission.CONTENT_UPDATE,
    Permission.CONTENT_DELETE,
  ],

  // ─── Finance Manager ──────────────────────────────────────
  [UserRole.FINANCE_MANAGER]: [
    Permission.DASHBOARD_READ,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_CREATE,
    Permission.PAYMENTS_UPDATE,
    Permission.REFUNDS_READ,
    Permission.REFUNDS_CREATE,
    Permission.REFUNDS_APPROVE,
    Permission.BOOKINGS_READ,
    Permission.CUSTOMERS_READ,
    Permission.QUOTATIONS_READ,
    Permission.REPORTS_READ,
    Permission.REPORTS_EXPORT,
  ],

  // ─── Support Executive ────────────────────────────────────
  [UserRole.SUPPORT_EXECUTIVE]: [
    Permission.DASHBOARD_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_UPDATE,
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_UPDATE,
    Permission.TRIP_REQUESTS_READ,
    Permission.LEADS_READ,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.EXPERIENCES_READ,
    Permission.PACKAGES_READ,
  ],

  // ─── Partner Manager ──────────────────────────────────────
  [UserRole.PARTNER_MANAGER]: [
    Permission.DASHBOARD_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ACCOMMODATIONS_CREATE,
    Permission.ACCOMMODATIONS_UPDATE,
    Permission.ROOMS_READ,
    Permission.ROOMS_CREATE,
    Permission.ROOMS_UPDATE,
    Permission.GUIDES_READ,
    Permission.GUIDES_CREATE,
    Permission.GUIDES_UPDATE,
    Permission.PHOTOGRAPHERS_READ,
    Permission.PHOTOGRAPHERS_CREATE,
    Permission.PHOTOGRAPHERS_UPDATE,
    Permission.TRANSPORTATION_READ,
    Permission.TRANSPORTATION_CREATE,
    Permission.TRANSPORTATION_UPDATE,
    Permission.REPORTS_READ,
  ],

  // ─── Analyst ───────────────────────────────────────────────
  [UserRole.ANALYST]: [
    Permission.DASHBOARD_READ,
    Permission.REPORTS_READ,
    Permission.REPORTS_EXPORT,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.TRANSPORTATION_READ,
    Permission.EXPERIENCES_READ,
    Permission.GUIDES_READ,
    Permission.PHOTOGRAPHERS_READ,
    Permission.PACKAGES_READ,
    Permission.BOOKINGS_READ,
    Permission.CUSTOMERS_READ,
    Permission.LEADS_READ,
    Permission.PAYMENTS_READ,
  ],

  // ─── Viewer ────────────────────────────────────────────────
  [UserRole.VIEWER]: [
    Permission.DASHBOARD_READ,
    Permission.DESTINATIONS_READ,
    Permission.PLACES_READ,
    Permission.ACCOMMODATIONS_READ,
    Permission.ROOMS_READ,
    Permission.BOOKINGS_READ,
    Permission.REPORTS_READ,
  ],
} as const;

/** Role display metadata */
export const ROLE_DISPLAY: Record<UserRoleType, { label: string; description: string }> = {
  [UserRole.CUSTOMER]: { label: 'Customer', description: 'End customer account' },
  [UserRole.SUPER_ADMIN]: { label: 'Super Admin', description: 'Full system access with security controls' },
  [UserRole.ADMIN]: { label: 'Admin', description: 'Broad operational access' },
  [UserRole.MANAGER]: { label: 'Manager', description: 'Departmental management' },
  [UserRole.SALES_EXECUTIVE]: { label: 'Sales Executive', description: 'Lead and quotation management' },
  [UserRole.TRAVEL_CONSULTANT]: { label: 'Travel Consultant', description: 'Customer journey planning' },
  [UserRole.OPERATIONS_EXECUTIVE]: { label: 'Operations Executive', description: 'Operational execution' },
  [UserRole.CONTENT_MANAGER]: { label: 'Content Manager', description: 'Destination and media content' },
  [UserRole.FINANCE_MANAGER]: { label: 'Finance Manager', description: 'Payments, refunds, financial reporting' },
  [UserRole.SUPPORT_EXECUTIVE]: { label: 'Support Executive', description: 'Customer support' },
  [UserRole.PARTNER_MANAGER]: { label: 'Partner Manager', description: 'Partner and vendor management' },
  [UserRole.ANALYST]: { label: 'Analyst', description: 'Read-only analytics and reporting' },
  [UserRole.VIEWER]: { label: 'Viewer', description: 'Read-only access' },
};

/** User status values */
export const UserStatus = {
  ACTIVE: 'active',
  INVITED: 'invited',
  SUSPENDED: 'suspended',
  INACTIVE: 'inactive',
} as const;

export type UserStatusType = (typeof UserStatus)[keyof typeof UserStatus];
