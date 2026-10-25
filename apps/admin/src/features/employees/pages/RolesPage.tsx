import { INTERNAL_ROLES, ROLE_DISPLAY, RolePermissions, Permission, UserRoleType, PermissionType } from '@aurevia/shared-types';
import { RoleBadge } from '@/components/common/RoleBadge';

// Group permissions logically for the UI
const PERMISSION_GROUPS: Record<string, PermissionType[]> = {
  'Dashboard & Reports': [
    Permission.DASHBOARD_READ,
    Permission.REPORTS_READ,
    Permission.REPORTS_EXPORT,
    Permission.AUDIT_READ,
  ],
  'Access Control': [
    Permission.USERS_READ,
    Permission.USERS_CREATE,
    Permission.USERS_UPDATE,
    Permission.USERS_ARCHIVE,
    Permission.ROLES_READ,
    Permission.ROLES_MANAGE,
  ],
  'Customers & Leads': [
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_CREATE,
    Permission.CUSTOMERS_UPDATE,
    Permission.LEADS_READ,
    Permission.LEADS_CREATE,
    Permission.LEADS_UPDATE,
    Permission.TRIP_REQUESTS_READ,
    Permission.TRIP_REQUESTS_CREATE,
    Permission.TRIP_REQUESTS_UPDATE,
  ],
  'Financial': [
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_CREATE,
    Permission.QUOTATIONS_UPDATE,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_CREATE,
    Permission.PAYMENTS_UPDATE,
    Permission.REFUNDS_READ,
    Permission.REFUNDS_CREATE,
    Permission.REFUNDS_APPROVE,
  ],
  'Bookings': [
    Permission.BOOKINGS_READ,
    Permission.BOOKINGS_CREATE,
    Permission.BOOKINGS_UPDATE,
    Permission.BOOKINGS_CANCEL,
  ],
  'Destinations & Places': [
    Permission.DESTINATIONS_READ,
    Permission.DESTINATIONS_CREATE,
    Permission.DESTINATIONS_UPDATE,
    Permission.DESTINATIONS_ARCHIVE,
    Permission.PLACES_READ,
    Permission.PLACES_CREATE,
    Permission.PLACES_UPDATE,
    Permission.PLACES_ARCHIVE,
  ],
  'Inventory': [
    Permission.ACCOMMODATIONS_READ,
    Permission.ACCOMMODATIONS_CREATE,
    Permission.ACCOMMODATIONS_UPDATE,
    Permission.ACCOMMODATIONS_DELETE,
    Permission.ROOMS_READ,
    Permission.ROOMS_CREATE,
    Permission.ROOMS_UPDATE,
    Permission.ROOMS_ARCHIVE,
    Permission.TRANSPORTATION_READ,
    Permission.TRANSPORTATION_CREATE,
    Permission.TRANSPORTATION_UPDATE,
    Permission.TRANSPORTATION_DELETE,
    Permission.EXPERIENCES_READ,
    Permission.EXPERIENCES_CREATE,
    Permission.EXPERIENCES_UPDATE,
    Permission.EXPERIENCES_ARCHIVE,
  ],
};

export function RolesPage() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
        <p className="mt-1 text-sm text-slate-500">
          View system-defined roles and their access capabilities across the platform.
        </p>
      </div>

      <div className="flex flex-col gap-8">
        {INTERNAL_ROLES.map((role) => (
          <RoleCard key={role} role={role} />
        ))}
      </div>
    </div>
  );
}

function RoleCard({ role }: { role: UserRoleType }) {
  const display = ROLE_DISPLAY[role];
  const permissions = RolePermissions[role] || [];

  const hasPermission = (p: PermissionType) => permissions.includes(p);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
        <div className="flex items-center gap-4">
          <RoleBadge role={role} className="text-sm px-3 py-1" />
          <p className="text-sm text-slate-600">{display?.description}</p>
        </div>
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Object.entries(PERMISSION_GROUPS).map(([groupName, groupPermissions]) => {
            // Only show groups where the role has at least one permission
            const groupActivePerms = groupPermissions.filter(hasPermission);
            if (groupActivePerms.length === 0) return null;

            return (
              <div key={groupName} className="rounded-md border border-slate-100 bg-slate-50 p-4">
                <h3 className="mb-3 font-semibold text-slate-800 text-sm">{groupName}</h3>
                <ul className="space-y-2">
                  {groupPermissions.map((p) => {
                    const active = hasPermission(p);
                    // Simplify permission name for UI (e.g., 'destinations:read' -> 'read')
                    const action = p.split(':')[1].toUpperCase();
                    return (
                      <li
                        key={p}
                        className={`flex items-center text-xs ${
                          active ? 'text-slate-900' : 'text-slate-400 opacity-50'
                        }`}
                      >
                        <span className={`mr-2 flex h-4 w-4 items-center justify-center rounded-full ${active ? 'bg-green-100 text-green-600' : 'bg-slate-200 text-slate-400'}`}>
                          {active ? '✓' : '×'}
                        </span>
                        {action}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
