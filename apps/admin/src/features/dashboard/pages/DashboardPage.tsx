import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowRight,
  Building2,
  Landmark,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Permission,
  type DashboardOverview,
  type IInquiry,
  type InquiryStatus,
} from '@aurevia/shared-types';
import type { RootState } from '@/store';
import { formatRoleDisplay, hasPermission } from '@/lib/permissions';
import { dashboardApi } from '../api/dashboard.api';
import { inquiryApi } from '@/features/inquiries/api/inquiry.api';
import { listPlacesAdmin } from '@/features/places/api/place.api';
import { listHotelsAdmin } from '@/features/hotels/api/hotel.api';
import { employeeApi } from '@/features/employees/api/employee.api';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SkeletonCard,
  SkeletonText,
  type BadgeVariant,
} from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';

type MetricResult<T> =
  | { status: 'ready'; data: T }
  | { status: 'unavailable' }
  | { status: 'unauthorized' };

interface DashboardMetricsState {
  overview: MetricResult<DashboardOverview>;
  inquiries: MetricResult<{ total: number; recent: IInquiry[] }>;
  placesTotal: MetricResult<number>;
  hotelsTotal: MetricResult<number>;
  employeesTotal: MetricResult<number>;
}

const INQUIRY_STATUS_BADGE: Record<
  InquiryStatus,
  { label: string; variant: BadgeVariant }
> = {
  new: { label: 'New Lead', variant: 'info' },
  contacted: { label: 'Contacted', variant: 'warning' },
  qualified: { label: 'Qualified', variant: 'featured' },
  converted: { label: 'Converted', variant: 'success' },
  closed: { label: 'Closed', variant: 'neutral' },
};

const DESTINATION_STATUS_VARIANT: Record<string, BadgeVariant> = {
  published: 'published',
  draft: 'draft',
  archived: 'archived',
};

function formatDateShort(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function DashboardPage() {
  const user = useSelector((state: RootState) => state.auth.user);
  const [loading, setLoading] = useState(true);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [metrics, setMetrics] = useState<DashboardMetricsState | null>(null);

  const canReadDashboard = hasPermission(user, Permission.DASHBOARD_READ);
  const canReadDestinations = hasPermission(user, Permission.DESTINATIONS_READ);
  const canCreateDestinations = hasPermission(user, Permission.DESTINATIONS_CREATE);
  const canReadPlaces = hasPermission(user, Permission.PLACES_READ);
  const canCreatePlaces = hasPermission(user, Permission.PLACES_CREATE);
  const canReadHotels = hasPermission(user, Permission.ACCOMMODATIONS_READ);
  const canCreateHotels = hasPermission(user, Permission.ACCOMMODATIONS_CREATE);
  const canReadInquiries = hasPermission(user, Permission.LEADS_READ);
  const canReadEmployees = hasPermission(user, Permission.USERS_READ);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      const [overviewRes, inquiriesRes, placesRes, hotelsRes, employeesRes] =
        await Promise.allSettled([
          canReadDashboard ? dashboardApi.getOverview() : Promise.reject(new Error('forbidden')),
          canReadInquiries
            ? inquiryApi.getInquiries({
                page: 1,
                limit: 5,
                sortBy: 'createdAt',
                sortOrder: 'desc',
              })
            : Promise.reject(new Error('forbidden')),
          canReadPlaces
            ? listPlacesAdmin({ page: 1, limit: 1 })
            : Promise.reject(new Error('forbidden')),
          canReadHotels
            ? listHotelsAdmin({ page: 1, limit: 1 })
            : Promise.reject(new Error('forbidden')),
          canReadEmployees
            ? employeeApi.getEmployees({
                page: 1,
                limit: 1,
                sortBy: 'createdAt',
                sortOrder: 'desc',
              })
            : Promise.reject(new Error('forbidden')),
        ]);

      if (cancelled) return;

      setMetrics({
        overview: !canReadDashboard
          ? { status: 'unauthorized' }
          : overviewRes.status === 'fulfilled'
            ? { status: 'ready', data: overviewRes.value }
            : { status: 'unavailable' },
        inquiries: !canReadInquiries
          ? { status: 'unauthorized' }
          : inquiriesRes.status === 'fulfilled'
            ? {
                status: 'ready',
                data: {
                  total: inquiriesRes.value.pagination.total,
                  recent: inquiriesRes.value.data,
                },
              }
            : { status: 'unavailable' },
        placesTotal: !canReadPlaces
          ? { status: 'unauthorized' }
          : placesRes.status === 'fulfilled'
            ? { status: 'ready', data: placesRes.value.pagination.total }
            : { status: 'unavailable' },
        hotelsTotal: !canReadHotels
          ? { status: 'unauthorized' }
          : hotelsRes.status === 'fulfilled'
            ? { status: 'ready', data: hotelsRes.value.pagination.total }
            : { status: 'unavailable' },
        employeesTotal: !canReadEmployees
          ? { status: 'unauthorized' }
          : employeesRes.status === 'fulfilled'
            ? { status: 'ready', data: employeesRes.value.pagination.total }
            : { status: 'unavailable' },
      });
      setLoading(false);
    }

    void loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [
    canReadDashboard,
    canReadEmployees,
    canReadHotels,
    canReadInquiries,
    canReadPlaces,
    reloadCounter,
  ]);

  const handleRetry = () => {
    setLoading(true);
    setReloadCounter((count) => count + 1);
  };

  const roleDisplay = formatRoleDisplay(user);
  const departmentDisplay = user?.department ? ` · ${user.department}` : ' · Aurevia Travels';

  if (loading) {
    return (
      <div
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
        role="status"
        aria-label="Loading dashboard"
      >
        <div className="space-y-2">
          <div className="h-8 w-64 animate-pulse rounded-md bg-slate-200/80" />
          <div className="h-4 w-48 animate-pulse rounded-md bg-slate-200/70" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card padding="md">
            <SkeletonText lines={5} />
          </Card>
          <Card padding="md">
            <SkeletonText lines={5} />
          </Card>
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  const overviewAvailable = metrics.overview.status === 'ready';
  const allPermittedUnavailable =
    (!canReadDashboard || metrics.overview.status === 'unavailable') &&
    (!canReadInquiries || metrics.inquiries.status === 'unavailable') &&
    (!canReadPlaces || metrics.placesTotal.status === 'unavailable') &&
    (!canReadHotels || metrics.hotelsTotal.status === 'unavailable') &&
    (!canReadEmployees || metrics.employeesTotal.status === 'unavailable');

  if (allPermittedUnavailable) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card elevation="md" padding="lg" className="text-center">
          <Alert variant="error" title="Unable to load dashboard data" className="text-left">
            There was a problem connecting to the Aurevia operations server. Verify network
            connectivity and retry.
          </Alert>
          <div className="mt-6 flex justify-center">
            <Button
              variant="primary"
              size="lg"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={handleRetry}
            >
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const overviewData = overviewAvailable && metrics.overview.status === 'ready'
    ? metrics.overview.data
    : null;
  const destinations = overviewData?.destinations;
  const recentDestinations = overviewData?.recentActivity.destinations ?? [];
  const recentInquiries =
    metrics.inquiries.status === 'ready' ? metrics.inquiries.data.recent : [];

  const hasAnyUnavailableMetric =
    (canReadDestinations && metrics.overview.status === 'unavailable') ||
    (canReadInquiries && metrics.inquiries.status === 'unavailable') ||
    (canReadPlaces && metrics.placesTotal.status === 'unavailable') ||
    (canReadHotels && metrics.hotelsTotal.status === 'unavailable') ||
    (canReadEmployees && metrics.employeesTotal.status === 'unavailable');

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Welcome & Role-Scoped Quick Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-ivory-border pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-text">
            Operations Overview
          </p>
          <h2 className="aurevia-display mt-1 text-slate-900">
            Welcome back, {user?.firstName || 'Team Member'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {roleDisplay}
            {departmentDisplay}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canCreateDestinations && (
            <Link
              to="/destinations/new"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add Destination</span>
            </Link>
          )}
          {canCreatePlaces && (
            <Link
              to="/places/new"
              className={buttonVariants({ variant: 'secondary', size: 'md' })}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add Place</span>
            </Link>
          )}
          {canCreateHotels && (
            <Link
              to="/hotels/new"
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add Hotel</span>
            </Link>
          )}
          {canReadInquiries && (
            <Link
              to="/inquiries"
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Trip Inquiries</span>
            </Link>
          )}
          {canReadEmployees && (
            <Link
              to="/employees"
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Manage Team</span>
            </Link>
          )}
        </div>
      </div>

      {hasAnyUnavailableMetric && (
        <Alert variant="warning" title="Partial dashboard metrics">
          One or more permitted operational feeds could not be loaded right now. Available metrics
          are shown below.
          <div className="mt-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={handleRetry}
            >
              Refresh Metrics
            </Button>
          </div>
        </Alert>
      )}

      {/* Primary KPI Overview Cards (Strictly Role-Permitted & Real Data) */}
      <section aria-labelledby="kpi-section-heading">
        <h3 id="kpi-section-heading" className="aurevia-table-header mb-3">
          Live Workspace Inventory & Pipeline
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {canReadDestinations && (
            <Card elevation="sm" padding="md" className="transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-600">Destinations</p>
                  {metrics.overview.status === 'ready' && destinations ? (
                    <>
                      <p className="aurevia-kpi-value mt-2 text-3xl text-slate-900">
                        {destinations.total}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        {destinations.published} published · {destinations.draft} draft ·{' '}
                        {destinations.archived} archived
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Metric unavailable
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 border-t border-ivory-border pt-3">
                <Link
                  to="/destinations"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-600"
                >
                  Open catalog <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          {canReadInquiries && (
            <Card elevation="sm" padding="md" className="transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-600">Trip Inquiries</p>
                  {metrics.inquiries.status === 'ready' ? (
                    <>
                      <p className="aurevia-kpi-value mt-2 text-3xl text-slate-900">
                        {metrics.inquiries.data.total}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        Active concierge dossier submissions
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Metric unavailable
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-text">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 border-t border-ivory-border pt-3">
                <Link
                  to="/inquiries"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-600"
                >
                  Review inquiries <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          {canReadPlaces && (
            <Card elevation="sm" padding="md" className="transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-600">Places</p>
                  {metrics.placesTotal.status === 'ready' ? (
                    <>
                      <p className="aurevia-kpi-value mt-2 text-3xl text-slate-900">
                        {metrics.placesTotal.data}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        Points of interest & landmarks
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Metric unavailable
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Landmark className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 border-t border-ivory-border pt-3">
                <Link
                  to="/places"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-600"
                >
                  Manage places <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          {canReadHotels && (
            <Card elevation="sm" padding="md" className="transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-600">Hotels</p>
                  {metrics.hotelsTotal.status === 'ready' ? (
                    <>
                      <p className="aurevia-kpi-value mt-2 text-3xl text-slate-900">
                        {metrics.hotelsTotal.data}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        Curated partner accommodations
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Metric unavailable
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 border-t border-ivory-border pt-3">
                <Link
                  to="/hotels"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-600"
                >
                  Manage hotels <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          {canReadEmployees && (
            <Card elevation="sm" padding="md" className="transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-600">Internal Staff</p>
                  {metrics.employeesTotal.status === 'ready' ? (
                    <>
                      <p className="aurevia-kpi-value mt-2 text-3xl text-slate-900">
                        {metrics.employeesTotal.data}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        Authorized portal accounts
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Metric unavailable
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 border-t border-ivory-border pt-3">
                <Link
                  to="/employees"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-600"
                >
                  Directory & roles <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}
        </div>
      </section>

      {/* Destination Status Breakdown Bar (Real Overview Data) */}
      {canReadDestinations && destinations && (
        <section aria-labelledby="dest-breakdown-heading">
          <h3 id="dest-breakdown-heading" className="aurevia-table-header mb-3">
            Destination Publication Breakdown
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card elevation="xs" padding="md" className="border-emerald-200 bg-emerald-50/60">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Published
              </p>
              <p className="aurevia-kpi-value mt-1 text-2xl text-emerald-950">
                {destinations.published}
              </p>
            </Card>
            <Card elevation="xs" padding="md" className="border-amber-200 bg-amber-50/60">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                Drafts
              </p>
              <p className="aurevia-kpi-value mt-1 text-2xl text-amber-950">
                {destinations.draft}
              </p>
            </Card>
            <Card elevation="xs" padding="md" className="border-slate-200 bg-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Archived
              </p>
              <p className="aurevia-kpi-value mt-1 text-2xl text-slate-800">
                {destinations.archived}
              </p>
            </Card>
          </div>
        </section>
      )}

      {/* Activity Panels (Strictly Backed by Real Data) */}
      {(canReadDestinations || canReadInquiries) && (
        <div
          className={`grid grid-cols-1 gap-6 ${
            canReadDestinations && canReadInquiries ? 'lg:grid-cols-2' : ''
          }`}
        >
          {canReadDestinations && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Recent Destination Updates</CardTitle>
                  <CardDescription>Latest modifications across destination catalog</CardDescription>
                </div>
                <Link
                  to="/destinations"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {metrics.overview.status === 'unavailable' ? (
                  <div className="p-5">
                    <Alert variant="warning">
                      Recent destination updates are currently unavailable.
                    </Alert>
                  </div>
                ) : recentDestinations.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      No destinations recorded yet
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Create a destination to begin populating the catalog.
                    </p>
                    {canCreateDestinations && (
                      <div className="mt-4">
                        <Link
                          to="/destinations/new"
                          className={buttonVariants({ variant: 'primary', size: 'sm' })}
                        >
                          Add First Destination
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <ul className="divide-y divide-ivory-border">
                    {recentDestinations.map((dest) => (
                      <li
                        key={dest.id}
                        className="flex flex-col justify-between gap-2 px-5 py-3.5 transition-colors hover:bg-ivory/70 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/destinations/${dest.id}/edit`}
                            className="block truncate text-sm font-semibold text-slate-900 hover:text-primary hover:underline"
                          >
                            {dest.name}
                          </Link>
                          <p className="truncate font-mono text-xs text-slate-600">/{dest.slug}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <Badge variant={DESTINATION_STATUS_VARIANT[dest.status] || 'default'}>
                            {dest.status.charAt(0).toUpperCase() + dest.status.slice(1)}
                          </Badge>
                          <span className="text-xs text-slate-600">
                            {formatDateShort(dest.updatedAt)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {canReadInquiries && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Recent Trip Inquiries</CardTitle>
                  <CardDescription>Newest Build My Trip dossier requests</CardDescription>
                </div>
                <Link
                  to="/inquiries"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open queue
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {metrics.inquiries.status === 'unavailable' ? (
                  <div className="p-5">
                    <Alert variant="warning">
                      Inquiry feed could not be loaded right now.
                    </Alert>
                  </div>
                ) : recentInquiries.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      No trip inquiries submitted yet
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Customer concierge inquiries will appear here as soon as they arrive.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-ivory-border">
                    {recentInquiries.map((inq) => {
                      const badgeCfg = INQUIRY_STATUS_BADGE[inq.status] || {
                        label: inq.status,
                        variant: 'neutral' as BadgeVariant,
                      };
                      return (
                        <li
                          key={inq.id}
                          className="flex flex-col justify-between gap-2 px-5 py-3.5 transition-colors hover:bg-ivory/70 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <Link
                              to="/inquiries"
                              className="block truncate text-sm font-semibold text-slate-900 hover:text-primary hover:underline"
                            >
                              {inq.name}
                            </Link>
                            <p className="truncate text-xs text-slate-600">
                              {inq.destinationName || 'Custom Itinerary'} · {inq.travelersCount}{' '}
                              {inq.travelersCount === 1 ? 'Traveler' : 'Travelers'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <Badge variant={badgeCfg.variant}>{badgeCfg.label}</Badge>
                            <span className="text-xs text-slate-600">
                              {formatDateShort(inq.createdAt)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Role-Specific Workspace Guidance for Finance / Operational Roles Without Catalog or Lead Read Access */}
      {!canReadDestinations && !canReadInquiries && !canReadPlaces && !canReadHotels && (
        <Card padding="lg" className="border-dashed">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Role-Scoped Operations Workspace
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                You are signed in as <span className="font-medium text-slate-900">{roleDisplay}</span>.
                Live commercial modules such as Bookings, Payments, and Reporting will appear here
                once their backend operational endpoints are activated.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
