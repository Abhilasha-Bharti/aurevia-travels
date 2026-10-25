import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createRoom, updateRoom, clearError } from '../store/hotelSlice';
import type { AppDispatch, RootState } from '../../../store';
import type { IRoom } from '@aurevia/shared-types';
import type { DestinationStatusValue } from '@aurevia/shared-types';

interface RoomFormModalProps {
  hotelId: string;
  existingRoom: IRoom | null;
  onClose: () => void;
}

export function RoomFormModal({ hotelId, existingRoom, onClose }: RoomFormModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { isSubmitting, error } = useSelector((state: RootState) => state.hotels);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bedType, setBedType] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [amenities, setAmenities] = useState('');
  const [status, setStatus] = useState<DestinationStatusValue>('draft');

  useEffect(() => {
    if (existingRoom) {
      setName(existingRoom.name);
      setDescription(existingRoom.description || '');
      setBedType(existingRoom.bedType || '');
      setAdults(existingRoom.occupancy?.adults || 2);
      setChildren(existingRoom.occupancy?.children || 0);
      setAmenities((existingRoom.amenities || []).join(', '));
      setStatus(existingRoom.status);
    }
  }, [existingRoom]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(clearError());

    const data = {
      hotelId,
      name,
      description,
      bedType,
      occupancy: { adults, children },
      amenities: amenities.split(',').map(s => s.trim()).filter(Boolean),
      status,
    };

    let res;
    if (existingRoom) {
      res = await dispatch(updateRoom({ id: existingRoom.id, data }));
    } else {
      res = await dispatch(createRoom({ hotelId, data }));
    }

    if (!res.type.endsWith('rejected')) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <h2 className="text-lg font-medium text-gray-900">
            {existingRoom ? 'Edit Room' : 'Add Room'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-500">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>}

          <div>
            <label className="block text-sm font-medium text-gray-700">Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Bed Type</label>
              <input
                type="text"
                value={bedType}
                onChange={e => setBedType(e.target.value)}
                placeholder="e.g. King, Queen, Twin"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as DestinationStatusValue)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Max Adults</label>
              <input
                type="number"
                min="1"
                value={adults}
                onChange={e => setAdults(Number(e.target.value))}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Max Children</label>
              <input
                type="number"
                min="0"
                value={children}
                onChange={e => setChildren(Number(e.target.value))}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Amenities (comma separated)</label>
            <input
              type="text"
              value={amenities}
              onChange={e => setAmenities(e.target.value)}
              placeholder="e.g. WiFi, AC, Mini Bar"
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
            />
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-gray-200 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none"
            >
              {isSubmitting ? 'Saving...' : 'Save Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
