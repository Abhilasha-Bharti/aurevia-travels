import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import {
  fetchDestinations,
  fetchCountries,
  fetchRegions,
  archiveDestination,
  clearError,
} from '@/features/destinations/store/destinationSlice';
import { Badge } from '../../../components/ui/Badge';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import { Permission, type IDestination, type DestinationStatusValue } from '@aurevia/shared-types';
import { resolveMediaUrl } from '@/lib/media-utils';

const STATUS_LABELS: Record<DestinationStatusValue, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

const STATUS_BADGE_VARIANT: Record<DestinationStatusValue, 'draft' | 'published' | 'archived'> = {
  draft: 'draft',
  published: 'published',
  archived: 'archived',
};

function getDestinationThumbnail(d: IDestination): string | undefined {
  const primaryMedia = d.media?.find((m) => m.isPrimary);
  if (primaryMedia?.url) return resolveMediaUrl(primaryMedia.url);
  if (d.media?.[0]?.url) return resolveMediaUrl(d.media[0].url);
  if (d.coverImage) return resolveMediaUrl(d.coverImage);
  if (d.images?.[0]) return resolveMediaUrl(d.images[0]);
  return undefined;
}

function getDestinationThumbnailAlt(d: IDestination): string {
  const primaryMedia = d.media?.find((m) => m.isPrimary);
  if (primaryMedia?.alt) return primaryMedia.alt;
  return `${d.name} cover photo`;
}

/**
 * Admin Destination List Page
 *
 * Professional inventory management with:
 * - Country & Region cascade filters
 * - Name / description search
 * - Status & Featured tracking
 * - Cover thumbnail display with luxury fallback
 * - Permission-aware actions (create, edit, archive)
 * - Skeleton loading & error recovery
 * - Mobile-responsive layout
 */
export function DestinationListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const user = useSelector((state: RootState) => state.auth.user);
  const { destinations, countries, regions, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.destinations,
  );

  const canCreate = user?.role === 'super_admin' || user?.permissions?.includes(Permission.DESTINATIONS_CREATE);
  const canUpdate = user?.role === 'super_admin' || user?.permissions?.includes(Permission.DESTINATIONS_UPDATE);
  const canArchive = user?.role === 'super_admin' || user?.permissions?.includes(Permission.DESTINATIONS_ARCHIVE);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DestinationStatusValue | ''>('');
  const [countryFilter, setCountryFilter] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [archiveTarget, setArchiveTarget] = useState<IDestination | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load countries & all regions on mount for name mapping & filter options
  useEffect(() => {
    dispatch(fetchCountries());
    dispatch(fetchRegions(undefined));
  }, [dispatch]);

  // Lookup maps for fast entity resolution
  const regionMap = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const countryMap = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);

  // Filtered regions for the region dropdown
  const filteredRegions = useMemo(() => {
    if (!countryFilter) return regions;
    return regions.filter((r) => r.country === countryFilter);
  }, [regions, countryFilter]);

  // Load destinations when filters or page change
  const loadDestinations = () => {
    dispatch(
      fetchDestinations({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        countryId: countryFilter || undefined,
        regionId: regionFilter || undefined,
      }),
    );
  };

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      loadDestinations();
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [dispatch, page, search, statusFilter, countryFilter, regionFilter]);

  function handleSearch(e: React.ChangeEvent<HTMLInputElement>) {
    setSearch(e.target.value);
    setPage(1);
  }

  function handleCountryFilter(e: React.ChangeEvent<HTMLSelectElement>) {
    const newCountry = e.target.value;
    setCountryFilter(newCountry);
    // If current region doesn't belong to the newly selected country, clear it
    if (newCountry && regionFilter) {
      const currentRegion = regionMap.get(regionFilter);
      if (currentRegion && currentRegion.country !== newCountry) {
        setRegionFilter('');
      }
    }
    setPage(1);
  }

  function handleRegionFilter(e: React.ChangeEvent<HTMLSelectElement>) {
    setRegionFilter(e.target.value);
    setPage(1);
  }

  function handleStatusFilter(e: React.ChangeEvent<HTMLSelectElement>) {
    setStatusFilter(e.target.value as DestinationStatusValue | '');
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setStatusFilter('');
    setCountryFilter('');
    setRegionFilter('');
    setPage(1);
  }

  async function handleArchiveConfirm() {
    if (!archiveTarget) return;
    setIsArchiving(true);
    await dispatch(archiveDestination(archiveTarget.id));
    setIsArchiving(false);
    setArchiveTarget(null);
  }

  const hasActiveFilters = Boolean(search || statusFilter || countryFilter || regionFilter);

  return (
    <>
      {/* Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Destinations</h1>
                {pagination && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {pagination.total} total
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Manage travel destinations, regional hierarchies, and luxury discovery catalogs.
              </p>
            </div>
            {canCreate && (
              <Link
                to="/destinations/new"
                id="create-destination-btn"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B2345] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123363] focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2"
              >
                <svg className="h-4 w-4 text-[#D4AF37]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                </svg>
                New Destination
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Error banner with retry */}
        {error && (
          <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium text-rose-800">{error}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={loadDestinations}
                className="rounded bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-200"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => dispatch(clearError())}
                className="text-rose-500 hover:text-rose-700"
                aria-label="Dismiss error"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {/* Search Input */}
            <div className="relative lg:col-span-2">
              <svg
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                id="destination-search-input"
                type="text"
                placeholder="Search by name, tag, or keyword…"
                value={search}
                onChange={handleSearch}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
              />
            </div>

            {/* Country Filter */}
            <div>
              <select
                id="destination-country-filter"
                value={countryFilter}
                onChange={handleCountryFilter}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
              >
                <option value="">All Countries</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Region Filter */}
            <div>
              <select
                id="destination-region-filter"
                value={regionFilter}
                onChange={handleRegionFilter}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
              >
                <option value="">All Regions</option>
                {filteredRegions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <select
                id="destination-status-filter"
                value={statusFilter}
                onChange={handleStatusFilter}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs text-slate-500">
                Filters active
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#0B2345] hover:underline"
              >
                Reset all filters
              </button>
            </div>
          )}
        </div>

        {/* Table / Loading / Empty */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {isLoading ? (
            <div className="divide-y divide-slate-100">
              <div className="flex items-center gap-4 bg-slate-50/50 px-6 py-3">
                <span className="text-xs font-medium text-slate-400">Loading catalog…</span>
              </div>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between px-6 py-4 animate-pulse">
                  <div className="flex items-center gap-4">
                    <div className="h-11 w-11 rounded-lg bg-slate-200" />
                    <div className="space-y-2">
                      <div className="h-4 w-40 rounded bg-slate-200" />
                      <div className="h-3 w-64 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="h-4 w-24 rounded bg-slate-100" />
                    <div className="h-6 w-16 rounded-full bg-slate-200" />
                    <div className="h-4 w-12 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : destinations.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center gap-3 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-slate-800">No destinations found</p>
                <p className="mt-0.5 text-sm text-slate-500">
                  {hasActiveFilters
                    ? 'Try adjusting your search keywords or filter criteria.'
                    : 'Get started by creating your first luxury travel destination.'}
                </p>
              </div>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  Clear filters
                </button>
              ) : canCreate ? (
                <Link
                  to="/destinations/new"
                  className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#0B2345] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#123363]"
                >
                  <svg className="h-4 w-4 text-[#D4AF37]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                  Create first destination
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">Destination</th>
                    <th scope="col" className="px-6 py-3.5">Region & Country</th>
                    <th scope="col" className="px-6 py-3.5">Slug</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5">Featured</th>
                    <th scope="col" className="px-6 py-3.5">Order</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {destinations.map((d) => {
                    const thumbnail = getDestinationThumbnail(d);
                    const thumbnailAlt = getDestinationThumbnailAlt(d);
                    const regionObj = regionMap.get(d.region);
                    const countryObj = regionObj ? countryMap.get(regionObj.country) : null;

                    return (
                      <tr key={d.id} className="transition-colors hover:bg-slate-50/80">
                        {/* Destination Identity & Thumbnail */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3.5">
                            {thumbnail ? (
                              <img
                                src={thumbnail}
                                alt={thumbnailAlt}
                                className="h-11 w-11 flex-shrink-0 rounded-lg border border-slate-200 object-cover shadow-xs"
                                onError={(e) => {
                                  // Fallback to placeholder if image fails to load
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B2345] to-[#1a3a69] text-xs font-semibold text-[#D4AF37] shadow-xs">
                                {d.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 line-clamp-1">{d.name}</div>
                              {d.shortDescription && (
                                <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                                  {d.shortDescription}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Region & Country */}
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-slate-900">
                            {regionObj?.name || '—'}
                          </div>
                          {countryObj && (
                            <div className="text-xs text-slate-500">
                              {countryObj.name}
                            </div>
                          )}
                        </td>

                        {/* Slug */}
                        <td className="px-6 py-4 font-mono text-xs text-slate-500">
                          {d.slug}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <Badge variant={STATUS_BADGE_VARIANT[d.status]}>
                            {STATUS_LABELS[d.status]}
                          </Badge>
                        </td>

                        {/* Featured */}
                        <td className="px-6 py-4">
                          {d.isFeatured ? (
                            <Badge variant="featured">Featured</Badge>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>

                        {/* Sort Order */}
                        <td className="px-6 py-4 text-xs font-medium text-slate-500">
                          {d.sortOrder}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-3">
                            {canUpdate && (
                              <button
                                id={`edit-destination-${d.id}`}
                                onClick={() => navigate(`/destinations/${d.id}/edit`)}
                                className="font-medium text-[#0B2345] hover:text-[#123363] hover:underline"
                                title="Edit destination"
                              >
                                Edit
                              </button>
                            )}
                            {canArchive && d.status !== 'archived' && (
                              <button
                                id={`archive-destination-${d.id}`}
                                onClick={() => setArchiveTarget(d)}
                                className="font-medium text-rose-600 hover:text-rose-800 hover:underline"
                                title="Archive destination"
                              >
                                Archive
                              </button>
                            )}
                            {!canUpdate && !canArchive && (
                              <span className="text-xs text-slate-400">View only</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-slate-600">
              Showing page <span className="font-semibold text-slate-900">{pagination.page}</span> of{' '}
              <span className="font-semibold text-slate-900">{pagination.totalPages}</span>{' '}
              ({pagination.total} destinations total)
            </p>
            <div className="flex gap-2">
              <button
                id="destinations-prev-page"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPrev}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              <button
                id="destinations-next-page"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNext}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Archive modal */}
      {archiveTarget && (
        <DeleteConfirmModal
          destination={archiveTarget}
          isOpen={true}
          isLoading={isArchiving}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setArchiveTarget(null)}
        />
      )}
    </>
  );
}
