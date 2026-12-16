import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../place.model.js', () => ({
  Place: Object.assign(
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

import { Place } from '../place.model.js';
import { Destination } from '../../destinations/destination.model.js';
import {
  listPlaces,
  listPlacesAdmin,
  createPlace,
  archivePlace,
} from '../place.service.js';
import { NotFoundError } from '../../../core/errors/index.js';

const mockPlace = {
  _id: { toString: () => 'place-id-1' },
  id: 'place-id-1',
  name: 'Pangong Lake',
  slug: 'pangong-lake',
  destinationId: 'dest-id-1',
  status: 'published',
  type: 'Lake',
  media: [],
  toJSON: vi.fn(function (this: typeof mockPlace) {
    return { ...this, id: this._id.toString() };
  }),
};

describe('Place Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('listPlaces', () => {
    it('should filter by published status', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockPlace]),
      };
      vi.mocked(Place.find).mockReturnValue(findMock as never);
      vi.mocked(Place.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1)
      } as never);

      await listPlaces({ page: 1, limit: 10, sortBy: 'name', sortOrder: 'asc' });
      expect(Place.find).toHaveBeenCalledWith(expect.objectContaining({ status: 'published' }));
    });

    it('should ignore draft status on public listPlaces and force published', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Place.find).mockReturnValue(findMock as never);
      vi.mocked(Place.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(0),
      } as never);

      await listPlaces({ page: 1, limit: 10, status: 'draft', sortBy: 'name', sortOrder: 'asc' });
      expect(Place.find).toHaveBeenCalledWith(expect.objectContaining({ status: 'published' }));
    });
  });

  describe('listPlacesAdmin', () => {
    it('should allow admin to list all statuses or filter by status', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValueOnce([mockPlace]),
      };
      vi.mocked(Place.find).mockReturnValue(findMock as never);
      vi.mocked(Place.countDocuments).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(1),
      } as never);

      await listPlacesAdmin({ page: 1, limit: 10, sortBy: 'name', sortOrder: 'asc' });
      expect(Place.find).toHaveBeenCalledWith({});

      await listPlacesAdmin({ page: 1, limit: 10, status: 'draft', sortBy: 'name', sortOrder: 'asc' });
      expect(Place.find).toHaveBeenCalledWith({ status: 'draft' });
    });
  });

  describe('createPlace', () => {
    it('should auto-generate slug and create place', async () => {
      vi.mocked(Destination.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce({ _id: 'dest-1' })
      } as never);
      vi.mocked(Place.findOne).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(null)
      } as never);
      vi.mocked(Place.create).mockResolvedValueOnce(mockPlace as never);

      await createPlace({
        name: 'Pangong Lake',
        destinationId: 'dest-1',
        type: 'Lake',
        status: 'published'
      });

      expect(Place.findOne).toHaveBeenCalledWith({ slug: 'pangong-lake' });
      expect(Place).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pangong Lake' }));
    });
  });

  describe('archivePlace', () => {
    it('should set status to archived', async () => {
      const placeInstance = { ...mockPlace, save: vi.fn().mockResolvedValue(true) };
      vi.mocked(Place.findById).mockReturnValue({ exec: vi.fn().mockResolvedValueOnce(placeInstance) } as never);
      

      await archivePlace('place-id-1');
      expect(placeInstance.status).toBe("archived");
      expect(placeInstance.save).toHaveBeenCalled();
    });

    it('should throw NotFoundError if place not found', async () => {
      vi.mocked(Place.findById).mockReturnValue({
        exec: vi.fn().mockResolvedValueOnce(null)
      } as never);
      await expect(archivePlace('invalid-id')).rejects.toThrow(NotFoundError);
    });
  });
});
