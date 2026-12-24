import { describe, it, expect } from 'vitest';
import { Permission, RolePermissions, UserRole } from '@aurevia/shared-types';
import {
  ADMIN_NAV_GROUPS,
  getBreadcrumbs,
  getHeaderTitle,
  getVisibleNavGroups,
} from '../navigation';

describe('Admin Navigation & Inventory Routes', () => {
  it('registers Customer Inquiries nav group with Trip Inquiries', () => {
    const inquiryGroup = ADMIN_NAV_GROUPS.find((group) => group.title === 'Customer Inquiries');
    expect(inquiryGroup).toBeDefined();

    const items = inquiryGroup?.items ?? [];
    expect(items).toHaveLength(1);

    expect(items[0]).toEqual({
      name: 'Trip Inquiries',
      path: '/inquiries',
      requiredPermission: Permission.LEADS_READ,
    });
  });

  it('registers Travel Inventory nav group with Destinations, Places, and Hotels', () => {
    const travelGroup = ADMIN_NAV_GROUPS.find((group) => group.title === 'Travel Inventory');
    expect(travelGroup).toBeDefined();

    const items = travelGroup?.items ?? [];
    expect(items).toHaveLength(3);

    expect(items[0]).toEqual({
      name: 'Destinations',
      path: '/destinations',
      requiredPermission: Permission.DESTINATIONS_READ,
    });

    expect(items[1]).toEqual({
      name: 'Places',
      path: '/places',
      requiredPermission: Permission.PLACES_READ,
    });

    expect(items[2]).toEqual({
      name: 'Hotels',
      path: '/hotels',
      requiredPermission: Permission.ACCOMMODATIONS_READ,
    });
  });

  it('correctly maps route paths to header titles', () => {
    expect(getHeaderTitle('/dashboard')).toBe('Overview');
    expect(getHeaderTitle('/inquiries')).toBe('Trip Inquiries');
    expect(getHeaderTitle('/destinations')).toBe('Destinations');
    expect(getHeaderTitle('/destinations/new')).toBe('Destinations');
    expect(getHeaderTitle('/destinations/123/edit')).toBe('Destinations');

    expect(getHeaderTitle('/places')).toBe('Places');
    expect(getHeaderTitle('/places/new')).toBe('Places');
    expect(getHeaderTitle('/places/abc-place/edit')).toBe('Places');

    expect(getHeaderTitle('/hotels')).toBe('Hotels');
    expect(getHeaderTitle('/hotels/new')).toBe('Hotels');
    expect(getHeaderTitle('/hotels/xyz-hotel/edit')).toBe('Hotels');

    expect(getHeaderTitle('/employees')).toBe('Employees');
    expect(getHeaderTitle('/roles')).toBe('Roles & Permissions');
    expect(getHeaderTitle('/unauthorized')).toBe('Access Restricted');
    expect(getHeaderTitle('/unknown')).toBe('Aurevia Admin');
  });

  it('filters visible navigation groups strictly according to user role permissions', () => {
    const salesGroups = getVisibleNavGroups({
      role: UserRole.SALES_EXECUTIVE,
      permissions: RolePermissions[UserRole.SALES_EXECUTIVE],
    });
    const salesPaths = salesGroups.flatMap((g) => g.items.map((i) => i.path));
    expect(salesPaths).toContain('/dashboard');
    expect(salesPaths).toContain('/inquiries');
    expect(salesPaths).toContain('/destinations');
    expect(salesPaths).not.toContain('/employees');
    expect(salesPaths).not.toContain('/roles');

    const superAdminGroups = getVisibleNavGroups({
      role: UserRole.SUPER_ADMIN,
      permissions: [],
    });
    const superPaths = superAdminGroups.flatMap((g) => g.items.map((i) => i.path));
    expect(superPaths).toContain('/employees');
    expect(superPaths).toContain('/roles');
  });

  it('builds structured breadcrumb trails for list and form routes', () => {
    expect(getBreadcrumbs('/dashboard')).toEqual([
      { label: 'Admin' },
      { label: 'Overview' },
    ]);
    expect(getBreadcrumbs('/destinations/new')).toEqual([
      { label: 'Overview', path: '/dashboard' },
      { label: 'Destinations', path: '/destinations' },
      { label: 'New Destination' },
    ]);
    expect(getBreadcrumbs('/hotels/hotel-1/edit')).toEqual([
      { label: 'Overview', path: '/dashboard' },
      { label: 'Hotels', path: '/hotels' },
      { label: 'Edit Hotel' },
    ]);
  });
});
