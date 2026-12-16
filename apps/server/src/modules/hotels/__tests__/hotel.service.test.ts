import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../hotel.model.js', () => ({
  Hotel: Object.assign(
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
  ),
}));

vi.mock('../../../core/logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() }
}));

vi.mock('../../destinations/destination.model.js', () => ({
  Destination: {
    findById: vi.fn()
  }
}));

import { Hotel } from '../hotel.model.js';
import { Destination } from '../../destinations/destination.model.js';
import {
  listHotels,
  listHotelsAdmin,
  createHotel,
  archiveHotel,
} from '../hotel.service.js';
import { NotFoundError } from '../../../core/errors/index.js';

const mockHotel = {
  _id: { toString: () => 'hotel-id-1' },
  id: 'hotel-id-1',
  name: 'Grand Aurevia',
  slug: 'grand-aurevia',
  destinationId: 'dest-id-1',
  status: 'published',
  category: 5,
  media: [],
  toJSON: vi.fn(function (this: typeof mockHotel) {
    return { ...this, id: this._id.toString() };
  }),
};

describe('Hotel Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('listHotels', () => {
    it('should filter by published status', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockHotel]),
      };
      vi.mocked(Hotel.find).mockReturnValue(findMock as never);
      vi.mocked(Hotel.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1)
      } as never);

      await listHotels({ page: 1, limit: 10, sortBy: 'name', sortOrder: 'asc' });
      expect(Hotel.find).toHaveBeenCalledWith(expect.objectContaining({ status: 'published' }));
    });

    it('should ignore draft query status on public listHotels and force published', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Hotel.find).mockReturnValue(findMock as never);
      vi.mocked(Hotel.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(0),
      } as never);

      await listHotels({ page: 1, limit: 10, status: 'draft', sortBy: 'name', sortOrder: 'asc' });
      expect(Hotel.find).toHaveBeenCalledWith(expect.objectContaining({ status: 'published' }));
    });
  });

  describe('listHotelsAdmin', () => {
    it('should return all statuses when no status filter is passed and allow filtering by draft', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockHotel]),
      };
      vi.mocked(Hotel.find).mockReturnValue(findMock as never);
      vi.mocked(Hotel.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1),
      } as never);

      await listHotelsAdmin({ page: 1, limit: 10, sortBy: 'name', sortOrder: 'asc' });
      expect(Hotel.find).toHaveBeenCalledWith({});

      await listHotelsAdmin({ page: 1, limit: 10, status: 'draft', sortBy: 'name', sortOrder: 'asc' });
      expect(Hotel.find).toHaveBeenCalledWith({ status: 'draft' });
    });
  });

  describe('createHotel', () => {
    it('should auto-generate slug and create hotel', async () => {
      vi.mocked(Destination.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce({ _id: 'dest-1' })
      } as never);
      vi.mocked(Hotel.findOne).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(null)
      } as never);
      vi.mocked(Hotel.create).mockResolvedValueOnce(mockHotel as never);

      await createHotel({
        name: 'Grand Aurevia',
        destinationId: 'dest-1',
        category: 5,
        status: 'published',
        amenities: []
      });

      expect(Hotel.findOne).toHaveBeenCalledWith({ slug: 'grand-aurevia' });
      expect(Hotel).toHaveBeenCalledWith(expect.objectContaining({ name: 'Grand Aurevia' }));
    });
  });

  describe('archiveHotel', () => {
    it('should set status to archived', async () => {
      const hotelInstance = { ...mockHotel, save: vi.fn().mockResolvedValue(true) };
      vi.mocked(Hotel.findById).mockReturnValue({ exec: vi.fn().mockResolvedValueOnce(hotelInstance) } as never);
      

      await archiveHotel('hotel-id-1');
      expect(hotelInstance.status).toBe("archived");
      expect(hotelInstance.save).toHaveBeenCalled();
    });

    it('should throw NotFoundError if hotel not found', async () => {
      vi.mocked(Hotel.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(null)
      } as never);
      await expect(archiveHotel('invalid-id')).rejects.toThrow(NotFoundError);
    });
  });
});
