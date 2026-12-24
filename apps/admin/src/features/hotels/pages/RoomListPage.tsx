import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Building2, Pencil } from 'lucide-react';
import { Permission } from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import { hasPermission } from '@/lib/permissions';
import { clearSelected, fetchHotelById, fetchHotels } from '../store/hotelSlice';
import { Card, Select, Skeleton } from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';
import { EmptyState, ErrorState, ModulePageHeader } from '@/components/shared';
import { describeLookupError } from '@/components/shared/lookup-error';
import { RoomsManager } from '../components/RoomsManager';

/**
 * Dedicated Hotel-Scoped Rooms Management Page (`/rooms` and `/hotels/:hotelId/rooms`).
 * Verifies parent hotel lookup cleanly before mounting `RoomsManager`, preventing
 * broken or invalid `:hotelId` URLs from rendering misleading empty/broken lists.
 */
export function RoomListPage() {
  const { hotelId: routeHotelId } = useParams<{ hotelId?: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const user = useSelector((state: RootState) => state.auth.user);
  const {
    hotels,
    selectedHotel,
    isLoading,
    isDetailLoading,
    error,
    detailError,
    detailErrorStatus,
  } = useSelector((state: RootState) => state.hotels);

  const canReadHotels = hasPermission(user, Permission.ACCOMMODATIONS_READ);
  const canUpdateHotel = hasPermission(user, Permission.ACCOMMODATIONS_UPDATE);

  const [selectedHotelId, setSelectedHotelId] = useState('');

  useEffect(() => {
    if (canReadHotels) {
      dispatch(fetchHotels({ page: 1, limit: 100 }));
    }
  }, [dispatch, canReadHotels]);

  useEffect(() => {
    if (routeHotelId && canReadHotels) {
      dispatch(fetchHotelById(routeHotelId));
    }
    return () => {
      dispatch(clearSelected());
    };
  }, [routeHotelId, dispatch, canReadHotels]);

  const activeHotelId = routeHotelId || selectedHotelId || hotels[0]?.id || '';

  const activeHotel =
    hotels.find((h) => h.id === activeHotelId) ||
    (selectedHotel?.id === activeHotelId ? selectedHotel : undefined);

  const routeHotelLookupFailed =
    Boolean(routeHotelId) &&
    canReadHotels &&
    !activeHotel &&
    Boolean(detailError) &&
    !isDetailLoading;

  const isWaitingForRouteHotel =
    Boolean(routeHotelId) &&
    canReadHotels &&
    !activeHotel &&
    !routeHotelLookupFailed;

  function handleHotelSwitch(nextId: string) {
    setSelectedHotelId(nextId);
    if (nextId) {
      navigate(`/hotels/${nextId}/rooms`);
    } else {
      navigate('/rooms');
    }
  }

  return (
    <div className="min-h-full pb-12">
      <ModulePageHeader
        eyebrow="Travel Inventory"
        title="Rooms Management"
        description="Inspect and manage room configurations, capacity, amenities, and publication status per hotel."
        backLink={{
          to: canReadHotels ? '/hotels' : '/dashboard',
          label: canReadHotels ? 'Back to Hotels' : 'Back to Overview',
        }}
        actions={
          activeHotel && canUpdateHotel ? (
            <Link
              to={`/hotels/${activeHotel.id}/edit`}
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Edit Parent Hotel</span>
            </Link>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <Card padding="sm" elevation="sm">
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <Select
              id="rooms-hotel-selector"
              label="Select Hotel Property"
              value={hotels.some((h) => h.id === activeHotelId) || activeHotel ? activeHotelId : ''}
              onChange={(e) => handleHotelSwitch(e.target.value)}
              helperText="Rooms are organized per partner hotel property."
              options={[
                { value: '', label: 'Select a hotel…' },
                ...hotels.map((h) => ({
                  value: h.id,
                  label: `${h.name}${h.category ? ` (${h.category}★)` : ''}`,
                })),
              ]}
            />

            {activeHotel && (
              <div className="rounded-lg border border-ivory-border bg-ivory/60 px-3.5 py-2.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">{activeHotel.name}</p>
                <p className="mt-0.5 truncate text-slate-600">
                  {activeHotel.address || `/${activeHotel.slug}`}
                </p>
              </div>
            )}
          </div>
        </Card>

        {routeHotelLookupFailed && routeHotelId ? (
          (() => {
            const classified = describeLookupError('hotel', detailErrorStatus, detailError);
            return (
              <div className="space-y-4">
                <ErrorState
                  title={classified.title}
                  message={classified.message}
                  onRetry={classified.canRetry ? () => dispatch(fetchHotelById(routeHotelId)) : undefined}
                />
                {hotels.length > 0 && (
                  <Link
                    to="/rooms"
                    className={buttonVariants({ variant: 'outline', size: 'md' })}
                  >
                    View Available Hotels
                  </Link>
                )}
              </div>
            );
          })()
        ) : isWaitingForRouteHotel || (isLoading && hotels.length === 0) ? (
          <Card padding="md" elevation="sm">
            <div role="status" aria-label="Loading hotel details" className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          </Card>
        ) : !routeHotelId && error && hotels.length === 0 ? (
          <ErrorState
            title="Could not load hotels"
            message={error}
            onRetry={canReadHotels ? () => dispatch(fetchHotels({ page: 1, limit: 100 })) : undefined}
          />
        ) : !activeHotelId ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="Select a hotel to view rooms"
            description="Choose a partner hotel above to browse, add, edit, or archive its room types."
          />
        ) : (
          <RoomsManager
            hotelId={activeHotelId}
            hotelName={activeHotel?.name}
            hotels={hotels}
            lockHotelSelection={false}
          />
        )}
      </div>
    </div>
  );
}
