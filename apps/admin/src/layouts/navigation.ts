import { Permission, type AuthUser, type PermissionType } from '@aurevia/shared-types';
import { hasPermission } from '@/lib/permissions';

export type NavItem = {
  name: string;
  path: string;
  requiredPermission?: PermissionType;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export type NavIconKey =
  | 'dashboard'
  | 'inquiries'
  | 'destinations'
  | 'places'
  | 'hotels'
  | 'employees'
  | 'roles';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export const ADMIN_NAV_GROUPS: readonly NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { name: 'Dashboard', path: '/dashboard', requiredPermission: Permission.DASHBOARD_READ },
    ],
  },
  {
    title: 'Customer Inquiries',
    items: [
      { name: 'Trip Inquiries', path: '/inquiries', requiredPermission: Permission.LEADS_READ },
    ],
  },
  {
    title: 'Travel Inventory',
    items: [
      { name: 'Destinations', path: '/destinations', requiredPermission: Permission.DESTINATIONS_READ },
      { name: 'Places', path: '/places', requiredPermission: Permission.PLACES_READ },
      { name: 'Hotels', path: '/hotels', requiredPermission: Permission.ACCOMMODATIONS_READ },
    ],
  },
  {
    title: 'Management',
    items: [
      { name: 'Employees', path: '/employees', requiredPermission: Permission.USERS_READ },
      { name: 'Roles & Permissions', path: '/roles', requiredPermission: Permission.USERS_READ },
    ],
  },
];

export const NAV_ICON_MAP: Record<string, NavIconKey> = {
  '/dashboard': 'dashboard',
  '/inquiries': 'inquiries',
  '/destinations': 'destinations',
  '/places': 'places',
  '/hotels': 'hotels',
  '/employees': 'employees',
  '/roles': 'roles',
};

/**
 * Filters sidebar navigation groups to items permitted for the current authenticated user.
 */
export function getVisibleNavGroups(
  user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined,
): NavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    title: group.title,
    items: group.items.filter((item) => hasPermission(user, item.requiredPermission)),
  })).filter((group) => group.items.length > 0);
}

/**
 * Resolves the active page title shown in the shell header.
 */
export function getHeaderTitle(pathname: string): string {
  if (pathname === '/dashboard') return 'Overview';
  if (pathname.startsWith('/inquiries')) return 'Trip Inquiries';
  if (pathname.startsWith('/destinations')) return 'Destinations';
  if (pathname.startsWith('/places')) return 'Places';
  if (pathname === '/rooms' || /^\/hotels\/[^/]+\/rooms$/.test(pathname)) return 'Rooms';
  if (pathname.startsWith('/hotels')) return 'Hotels';
  if (pathname.startsWith('/employees')) return 'Employees';
  if (pathname.startsWith('/roles')) return 'Roles & Permissions';
  if (pathname === '/account/change-password') return 'Change Password';
  if (pathname.startsWith('/unauthorized')) return 'Access Restricted';
  return 'Aurevia Admin';
}

/**
 * Builds structured breadcrumbs from the current route pathname.
 */
export function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === '/account/change-password') {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Change Password' }];
  }

  if (pathname === '/dashboard' || pathname === '/') {
    return [{ label: 'Admin' }, { label: 'Overview' }];
  }

  if (pathname.startsWith('/inquiries')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Trip Inquiries' }];
  }

  if (pathname === '/destinations/new') {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Destinations', path: '/destinations' },
      { label: 'New Destination' },
    ];
  }
  if (pathname.startsWith('/destinations/') && pathname.endsWith('/edit')) {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Destinations', path: '/destinations' },
      { label: 'Edit Destination' },
    ];
  }
  if (pathname.startsWith('/destinations')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Destinations' }];
  }

  if (pathname === '/places/new') {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Places', path: '/places' },
      { label: 'New Place' },
    ];
  }
  if (pathname.startsWith('/places/') && pathname.endsWith('/edit')) {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Places', path: '/places' },
      { label: 'Edit Place' },
    ];
  }
  if (pathname.startsWith('/places')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Places' }];
  }

  if (pathname.startsWith('/hotels/') && pathname.endsWith('/rooms')) {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Hotels', path: '/hotels' },
      { label: 'Rooms' },
    ];
  }
  if (pathname === '/rooms') {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Hotels', path: '/hotels' },
      { label: 'Rooms' },
    ];
  }
  if (pathname === '/hotels/new') {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Hotels', path: '/hotels' },
      { label: 'New Hotel' },
    ];
  }
  if (pathname.startsWith('/hotels/') && pathname.endsWith('/edit')) {
    return [
      { label: 'Overview', path: '/dashboard' },
      { label: 'Hotels', path: '/hotels' },
      { label: 'Edit Hotel' },
    ];
  }
  if (pathname.startsWith('/hotels')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Hotels' }];
  }

  if (pathname.startsWith('/employees')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Employees' }];
  }

  if (pathname.startsWith('/roles')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Roles & Permissions' }];
  }

  if (pathname.startsWith('/unauthorized')) {
    return [{ label: 'Overview', path: '/dashboard' }, { label: 'Access Restricted' }];
  }

  return [{ label: 'Admin' }, { label: 'Overview' }];
}
