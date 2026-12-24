import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Archive,
  BedDouble,
  Building2,
  Eye,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import {
  Permission,
  type DestinationStatusValue,
  type IHotel,
} from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import {
  archiveHotel,
  clearError,
  fetchHotels,
} from '@/features/hotels/store/hotelSlice';
import { fetchDestinations } from '@/features/destinations/store/destinationSlice';
import { hasPermission } from '@/lib/permissions';
import { Badge, Button, Card, Input, Select, Skeleton } from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';
import {
  EmptyState,
  EntityDetailModal,
  ErrorState,
  MediaThumbnail,
  ModulePageHeader,
  PaginationControls,
  StatusBadge,
} from '@/components/shared';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';

type HotelSortOption = 'name:asc' | 'category:desc' | 'createdAt:desc' | 'createdAt:asc';

function getHotelThumbnail(hotel: IHotel): string | undefined {
  const primary = hotel.media?.find((m) => m.isPrimary);
  return primary?.url ?? hotel.media?.[0]?.url;
}

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Admin Hotel List Page
 *
 * Manages luxury accommodations with real destination associations,
 * star-category & status filtering, sorting, responsive desktop table & mobile cards,
 * permission-gated actions (view, edit, rooms, archive), and loading/error states.
 */
export function HotelListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const user = useSelector((state: RootState) => state.auth.user);
  const { hotels, pagination, isLoading, error } = useSelector(
    (state: RootState) => state.hotels,
  );
  const { destinations } = useSelector((state: RootState) => state.destinations);

  const canCreate = hasPermission(user, Permission.ACCOMMODATIONS_CREATE);
  const canUpdate = hasPermission(user, Permission.ACCOMMODATIONS_UPDATE);
  const canDelete = hasPermission(user, Permission.ACCOMMODATIONS_DELETE);
  const canReadRooms = hasPermission(user, Permission.ROOMS_READ);

  const [search, setSearch] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<DestinationStatusValue | ''>('');
  const [sortOption, setSortOption] = useState<HotelSortOption>('name:asc');
  const [page, setPage] = useState(1);

  const [viewTarget, setViewTarget] = useState<IHotel | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<IHotel | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevSearchRef = useRef(search);

  useEffect(() => {
    if (hasPermission(user, Permission.DESTINATIONS_READ)) {
      dispatch(fetchDestinations({ limit: 100 }));
    }
  }, [dispatch, user]);

  const destinationMap = useMemo(
    () => new Map(destinations.map((d) => [d.id, d])),
    [destinations],
  );

  const [sortBy, sortOrder] = sortOption.split(':') as [
    'name' | 'category' | 'createdAt',
    'asc' | 'desc',
  ];

  const loadHotels = useCallback(() => {
    dispatch(
      fetchHotels({
        page,
        limit: 20,
        search: search.trim() || undefined,
        destinationId: destinationFilter || undefined,
        category: categoryFilter ? Number(categoryFilter) : undefined,
        status: statusFilter || undefined,
        sortBy,
        sortOrder,
      }),
    );
  }, [
    dispatch,
    page,
    search,
    destinationFilter,
    categoryFilter,
    statusFilter,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    if (searchChanged) {
      searchTimeout.current = setTimeout(() => {
        loadHotels();
      }, 250);
    } else {
      loadHotels();
    }

    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [loadHotels, search]);

  function handleResetFilters() {
    setSearch('');
    setDestinationFilter('');
    setCategoryFilter('');
    setStatusFilter('');
    setSortOption('name:asc');
    setPage(1);
  }

  async function handleArchiveConfirm() {
    if (!archiveTarget || isArchiving) return;
    setIsArchiving(true);
    await dispatch(archiveHotel(archiveTarget.id));
    setIsArchiving(false);
    setArchiveTarget(null);
  }

  const hasActiveFilters = Boolean(
    search || destinationFilter || categoryFilter || statusFilter,
  );

  return (
    <div className="min-h-full pb-12">
      <ModulePageHeader
        eyebrow="Travel Inventory"
        title="Hotels"
        description="Manage curated properties, destination links, star categories, galleries, and room catalogs."
        countLabel={pagination ? `${pagination.total} total` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {canReadRooms && (
              <Link
                to="/rooms"
                className={buttonVariants({ variant: 'outline', size: 'lg' })}
              >
                <BedDouble className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>Rooms Directory</span>
              </Link>
            )}
            {canCreate && (
              <Link
                to="/hotels/new"
                id="create-hotel-btn"
                className={buttonVariants({ variant: 'primary', size: 'lg' })}
              >
                <Plus className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Add Hotel</span>
              </Link>
            )}
          </div>
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <ErrorState
            title="Could not load hotels"
            message={error}
            onRetry={loadHotels}
            onDismiss={() => dispatch(clearError())}
          />
        )}

        {/* Search & Filters */}
        <Card padding="sm" elevation="sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2">
              <Input
                id="hotel-search-input"
                type="search"
                aria-label="Search hotels"
                placeholder="Search hotels by name…"
                leftAddon={<Search className="h-4 w-4" />}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <Select
              id="hotel-destination-filter"
              aria-label="Filter by destination"
              value={destinationFilter}
              onChange={(e) => {
                setDestinationFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Destinations' },
                ...destinations.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />

            <Select
              id="hotel-category-filter"
              aria-label="Filter by star category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Categories' },
                { value: '5', label: '5 Star' },
                { value: '4', label: '4 Star' },
                { value: '3', label: '3 Star' },
                { value: '2', label: '2 Star' },
                { value: '1', label: '1 Star' },
              ]}
            />

            <Select
              id="hotel-status-filter"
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
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ivory-border pt-3">
            <div className="flex items-center gap-2">
              <label htmlFor="hotel-sort-filter" className="text-xs font-medium text-slate-600">
                Sort by
              </label>
              <select
                id="hotel-sort-filter"
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value as HotelSortOption);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="name:asc">Name (A–Z)</option>
                <option value="category:desc">Category (Highest First)</option>
                <option value="createdAt:desc">Newest First</option>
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

        {isLoading ? (
          <Card elevation="sm" padding="none" className="overflow-hidden">
            <div role="status" aria-label="Loading hotels" className="divide-y divide-ivory-border">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3.5">
                    <Skeleton className="h-12 w-12 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-44" />
                      <Skeleton className="h-3 w-52" />
                    </div>
                  </div>
                  <div className="hidden items-center gap-4 sm:flex">
                    <Skeleton className="h-5 w-20 rounded-full" />
                    <Skeleton className="h-8 w-20 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : hotels.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No hotels found"
            description={
              hasActiveFilters
                ? 'No hotels match your current search or filter settings.'
                : 'Get started by adding your first partner hotel to a destination.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="md" onClick={handleResetFilters}>
                  Clear filters
                </Button>
              ) : canCreate ? (
                <Link
                  to="/hotels/new"
                  className={buttonVariants({ variant: 'primary', size: 'md' })}
                >
                  <Plus className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Create first hotel</span>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <Card elevation="sm" className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ivory-border bg-ivory/70">
                      <th scope="col" className="aurevia-table-header px-5 py-3.5">
                        Hotel
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Destination &amp; Address
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Category
                      </th>
                      <th scope="col" className="aurevia-table-header px-4 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="aurevia-table-header hidden px-4 py-3.5 xl:table-cell">
                        Created
                      </th>
                      <th scope="col" className="aurevia-table-header px-5 py-3.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-border text-slate-700">
                    {hotels.map((hotel) => {
                      const destination = destinationMap.get(hotel.destinationId);
                      const thumbnail = getHotelThumbnail(hotel);

                      return (
                        <tr key={hotel.id} className="transition-colors hover:bg-ivory/60">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3.5">
                              <MediaThumbnail
                                src={thumbnail}
                                alt={`${hotel.name} cover image`}
                                fallbackText={hotel.name}
                              />
                              <div className="min-w-0 max-w-xs">
                                <p className="truncate font-semibold text-slate-900">{hotel.name}</p>
                                <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                                  /{hotel.slug}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-medium text-slate-900">
                              {destination?.name ?? 'Destination linked'}
                            </p>
                            {hotel.address && (
                              <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-500">
                                {hotel.address}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-4">
                            {hotel.category ? (
                              <Badge
                                variant="brand"
                                icon={<Star className="h-3 w-3 text-accent-text" aria-hidden="true" />}
                              >
                                {hotel.category} Star
                              </Badge>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <StatusBadge status={hotel.status} />
                          </td>

                          <td className="hidden px-4 py-4 text-xs text-slate-600 xl:table-cell">
                            {formatDateShort(hotel.createdAt)}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => setViewTarget(hotel)}
                                aria-label={`View ${hotel.name}`}
                              >
                                View
                              </Button>
                              {canReadRooms && (
                                <Link
                                  to={`/hotels/${hotel.id}/rooms`}
                                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                                >
                                  <BedDouble className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>Rooms</span>
                                </Link>
                              )}
                              {canUpdate && (
                                <Button
                                  id={`edit-hotel-${hotel.id}`}
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                  onClick={() => navigate(`/hotels/${hotel.id}/edit`)}
                                >
                                  Edit
                                </Button>
                              )}
                              {canDelete && hotel.status !== 'archived' && (
                                <Button
                                  id={`archive-hotel-${hotel.id}`}
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                                  onClick={() => setArchiveTarget(hotel)}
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

            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {hotels.map((hotel) => {
                const destination = destinationMap.get(hotel.destinationId);
                const thumbnail = getHotelThumbnail(hotel);

                return (
                  <Card key={hotel.id} padding="sm" elevation="sm" className="space-y-3">
                    <div className="flex items-start gap-3">
                      <MediaThumbnail
                        src={thumbnail}
                        alt={`${hotel.name} cover image`}
                        fallbackText={hotel.name}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-semibold text-slate-900 break-words">{hotel.name}</h3>
                          <StatusBadge status={hotel.status} />
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                          <MapPin className="h-3 w-3 shrink-0 text-accent-text" aria-hidden="true" />
                          <span className="truncate">
                            {destination?.name ?? 'Destination linked'}
                          </span>
                        </p>
                        {hotel.address && (
                          <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                            {hotel.address}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        {hotel.category && (
                          <Badge
                            variant="brand"
                            icon={<Star className="h-3 w-3 text-accent-text" aria-hidden="true" />}
                          >
                            {hotel.category} Star
                          </Badge>
                        )}
                        <span className="font-mono">/{hotel.slug}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setViewTarget(hotel)}>
                          View
                        </Button>
                        {canReadRooms && (
                          <Link
                            to={`/hotels/${hotel.id}/rooms`}
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            Rooms
                          </Link>
                        )}
                        {canUpdate && (
                          <Button
                            id={`mobile-edit-hotel-${hotel.id}`}
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/hotels/${hotel.id}/edit`)}
                          >
                            Edit
                          </Button>
                        )}
                        {canDelete && hotel.status !== 'archived' && (
                          <Button
                            id={`mobile-archive-hotel-${hotel.id}`}
                            variant="ghost"
                            size="sm"
                            className="text-rose-700 hover:bg-rose-50"
                            onClick={() => setArchiveTarget(hotel)}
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
          itemLabel="hotels"
          onPageChange={setPage}
          prevId="hotels-prev-page"
          nextId="hotels-next-page"
        />
      </div>

      {/* Read-only Detail Modal */}
      <EntityDetailModal
        isOpen={Boolean(viewTarget)}
        title={viewTarget?.name ?? 'Hotel'}
        subtitle={viewTarget ? `/${viewTarget.slug}` : undefined}
        badge={
          viewTarget ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={viewTarget.status} />
              {viewTarget.category && (
                <Badge
                  variant="brand"
                  icon={<Star className="h-3 w-3 text-accent-text" aria-hidden="true" />}
                >
                  {viewTarget.category} Star
                </Badge>
              )}
            </div>
          ) : undefined
        }
        onClose={() => setViewTarget(null)}
        footerActions={
          viewTarget ? (
            <div className="flex flex-wrap items-center gap-2">
              {canReadRooms && (
                <Link
                  to={`/hotels/${viewTarget.id}/rooms`}
                  onClick={() => setViewTarget(null)}
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  <BedDouble className="h-4 w-4" aria-hidden="true" />
                  <span>Manage Rooms</span>
                </Link>
              )}
              {canUpdate && (
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={<Pencil className="h-4 w-4" />}
                  onClick={() => {
                    const targetId = viewTarget.id;
                    setViewTarget(null);
                    navigate(`/hotels/${targetId}/edit`);
                  }}
                >
                  Edit Hotel
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {viewTarget && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-ivory-border bg-ivory/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Destination
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {destinationMap.get(viewTarget.destinationId)?.name ?? viewTarget.destinationId}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Media Assets
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewTarget.media?.length ?? 0} uploaded photo
                  {(viewTarget.media?.length ?? 0) === 1 ? '' : 's'}
                </p>
              </div>
              {viewTarget.address && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Address
                  </p>
                  <p className="mt-1 text-slate-800">{viewTarget.address}</p>
                </div>
              )}
              {viewTarget.location && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Coordinates
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-700">
                    {viewTarget.location.latitude}, {viewTarget.location.longitude}
                  </p>
                </div>
              )}
            </div>

            {viewTarget.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700">
                  {viewTarget.description}
                </p>
              </div>
            )}

            {viewTarget.amenities && viewTarget.amenities.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Amenities
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {viewTarget.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-full border border-ivory-border bg-ivory px-2.5 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {amenity}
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
          hotel={archiveTarget}
          isOpen={true}
          isLoading={isArchiving}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setArchiveTarget(null)}
        />
      )}
    </div>
  );
}
