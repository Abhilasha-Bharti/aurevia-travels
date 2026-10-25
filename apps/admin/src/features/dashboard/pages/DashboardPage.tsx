import { useEffect, useState } from 'react';
import { dashboardApi } from '../api/dashboard.api';
import type { DashboardOverview } from '@aurevia/shared-types';
import { Permission } from '@aurevia/shared-types';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const user = useSelector((state: RootState) => state.auth.user);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(false);
      const overview = await dashboardApi.getOverview();
      setData(overview);
    } catch (err) {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const hasPermission = (perm: string) => {
    if (user?.role === 'super_admin') return true;
    return user?.permissions?.includes(perm as any) ?? false;
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" aria-label="Loading dashboard" role="status" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto mt-12 max-w-lg rounded-xl border border-red-200 bg-red-50 p-8 text-center shadow-sm">
        <h3 className="mb-2 text-lg font-bold text-red-900">Unable to load dashboard data</h3>
        <p className="mb-6 text-sm text-red-700">
          There was a problem connecting to the operations server.
        </p>
        <button
          onClick={fetchDashboard}
          className="rounded-lg bg-red-100 px-6 py-2 text-sm font-medium text-red-900 hover:bg-red-200 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { destinations, recentActivity } = data;
  const isCatalogEmpty = destinations.total === 0;

  // Derive department/role display
  const roleDisplay = user?.designation || (user?.role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
  const departmentDisplay = user?.department ? ` · ${user.department}` : ' · Aurevia Travels';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 focus:outline-none">
      {/* Welcome Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.firstName}
          </h1>
          <p className="mt-2 text-base text-slate-600">
            {roleDisplay}{departmentDisplay}
          </p>
        </div>
        
        {/* Quick Actions based on permissions */}
        <div className="flex flex-wrap gap-3">
          {hasPermission(Permission.DESTINATIONS_CREATE) && (
            <Link
              to="/destinations/new"
              className="rounded-md bg-[#0B2345] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2"
            >
              + Add Destination
            </Link>
          )}
          {hasPermission(Permission.USERS_CREATE) && (
            <Link
              to="/employees"
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
            >
              + Add Employee
            </Link>
          )}
        </div>
      </div>

      {isCatalogEmpty ? (
        /* Empty State */
        <div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <h3 className="mb-2 text-xl font-semibold text-slate-900">Your operational workspace is ready</h3>
          <p className="mx-auto mb-8 max-w-md text-sm text-slate-500">
            Currently, there are no destinations in the inventory. Begin building the Aurevia travel catalog to unlock insights.
          </p>
          {hasPermission(Permission.DESTINATIONS_CREATE) && (
            <Link
              to="/destinations/new"
              className="inline-flex rounded-md bg-[#0B2345] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-800"
            >
              Add First Destination
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* Real Overview Metrics - Visible to those with READ access */}
          {hasPermission(Permission.DESTINATIONS_READ) && (
            <div>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Destination Inventory
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-500">Total Destinations</p>
                  <p className="mt-1 text-3xl font-semibold text-slate-900">{destinations.total}</p>
                </div>
                <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-5 shadow-sm">
                  <p className="text-sm font-medium text-emerald-800">Published</p>
                  <p className="mt-1 text-3xl font-semibold text-emerald-900">{destinations.published}</p>
                </div>
                <div className="rounded-lg border border-amber-100 bg-amber-50 p-5 shadow-sm">
                  <p className="text-sm font-medium text-amber-800">Drafts</p>
                  <p className="mt-1 text-3xl font-semibold text-amber-900">{destinations.draft}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-100 p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-600">Archived</p>
                  <p className="mt-1 text-3xl font-semibold text-slate-700">{destinations.archived}</p>
                </div>
              </div>
            </div>
          )}

          {/* Recent Activity */}
          {hasPermission(Permission.DESTINATIONS_READ) && recentActivity.destinations.length > 0 && (
            <div>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Recent Destination Updates
              </h2>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                <ul className="divide-y divide-slate-200">
                  {recentActivity.destinations.map((dest) => (
                    <li key={dest.id} className="p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <Link to={`/destinations/${dest.id}/edit`} className="font-medium text-slate-900 hover:text-blue-600">
                            {dest.name}
                          </Link>
                          <p className="text-sm text-slate-500">/{dest.slug}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            dest.status === 'published' ? 'bg-emerald-100 text-emerald-800' :
                            dest.status === 'draft' ? 'bg-amber-100 text-amber-800' :
                            'bg-slate-100 text-slate-800'
                          }`}>
                            {dest.status.charAt(0).toUpperCase() + dest.status.slice(1)}
                          </span>
                          <span className="text-sm text-slate-400">
                            {new Date(dest.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
