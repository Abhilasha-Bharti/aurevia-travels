import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Archive,
  BedDouble,
  Eye,
  Pencil,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  Permission,
  type DestinationStatusValue,
  type IHotel,
  type IRoom,
} from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import { hasPermission } from '@/lib/permissions';
import {
  archiveRoom,
  clearRoomsError,
  fetchRooms,
} from '../store/hotelSlice';
import { Alert, Badge, Button, Card, Input, Select, Skeleton } from '@/components/ui';
import {
  ConfirmDialog,
  EmptyState,
  EntityDetailModal,
  ErrorState,
  PaginationControls,
  StatusBadge,
} from '@/components/shared';
import { RoomFormModal } from './RoomFormModal';

interface RoomsManagerProps {
  hotelId: string;
  hotelName?: string;
  hotels?: IHotel[];
  lockHotelSelection?: boolean;
  embedded?: boolean;
}

/**
 * Rooms Manager — Reusable per-hotel room catalog management module.
 * Scopes state strictly to `hotelId`, reloads/reconciles cross-hotel moves,
 * prevents stale responses from leaking across hotel switches, and gates
 * actions cleanly by RBAC permissions.
 */
export function RoomsManager({
  hotelId,
  hotelName,
  hotels = [],
  lockHotelSelection = false,
  embedded = false,
}: RoomsManagerProps) {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const { hotelRooms, roomsHotelId, roomPagination, isRoomsLoading, roomsError } = useSelector(
    (state: RootState) => state.hotels,
  );

  // Align UI gates with both ROOMS_* and backend hotel/room route authorization
  const canCreate =
    hasPermission(user, Permission.ROOMS_CREATE) &&
    hasPermission(user, Permission.ACCOMMODATIONS_CREATE);
  const canUpdate =
    hasPermission(user, Permission.ROOMS_UPDATE) &&
    hasPermission(user, Permission.ACCOMMODATIONS_UPDATE);
  const canArchive = hasPermission(user, Permission.ACCOMMODATIONS_DELETE);

  const [statusFilter, setStatusFilter] = useState<DestinationStatusValue | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [prevHotelId, setPrevHotelId] = useState(hotelId);
  const [reassignmentNotice, setReassignmentNotice] = useState<string | null>(null);

  if (prevHotelId !== hotelId) {
    setPrevHotelId(hotelId);
    setPage(1);
    setReassignmentNotice(null);
  }

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<IRoom | null>(null);
  const [viewTarget, setViewTarget] = useState<IRoom | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<IRoom | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const loadRooms = useCallback(() => {
    if (!hotelId) return;
    dispatch(
      fetchRooms({
        hotelId,
        params: {
          page,
          limit: 15,
          status: statusFilter || undefined,
        },
      }),
    );
  }, [dispatch, hotelId, page, statusFilter]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const hotelNameMap = useMemo(() => {
    const map = new Map(hotels.map((h) => [h.id, h.name]));
    if (hotelId && hotelName && !map.has(hotelId)) {
      map.set(hotelId, hotelName);
    }
    return map;
  }, [hotels, hotelId, hotelName]);

  const scopedRooms = useMemo(
    () => (roomsHotelId === hotelId ? hotelRooms.filter((r) => r.hotelId === hotelId) : []),
    [roomsHotelId, hotelId, hotelRooms],
  );

  const visibleRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scopedRooms;
    return scopedRooms.filter((r) => {
      const nameMatch = r.name.toLowerCase().includes(q);
      const bedMatch = (r.bedType || '').toLowerCase().includes(q);
      const descMatch = (r.description || '').toLowerCase().includes(q);
      return nameMatch || bedMatch || descMatch;
    });
  }, [scopedRooms, searchQuery]);

  async function handleArchiveConfirm() {
    if (!archiveTarget || isArchiving) return;
    setIsArchiving(true);
    await dispatch(archiveRoom(archiveTarget.id));
    setIsArchiving(false);
    setArchiveTarget(null);
  }

  const content = (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Rooms Inventory{hotelName ? ` — ${hotelName}` : ''}
          </h3>
          <p className="text-xs text-slate-600">
            {roomsHotelId === hotelId && roomPagination
              ? `${roomPagination.total} room type${roomPagination.total === 1 ? '' : 's'} registered`
              : 'Manage room types, bed configuration, occupancy limits, and status.'}
          </p>
        </div>

        {canCreate && (
          <Button
            id="add-room-btn"
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4 text-accent" />}
            onClick={() => {
              setEditingRoom(null);
              setIsModalOpen(true);
            }}
          >
            Add Room
          </Button>
        )}
      </div>

      {reassignmentNotice && (
        <Alert variant="info" onDismiss={() => setReassignmentNotice(null)}>
          {reassignmentNotice}
        </Alert>
      )}

      {roomsError && (
        <ErrorState
          title="Could not load rooms"
          message={roomsError}
          onRetry={loadRooms}
          onDismiss={() => dispatch(clearRoomsError())}
        />
      )}

      {/* Search & Status Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            id="room-search-input"
            type="search"
            aria-label="Filter loaded rooms by name or bed type"
            placeholder="Filter loaded rooms by name or bed type…"
            leftAddon={<Search className="h-4 w-4" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <Select
          id="room-status-filter"
          aria-label="Filter rooms by status"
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

      {isRoomsLoading ? (
        <div role="status" aria-label="Loading rooms" className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : visibleRooms.length === 0 ? (
        <EmptyState
          icon={<BedDouble className="h-6 w-6" />}
          title="No rooms found"
          description={
            roomsError
              ? 'Room list is unavailable until the connection issue is resolved.'
              : searchQuery || statusFilter
                ? 'No room types match your active search or status filter.'
                : 'Add the first room type for this hotel to define capacity and amenities.'
          }
          action={
            searchQuery || statusFilter ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Reset filters
              </Button>
            ) : canCreate && !roomsError ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4 text-accent" />}
                onClick={() => {
                  setEditingRoom(null);
                  setIsModalOpen(true);
                }}
              >
                Add First Room
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card elevation="flat" className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-ivory-border bg-ivory/70">
                    <th scope="col" className="aurevia-table-header px-4 py-3">
                      Room Type
                    </th>
                    <th scope="col" className="aurevia-table-header px-4 py-3">
                      Associated Hotel
                    </th>
                    <th scope="col" className="aurevia-table-header px-4 py-3">
                      Bed &amp; Occupancy
                    </th>
                    <th scope="col" className="aurevia-table-header px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="aurevia-table-header px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-border text-slate-700">
                  {visibleRooms.map((room) => {
                    const resolvedHotelName =
                      hotelNameMap.get(room.hotelId) || hotelName || 'Assigned Hotel';

                    return (
                      <tr key={room.id} className="transition-colors hover:bg-ivory/60">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900">{room.name}</p>
                          {room.description && (
                            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-600">
                              {room.description}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-xs font-medium text-slate-800">
                          {resolvedHotelName}
                        </td>

                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <div className="flex flex-wrap items-center gap-2">
                            {room.bedType && (
                              <Badge variant="neutral">{room.bedType}</Badge>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                              {room.occupancy?.adults ?? 1} Adult
                              {(room.occupancy?.adults ?? 1) === 1 ? '' : 's'},{' '}
                              {room.occupancy?.children ?? 0} Child
                              {(room.occupancy?.children ?? 0) === 1 ? '' : 'ren'}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge status={room.status} />
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={<Eye className="h-3.5 w-3.5" />}
                              onClick={() => setViewTarget(room)}
                              aria-label={`View ${room.name}`}
                            >
                              View
                            </Button>
                            {canUpdate && (
                              <Button
                                id={`edit-room-${room.id}`}
                                variant="outline"
                                size="sm"
                                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  setEditingRoom(room);
                                  setIsModalOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                            )}
                            {canArchive && room.status !== 'archived' && (
                              <Button
                                id={`archive-room-${room.id}`}
                                variant="ghost"
                                size="sm"
                                className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                leftIcon={<Archive className="h-3.5 w-3.5" />}
                                onClick={() => setArchiveTarget(room)}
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
            {visibleRooms.map((room) => {
              const resolvedHotelName =
                hotelNameMap.get(room.hotelId) || hotelName || 'Assigned Hotel';

              return (
                <Card key={room.id} padding="sm" elevation="xs" className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-slate-900 break-words">{room.name}</h4>
                      <p className="mt-0.5 text-xs text-slate-600">{resolvedHotelName}</p>
                    </div>
                    <StatusBadge status={room.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    {room.bedType && <Badge variant="neutral">{room.bedType}</Badge>}
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {room.occupancy?.adults ?? 1} Adults · {room.occupancy?.children ?? 0} Children
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ivory-border pt-2.5">
                    <Button variant="outline" size="sm" onClick={() => setViewTarget(room)}>
                      View
                    </Button>
                    {canUpdate && (
                      <Button
                        id={`mobile-edit-room-${room.id}`}
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingRoom(room);
                          setIsModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    )}
                    {canArchive && room.status !== 'archived' && (
                      <Button
                        id={`mobile-archive-room-${room.id}`}
                        variant="ghost"
                        size="sm"
                        className="text-rose-700 hover:bg-rose-50"
                        onClick={() => setArchiveTarget(room)}
                      >
                        Archive
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <PaginationControls
        pagination={roomsHotelId === hotelId ? roomPagination : null}
        itemLabel="rooms"
        onPageChange={setPage}
        prevId="rooms-prev-page"
        nextId="rooms-next-page"
      />

      {isModalOpen && (
        <RoomFormModal
          hotelId={hotelId}
          hotelName={hotelName}
          hotels={hotels}
          lockHotelSelection={lockHotelSelection}
          existingRoom={editingRoom}
          onClose={() => setIsModalOpen(false)}
          onSaved={(savedHotelId) => {
            const targetHotelLabel = hotelNameMap.get(savedHotelId) || 'selected hotel';
            if (savedHotelId === hotelId) {
              setReassignmentNotice(null);
              loadRooms();
            } else if (editingRoom) {
              setReassignmentNotice(`Room moved to ${targetHotelLabel}.`);
              loadRooms();
            } else {
              setReassignmentNotice(`Room created under ${targetHotelLabel}.`);
            }
          }}
        />
      )}

      {/* Read-only Room Inspection Modal */}
      <EntityDetailModal
        isOpen={Boolean(viewTarget)}
        title={viewTarget?.name ?? 'Room'}
        subtitle={
          viewTarget
            ? hotelNameMap.get(viewTarget.hotelId) || hotelName || viewTarget.hotelId
            : undefined
        }
        badge={viewTarget ? <StatusBadge status={viewTarget.status} /> : undefined}
        onClose={() => setViewTarget(null)}
        footerActions={
          viewTarget && canUpdate ? (
            <Button
              variant="primary"
              size="md"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => {
                const roomToEdit = viewTarget;
                setViewTarget(null);
                setEditingRoom(roomToEdit);
                setIsModalOpen(true);
              }}
            >
              Edit Room
            </Button>
          ) : undefined
        }
      >
        {viewTarget && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-ivory-border bg-ivory/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Bed Configuration
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewTarget.bedType || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Occupancy Capacity
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewTarget.occupancy?.adults ?? 1} Adults, {viewTarget.occupancy?.children ?? 0}{' '}
                  Children
                </p>
              </div>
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

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        isLoading={isArchiving}
        title="Archive room?"
        description={
          <p>
            Are you sure you want to archive{' '}
            <span className="font-semibold text-slate-900">
              &ldquo;{archiveTarget?.name}&rdquo;
            </span>
            ?
          </p>
        }
        secondaryDescription="Archived rooms are hidden from public listings while preserving existing records."
        confirmLabel="Archive room"
        confirmLoadingLabel="Archiving…"
        confirmButtonId="archive-room-confirm-btn"
        cancelButtonId="archive-room-cancel-btn"
        onConfirm={handleArchiveConfirm}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <Card padding="md" elevation="sm">
      {content}
    </Card>
  );
}
