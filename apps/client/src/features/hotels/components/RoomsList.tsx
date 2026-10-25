import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRooms } from '../store/hotelSlice';
import type { AppDispatch } from '../../../store';
import { Badge } from '../../../components/ui/Badge';

export function RoomsList({ hotelId }: { hotelId: string }) {
  const dispatch = useDispatch<AppDispatch>();
  const { hotelRooms, error } = useSelector((state: any) => state.clientHotels);

  useEffect(() => {
    if (hotelId) {
      dispatch(fetchRooms({ hotelId }));
    }
  }, [dispatch, hotelId]);

  if (error) {
    return <div className="mt-8 text-red-500 text-sm">Failed to load rooms.</div>;
  }

  if (!hotelRooms || hotelRooms.length === 0) {
    return null;
  }

  return (
    <div className="mt-12">
      <h3 className="text-2xl font-bold text-gray-900 mb-6">Available Rooms</h3>
      <div className="grid gap-6 sm:grid-cols-2">
        {hotelRooms.map((room: any) => (
          <div key={room.id} className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="p-6">
              <h4 className="text-lg font-bold text-gray-900">{room.name}</h4>
              <div className="mt-2 flex flex-wrap gap-2 text-sm text-gray-600">
                <span>{room.bedType}</span>
                <span>•</span>
                <span>Up to {room.occupancy?.adults || 1} Adults</span>
              </div>
              
              {room.description && (
                <p className="mt-4 text-sm text-gray-600 line-clamp-3">
                  {room.description}
                </p>
              )}

              {room.amenities && room.amenities.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {room.amenities.map((amenity: string, i: number) => (
                    <Badge key={i} variant="default" className="text-xs">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
