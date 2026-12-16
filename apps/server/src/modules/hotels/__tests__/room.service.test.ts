import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../hotels/room.model.js', () => ({
  Room: Object.assign(
    vi.fn().mockImplementation(function (this: any, data: any) {
      Object.assign(this, data);
      this.save = vi.fn().mockResolvedValue(this);
    }),
    {
      find: vi.fn(),
      findOne: vi.fn(),
      findById: vi.fn(),
      findByIdAndUpdate: vi.fn(),
      create: vi.fn(),
      countDocuments: vi.fn(),
    }
  )
}));

vi.mock('../../hotels/hotel.model.js', () => ({
  Hotel: {
    findById: vi.fn(),
    findOne: vi.fn(),
  }
}));

import { Room } from '../../hotels/room.model.js';
import { Hotel } from '../../hotels/hotel.model.js';
import {
  listRooms,
  listRoomsAdmin,
  getRoomById,
  getRoomByIdAdmin,
  createRoom,
  archiveRoom,
} from '../../hotels/hotel.service.js';
import { NotFoundError } from '../../../core/errors/index.js';

const mockRoom = {
  _id: { toString: () => 'room-id-1' },
  id: 'room-id-1',
  name: 'Deluxe Suite',
  hotelId: 'hotel-id-1',
  status: 'published',
  capacity: { adults: 2, children: 1 },
  media: [],
  toJSON: vi.fn(function (this: typeof mockRoom) {
    return { ...this, id: this._id.toString() };
  }),
};

describe('Room Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('listRooms', () => {
    it('should filter by hotelId and published status when parent hotel is published', async () => {
      vi.mocked(Hotel.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce({ _id: 'hotel-id-1', status: 'published' }),
      } as never);
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockRoom]),
      };
      vi.mocked(Room.find).mockReturnValue(findMock as never);
      vi.mocked(Room.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1)
      } as never);

      await listRooms('hotel-id-1', { page: 1, limit: 10 });
      expect(Hotel.findOne).toHaveBeenCalledWith({ _id: 'hotel-id-1', status: 'published' });
      expect(Room.find).toHaveBeenCalledWith(expect.objectContaining({ hotelId: 'hotel-id-1', status: 'published' }));
    });

    it('should force published status on public listRooms even when draft is requested', async () => {
      vi.mocked(Hotel.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce({ _id: 'hotel-id-1', status: 'published' }),
      } as never);
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Room.find).mockReturnValue(findMock as never);
      vi.mocked(Room.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(0),
      } as never);

      await listRooms('hotel-id-1', { page: 1, limit: 10, status: 'draft' });
      expect(Room.find).toHaveBeenCalledWith({ hotelId: 'hotel-id-1', status: 'published' });
    });

    it('should reject public listRooms with NotFoundError when parent hotel is unpublished or archived', async () => {
      vi.mocked(Hotel.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(null),
      } as never);

      await expect(listRooms('draft-hotel-id', { page: 1, limit: 10 })).rejects.toThrow(NotFoundError);
      expect(Room.find).not.toHaveBeenCalled();
    });
  });

  describe('listRoomsAdmin & getRoomById', () => {
    it('should allow admin to list rooms across all statuses or filter by status', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockRoom]),
      };
      vi.mocked(Room.find).mockReturnValue(findMock as never);
      vi.mocked(Room.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1),
      } as never);

      await listRoomsAdmin('hotel-id-1', { page: 1, limit: 10 });
      expect(Room.find).toHaveBeenCalledWith({ hotelId: 'hotel-id-1' });

      await listRoomsAdmin('hotel-id-1', { page: 1, limit: 10, status: 'draft' });
      expect(Room.find).toHaveBeenCalledWith({ hotelId: 'hotel-id-1', status: 'draft' });
    });

    it('should restrict public getRoomById to published rooms under published parent hotels', async () => {
      vi.mocked(Room.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(null),
      } as never);
      await expect(getRoomById('room-draft-1')).rejects.toThrow(NotFoundError);
      expect(Room.findOne).toHaveBeenCalledWith({ _id: 'room-draft-1', status: 'published' });

      // Published room whose parent hotel is draft/archived must also be rejected
      vi.mocked(Room.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(mockRoom),
      } as never);
      vi.mocked(Hotel.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(null),
      } as never);
      await expect(getRoomById('room-id-1')).rejects.toThrow(NotFoundError);
      expect(Hotel.findOne).toHaveBeenCalledWith({ _id: 'hotel-id-1', status: 'published' });

      // Published room under published hotel succeeds
      vi.mocked(Room.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(mockRoom),
      } as never);
      vi.mocked(Hotel.findOne).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce({ _id: 'hotel-id-1', status: 'published' }),
      } as never);
      const publicRoom = await getRoomById('room-id-1');
      expect(publicRoom).toBe(mockRoom);

      vi.mocked(Room.findById).mockReturnValueOnce({
        exec: vi.fn().mockResolvedValueOnce(mockRoom),
      } as never);
      const adminRoom = await getRoomByIdAdmin('room-id-1');
      expect(adminRoom).toBe(mockRoom);
    });
  });

  describe('createRoom', () => {
    it('should create room', async () => {
      vi.mocked(Hotel.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce({ id: 'hotel-id-1' })
      } as never);

      await createRoom('hotel-id-1', {
        name: 'Deluxe Suite',
        status: 'published',
        amenities: [],
        hotelId: 'hotel-id-1'
      });

      expect(Room).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Deluxe Suite',
        hotelId: 'hotel-id-1',
      }));
    });
  });

  describe('archiveRoom', () => {
    it('should set status to archived', async () => {
      const roomInstance = {
        ...mockRoom,
        save: vi.fn().mockResolvedValue(true)
      };
      
      vi.mocked(Room.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(roomInstance)
      } as never);

      await archiveRoom('room-id-1');
      expect(roomInstance.status).toBe('archived');
      expect(roomInstance.save).toHaveBeenCalled();
    });

    it('should throw NotFoundError if room not found', async () => {
      vi.mocked(Room.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(null)
      } as never);
      await expect(archiveRoom('invalid-id')).rejects.toThrow(NotFoundError);
    });
  });
});
