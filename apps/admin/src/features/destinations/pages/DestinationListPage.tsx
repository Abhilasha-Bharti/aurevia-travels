import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Archive, Eye, MapPin, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import {
  Permission,
  type DestinationStatusValue,
  type IDestination,
} from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import {
  archiveDestination,
  clearError,
  fetchCountries,
  fetchDestinations,
  fetchRegions,
} from '@/features/destinations/store/destinationSlice';
import { hasPermission } from '@/lib/permissions';
import { resolveMediaUrl } from '@/lib/media-utils';
import { Button, Card, Input, Select, Skeleton } from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';
import {
  EmptyState,
  EntityDetailModal,
  ErrorState,
  FeaturedBadge,
  MediaThumbnail,
  ModulePageHeader,
  PaginationControls,
  StatusBadge,
} from '@/components/shared';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';

type SortOptionValue = 'sortOrder:asc' | 'name:asc' | 'createdAt:desc' | 'createdAt:asc';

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
 * Inventory management with Country & Region cascade filters, search,
 * status & featured filtering, sorting, responsive table/cards, read-only detail view,
 * permission-gated actions, and archive confirmation.
 */
export function DestinationListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const user = useSelector((state: RootState) => state.auth.user);
  const { destinations, countries, regions, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.destinations,
  );

  const canCreate = hasPermission(user, Permission.DESTINATIONS_CREATE);
  const canUpdate = hasPermission(user, Permission.DESTINATIONS_UPDATE);
  const canArchive = hasPermission(user, Permission.DESTINATIONS_ARCHIVE);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DestinationStatusValue | ''>('');
  const [countryFilter, setCountryFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [featuredFilter, setFeaturedFilter] = useState<'' | 'true' | 'false'>('');
  const [sortOption, setSortOption] = useState<SortOptionValue>('createdAt:desc');
  const [page, setPage] = useState(1);

  const [viewTarget, setViewTarget] = useState<IDestination | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<IDestination | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevSearchRef = useRef(search);

  useEffect(() => {
    dispatch(fetchCountries());
    dispatch(fetchRegions(undefined));
  }, [dispatch]);

  const regionMap = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const countryMap = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);

  const filteredRegions = useMemo(() => {
    if (!countryFilter) return regions;
    return regions.filter((r) => r.country === countryFilter);
  }, [regions, countryFilter]);

  const [sortBy, sortOrder] = sortOption.split(':') as [
    'sortOrder' | 'name' | 'createdAt',
    'asc' | 'desc',
  ];

  const loadDestinations = useCallback(() => {
    dispatch(
      fetchDestinations({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        countryId: countryFilter || undefined,
        regionId: regionFilter || undefined,
        isFeatured: featuredFilter ? featuredFilter === 'true' : undefined,
        sortBy,
        sortOrder,
      }),
    );
  }, [
    dispatch,
    page,
    search,
    statusFilter,
    countryFilter,
    regionFilter,
    featuredFilter,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    if (searchChanged) {
      searchTimeout.current = setTimeout(() => {
        loadDestinations();
      }, 250);
    } else {
      loadDestinations();
    }

    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [loadDestinations, search]);

  function handleCountryFilter(e: React.ChangeEvent<HTMLSelectElement>) {
    const newCountry = e.target.value;
    setCountryFilter(newCountry);
    if (newCountry && regionFilter) {
      const currentRegion = regionMap.get(regionFilter);
      if (currentRegion && currentRegion.country !== newCountry) {
        setRegionFilter('');
      }
    }
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setStatusFilter('');
    setCountryFilter('');
    setRegionFilter('');
    setFeaturedFilter('');
    setSortOption('createdAt:desc');
    setPage(1);
  }

  async function handleArchiveConfirm() {
    if (!archiveTarget || isArchiving) return;
    setIsArchiving(true);
    await dispatch(archiveDestination(archiveTarget.id));
    setIsArchiving(false);
    setArchiveTarget(null);
  }

  const hasActiveFilters = Boolean(
    search || statusFilter || countryFilter || regionFilter || featuredFilter,
  );

  const viewRegion = viewTarget?.region ? regionMap.get(viewTarget.region) : null;
  const viewCountry = viewRegion
    ? countryMap.get(viewRegion.country)
    : viewTarget?.country
      ? countryMap.get(viewTarget.country)
      : null;

  return (
    <div className="min-h-full pb-12">
      <ModulePageHeader
        eyebrow="Travel Inventory"
        title="Destinations"
        description="Curate regional travel destinations, editorial metadata, cover galleries, and publication lifecycle."
        countLabel={pagination ? `${pagination.total} total` : undefined}
        actions={
          canCreate ? (
            <Link
              to="/destinations/new"
              id="create-destination-btn"
              className={buttonVariants({ variant: 'primary', size: 'lg' })}
            >
              <Plus className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>Add Destination</span>
            </Link>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <ErrorState
            title="Could not load destinations"
            message={error}
            onRetry={loadDestinations}
            onDismiss={() => dispatch(clearError())}
          />
        )}

        {/* Search & Filter Controls */}
        <Card padding="sm" elevation="sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="sm:col-span-2">
              <Input
                id="destination-search-input"
                type="search"
                aria-label="Search destinations"
                placeholder="Search by name, tag, or keyword…"
                leftAddon={<Search className="h-4 w-4" />}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <Select
              id="destination-country-filter"
              aria-label="Filter by country"
              value={countryFilter}
              onChange={handleCountryFilter}
              options={[
                { value: '', label: 'All Countries' },
                ...countries.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
              ]}
            />

            <Select
              id="destination-region-filter"
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => {
                setRegionFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Regions' },
                ...filteredRegions.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />

            <Select
              id="destination-status-filter"
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as DestinationStatusValue | '');
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
                { value: 'archived', label: 'Archived' },
              ]}
            />

            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1 lg:grid-cols-1">
              <Select
                id="destination-featured-filter"
                aria-label="Filter by featured status"
                value={featuredFilter}
                onChange={(e) => {
                  setFeaturedFilter(e.target.value as '' | 'true' | 'false');
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'All Visibility' },
                  { value: 'true', label: 'Featured Only' },
                  { value: 'false', label: 'Standard Only' },
                ]}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ivory-border pt-3">
            <div className="flex items-center gap-2">
              <label htmlFor="destination-sort-filter" className="text-xs font-medium text-slate-600">
                Sort by
              </label>
              <select
                id="destination-sort-filter"
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value as SortOptionValue);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="sortOrder:asc">Curated Order (Asc)</option>
                <option value="name:asc">Name (A–Z)</option>
                <option value="createdAt:asc">Oldest First</option>
              </select>
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={handleResetFilters}
              >
                Reset filters
              </Button>
            )}
          </div>
        </Card>

        {/* Loading State */}
        {isLoading ? (
          <Card elevation="sm" padding="none" className="overflow-hidden">
            <div role="status" aria-label="Loading destinations" className="divide-y divide-ivory-border">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3.5">
                    <Skeleton className="h-12 w-12 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                  <div className="hidden items-center gap-4 sm:flex">
                    <Skeleton className="h-5 w-20 rounded-full" />
                    <Skeleton className="h-8 w-16 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : destinations.length === 0 ? (
          <EmptyState
            icon={<MapPin className="h-6 w-6" />}
            title="No destinations found"
            description={
              hasActiveFilters
                ? 'No destinations match the active search or filter selections. Try broadening your criteria.'
                : 'Get started by creating your first curated luxury destination.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="md" onClick={handleResetFilters}>
                  Clear filters
                </Button>
              ) : canCreate ? (
                <Link
                  to="/destinations/new"
                  className={buttonVariants({ variant: 'primary', size: 'md' })}
                >
                  <Plus className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Create first destination</span>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Desktop & Tablet Landscape Table */}
            <Card elevation="sm" className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ivory-border bg-ivory/70">
                      <th scope="col" className="aurevia-table-header px-5 py-3.5">
                        Destination
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Region & Country
                      </th>
                      <th scope="col" className="aurevia-table-header hidden px-4 py-3.5 xl:table-cell">
                        Slug
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Visibility
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5 text-center">
                        Order
                      </th>
                      <th scope="col" className="aurevia-table-header px-5 py-3.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-border text-slate-700">
                    {destinations.map((d) => {
                      const thumbnail = getDestinationThumbnail(d);
                      const thumbnailAlt = getDestinationThumbnailAlt(d);
                      const regionObj = d.region ? regionMap.get(d.region) : undefined;
                      const countryObj = regionObj
                        ? countryMap.get(regionObj.country)
                        : d.country
                          ? countryMap.get(d.country)
                          : null;

                      return (
                        <tr
                          key={d.id}
                          className="transition-colors hover:bg-ivory/60"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3.5">
                              <MediaThumbnail
                                src={thumbnail}
                                alt={thumbnailAlt}
                                fallbackText={d.name}
                              />
                              <div className="min-w-0 max-w-xs">
                                <p className="truncate font-semibold text-slate-900">{d.name}</p>
                                {d.shortDescription && (
                                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                                    {d.shortDescription}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-medium text-slate-900">{regionObj?.name || '—'}</p>
                            {countryObj && (
                              <p className="text-xs text-slate-500">{countryObj.name}</p>
                            )}
                          </td>

                          <td className="hidden px-4 py-4 font-mono text-xs text-slate-500 xl:table-cell">
                            {d.slug}
                          </td>

                          <td className="px-4 py-4">
                            <StatusBadge status={d.status} />
                          </td>

                          <td className="px-4 py-4">
                            {d.isFeatured ? (
                              <FeaturedBadge />
                            ) : (
                              <span className="text-xs text-slate-500">Standard</span>
                            )}
                          </td>

                          <td className="aurevia-kpi-value px-4 py-4 text-center text-xs text-slate-700">
                            {d.sortOrder}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => setViewTarget(d)}
                                aria-label={`View ${d.name}`}
                              >
                                View
                              </Button>
                              {canUpdate && (
                                <Button
                                  id={`edit-destination-${d.id}`}
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                  onClick={() => navigate(`/destinations/${d.id}/edit`)}
                                >
                                  Edit
                                </Button>
                              )}
                              {canArchive && d.status !== 'archived' && (
                                <Button
                                  id={`archive-destination-${d.id}`}
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                                  onClick={() => setArchiveTarget(d)}
                                >
                                  Archive
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Mobile Card Layout */}
            <div className="space-y-3 md:hidden">
              {destinations.map((d) => {
                const thumbnail = getDestinationThumbnail(d);
                const thumbnailAlt = getDestinationThumbnailAlt(d);
                const regionObj = d.region ? regionMap.get(d.region) : undefined;
                const countryObj = regionObj
                  ? countryMap.get(regionObj.country)
                  : d.country
                    ? countryMap.get(d.country)
                    : null;

                return (
                  <Card key={d.id} padding="sm" elevation="sm" className="space-y-3">
                    <div className="flex items-start gap-3">
                      <MediaThumbnail
                        src={thumbnail}
                        alt={thumbnailAlt}
                        fallbackText={d.name}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-semibold text-slate-900 break-words">{d.name}</h3>
                          <StatusBadge status={d.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {regionObj?.name || 'Unassigned region'}
                          {countryObj ? ` · ${countryObj.name}` : ''}
                        </p>
                        {d.shortDescription && (
                          <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                            {d.shortDescription}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        {d.isFeatured && <FeaturedBadge />}
                        <span className="font-mono">/{d.slug}</span>
                        <span>· Order #{d.sortOrder}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setViewTarget(d)}
                        >
                          View
                        </Button>
                        {canUpdate && (
                          <Button
                            id={`mobile-edit-destination-${d.id}`}
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/destinations/${d.id}/edit`)}
                          >
                            Edit
                          </Button>
                        )}
                        {canArchive && d.status !== 'archived' && (
                          <Button
                            id={`mobile-archive-destination-${d.id}`}
                            variant="ghost"
                            size="sm"
                            className="text-rose-700 hover:bg-rose-50"
                            onClick={() => setArchiveTarget(d)}
                          >
                            Archive
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}

        <PaginationControls
          pagination={pagination}
          itemLabel="destinations"
          onPageChange={setPage}
          prevId="destinations-prev-page"
          nextId="destinations-next-page"
        />
      </div>

      {/* Read-only Detail Modal */}
      <EntityDetailModal
        isOpen={Boolean(viewTarget)}
        title={viewTarget?.name ?? 'Destination'}
        subtitle={viewTarget ? `/${viewTarget.slug}` : undefined}
        badge={
          viewTarget ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={viewTarget.status} />
              {viewTarget.isFeatured && <FeaturedBadge />}
            </div>
          ) : undefined
        }
        onClose={() => setViewTarget(null)}
        footerActions={
          viewTarget && canUpdate ? (
            <Button
              variant="primary"
              size="md"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => {
                const targetId = viewTarget.id;
                setViewTarget(null);
                navigate(`/destinations/${targetId}/edit`);
              }}
            >
              Edit Destination
            </Button>
          ) : undefined
        }
      >
        {viewTarget && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-ivory-border bg-ivory/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Region & Country
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewRegion?.name || '—'}
                  {viewCountry ? ` · ${viewCountry.name}` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Display Order & Media
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  Order #{viewTarget.sortOrder} · {viewTarget.media?.length ?? 0} asset
                  {(viewTarget.media?.length ?? 0) === 1 ? '' : 's'}
                </p>
              </div>
              {viewTarget.altitude !== undefined && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Altitude
                  </p>
                  <p className="mt-1 font-medium text-slate-900">{viewTarget.altitude} m</p>
                </div>
              )}
              {viewTarget.bestTimeToVisit && viewTarget.bestTimeToVisit.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Best Time to Visit
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {viewTarget.bestTimeToVisit.join(', ')}
                  </p>
                </div>
              )}
            </div>

            {viewTarget.shortDescription && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Summary
                </p>
                <p className="mt-1 leading-relaxed text-slate-700">{viewTarget.shortDescription}</p>
              </div>
            )}

            {viewTarget.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Editorial Description
                </p>
                <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700">
                  {viewTarget.description}
                </p>
              </div>
            )}

            {viewTarget.tags && viewTarget.tags.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Tags
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {viewTarget.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-ivory-border bg-ivory px-2.5 py-0.5 text-xs font-medium text-slate-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </EntityDetailModal>

      {archiveTarget && (
        <DeleteConfirmModal
          destination={archiveTarget}
          isOpen={true}
          isLoading={isArchiving}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setArchiveTarget(null)}
        />
      )}
    </div>
  );
}
