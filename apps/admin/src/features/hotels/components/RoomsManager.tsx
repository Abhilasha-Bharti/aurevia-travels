import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRooms, archiveRoom } from '../store/hotelSlice';
import type { AppDispatch, RootState } from '../../../store';
import type { IRoom } from '@aurevia/shared-types';
import { RoomFormModal } from './RoomFormModal';
import { Badge } from '../../../components/ui/Badge';

export function RoomsManager({ hotelId }: { hotelId: string }) {
  const dispatch = useDispatch<AppDispatch>();
  const { hotelRooms, isLoading } = useSelector((state: RootState) => state.hotels);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<IRoom | null>(null);

  useEffect(() => {
    dispatch(fetchRooms({ hotelId }));
  }, [dispatch, hotelId]);

  const handleAdd = () => {
    setEditingRoom(null);
    setIsModalOpen(true);
  };

  const handleEdit = (room: IRoom) => {
    setEditingRoom(room);
    setIsModalOpen(true);
  };

  const handleArchive = async (roomId: string) => {
    if (window.confirm('Are you sure you want to archive this room?')) {
      await dispatch(archiveRoom(roomId));
    }
  };

  return (
    <div className="mt-8 rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h2 className="text-lg font-medium text-gray-900">Rooms Management</h2>
        <button
          type="button"
          onClick={handleAdd}
          className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
        >
          Add Room
        </button>
      </div>

      <div className="p-6">
        {isLoading ? (
          <div className="text-sm text-gray-500">Loading rooms...</div>
        ) : hotelRooms.length === 0 ? (
          <div className="text-sm text-gray-500">No rooms added yet.</div>
        ) : (
          <ul className="divide-y divide-gray-200">
            {hotelRooms.map((room) => (
              <li key={room.id} className="flex items-center justify-between py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900">{room.name}</p>
                    <Badge variant={room.status as 'draft' | 'published' | 'archived'}>
                      {room.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-500">
                    {room.bedType} • Occupancy: {room.occupancy?.adults || 1} Adults, {room.occupancy?.children || 0} Children
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(room)}
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-900"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchive(room.id)}
                    className="text-sm font-medium text-red-600 hover:text-red-900"
                  >
                    Archive
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isModalOpen && (
        <RoomFormModal
          hotelId={hotelId}
          existingRoom={editingRoom}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
