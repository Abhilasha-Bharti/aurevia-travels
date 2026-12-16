import { describe, it, expect } from 'vitest';
import { Permission } from '@aurevia/shared-types';
import { ADMIN_NAV_GROUPS, getHeaderTitle } from '../AdminShell';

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
    expect(getHeaderTitle('/unknown')).toBe('Aurevia Admin');
  });
});
