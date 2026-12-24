/**
 * Destination Service — Unit Tests
 *
 * Tests business logic in isolation using mocked Mongoose models.
 * No real database connection required.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock modules BEFORE importing the module under test ─────

vi.mock('../destination.model.js', () => ({
  Country: {
    findOne: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
  },
  Region: {
    findOne: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    distinct: vi.fn(),
    countDocuments: vi.fn(),
  },
  Destination: {
    findOne: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    create: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

vi.mock('../../../core/logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { Country, Region, Destination } from '../destination.model.js';
import {
  listDestinations,
  listDestinationsAdmin,
  getDestinationBySlug,
  getDestinationById,
  createDestination,
  updateDestination,
  archiveDestination,
  listCountries,
  createCountry,
  listRegions,
  createRegion,
} from '../destination.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../core/errors/index.js';

// ── Shared fixtures ───────────────────────────────────────────

const mockDestination = {
  _id: { toString: () => 'dest-id-1' },
  id: 'dest-id-1',
  name: 'Kashmir Valley',
  slug: 'kashmir-valley',
  region: 'region-id-1',
  status: 'published',
  isFeatured: false,
  sortOrder: 0,
  tags: [],
  images: [],
  bestTimeToVisit: [],
  toJSON: vi.fn(function (this: typeof mockDestination) {
    return { ...this, id: this._id.toString() };
  }),
};

const mockRegion = {
  _id: 'region-id-1',
  name: 'Kashmir',
  slug: 'kashmir',
  country: 'country-id-1',
};

// ── Test suite ────────────────────────────────────────────────

describe('Destination Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── listDestinations (public) ─────────────────────────────

  describe('listDestinations', () => {
    it('should always filter by status=published', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([mockDestination]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(1);

      await listDestinations({ page: 1, limit: 20, sortBy: 'sortOrder', sortOrder: 'asc' });

      expect(Destination.find).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'published' }),
      );
    });

    it('should support search filter', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(0);

      await listDestinations({
        page: 1,
        limit: 20,
        search: 'gulmarg',
        sortBy: 'sortOrder',
        sortOrder: 'asc',
      });

      expect(Destination.find).toHaveBeenCalledWith(
        expect.objectContaining({ $text: { $search: 'gulmarg' } }),
      );
    });

    it('should support isFeatured filter', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(0);

      await listDestinations({
        page: 1,
        limit: 20,
        isFeatured: true,
        sortBy: 'sortOrder',
        sortOrder: 'asc',
      });

      expect(Destination.find).toHaveBeenCalledWith(
        expect.objectContaining({ isFeatured: true }),
      );
    });

    it('should return correct pagination metadata', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([mockDestination, mockDestination]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(45);

      const result = await listDestinations({ page: 2, limit: 20, sortBy: 'sortOrder', sortOrder: 'asc' });

      expect(result.pagination).toMatchObject({
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNext: true,
        hasPrev: true,
      });
    });
  });

  // ── listDestinationsAdmin ─────────────────────────────────

  describe('listDestinationsAdmin', () => {
    it('should not filter by status when no status provided', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(0);

      await listDestinationsAdmin({ page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' });

      const callArgs = vi.mocked(Destination.find).mock.calls as unknown as Array<[Record<string, unknown>]>;
      const calledFilter = callArgs[0]?.[0] ?? {};
      expect(calledFilter).not.toHaveProperty('status');
    });

    it('should filter by status when provided', async () => {
      const findMock = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);
      vi.mocked(Destination.countDocuments).mockResolvedValueOnce(0);

      await listDestinationsAdmin({
        page: 1,
        limit: 20,
        status: 'draft',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(Destination.find).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'draft' }),
      );
    });
  });

  // ── getDestinationBySlug ──────────────────────────────────

  describe('getDestinationBySlug', () => {
    it('should return published destination by slug', async () => {
      vi.mocked(Destination.findOne).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce(mockDestination),
      } as never);

      const result = await getDestinationBySlug('kashmir-valley');

      expect(Destination.findOne).toHaveBeenCalledWith({
        slug: 'kashmir-valley',
        status: 'published',
      });
      expect(result.name).toBe('Kashmir Valley');
    });

    it('should throw NotFoundError for non-existent slug', async () => {
      vi.mocked(Destination.findOne).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce(null),
      } as never);

      await expect(getDestinationBySlug('does-not-exist')).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError for draft destination (not published)', async () => {
      vi.mocked(Destination.findOne).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce(null), // findOne with status=published returns null
      } as never);

      await expect(getDestinationBySlug('draft-destination')).rejects.toThrow(NotFoundError);
    });
  });

  // ── getDestinationById (admin) ────────────────────────────

  describe('getDestinationById', () => {
    const validId = '64a1b2c3d4e5f6a7b8c9d0e1';

    it('should return destination by valid MongoDB ID', async () => {
      vi.mocked(Destination.findById).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({ ...mockDestination, status: 'draft' }),
      } as never);

      const result = await getDestinationById(validId);
      expect(result.name).toBe('Kashmir Valley');
    });

    it('should throw ValidationError for invalid ID format', async () => {
      await expect(getDestinationById('not-a-valid-id')).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when destination does not exist', async () => {
      vi.mocked(Destination.findById).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce(null),
      } as never);

      await expect(getDestinationById(validId)).rejects.toThrow(NotFoundError);
    });
  });

  // ── createDestination ─────────────────────────────────────

  describe('createDestination', () => {
    const validRegionId = '64a1b2c3d4e5f6a7b8c9d0e1';
    const validCountryId = '64a1b2c3d4e5f6a7b8c9d0e2';
    const matchingRegion = { ...mockRegion, country: validCountryId };

    it('should auto-generate slug from name when slug not provided', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce(matchingRegion as never);
      vi.mocked(Destination.findOne).mockResolvedValueOnce(null); // no conflict
      vi.mocked(Destination.create).mockResolvedValueOnce({
        ...mockDestination,
        toJSON: vi.fn().mockReturnValue({ slug: 'nubra-valley' }),
      } as never);

      await createDestination({
        name: 'Nubra Valley',
        countryId: validCountryId,
        regionId: validRegionId,
        status: 'draft',
        isFeatured: false,
        sortOrder: 0,
        images: [],
        bestTimeToVisit: [],
        tags: [],
      });

      expect(Destination.findOne).toHaveBeenCalledWith({ slug: 'nubra-valley' });
    });

    it('should use provided slug when given', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce(matchingRegion as never);
      vi.mocked(Destination.findOne).mockResolvedValueOnce(null);
      vi.mocked(Destination.create).mockResolvedValueOnce({
        ...mockDestination,
        toJSON: vi.fn().mockReturnValue({ slug: 'my-custom-slug' }),
      } as never);

      await createDestination({
        name: 'Nubra Valley',
        slug: 'my-custom-slug',
        countryId: validCountryId,
        regionId: validRegionId,
        status: 'draft',
        isFeatured: false,
        sortOrder: 0,
        images: [],
        bestTimeToVisit: [],
        tags: [],
      });

      expect(Destination.findOne).toHaveBeenCalledWith({ slug: 'my-custom-slug' });
    });

    it('should throw ConflictError when slug already exists', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce(matchingRegion as never);
      vi.mocked(Destination.findOne).mockResolvedValueOnce(mockDestination as never); // conflict

      await expect(
        createDestination({
          name: 'Kashmir Valley',
          countryId: validCountryId,
          regionId: validRegionId,
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(ConflictError);
    });

    it('should throw NotFoundError when region does not exist', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce(null);

      await expect(
        createDestination({
          name: 'Gulmarg',
          countryId: validCountryId,
          regionId: validRegionId,
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError for invalid regionId format', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);

      await expect(
        createDestination({
          name: 'Gulmarg',
          countryId: validCountryId,
          regionId: 'invalid-id',
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('should reject missing countryId and mismatched region/country combinations', async () => {
      await expect(
        createDestination({
          name: 'Gulmarg',
          regionId: validRegionId,
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        } as never),
      ).rejects.toThrow(ValidationError);

      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce({
        ...mockRegion,
        country: '64a1b2c3d4e5f6a7b8c9d0ff',
        isActive: true,
      } as never);

      await expect(
        createDestination({
          name: 'Gulmarg',
          countryId: validCountryId,
          regionId: validRegionId,
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(ValidationError);
    });
  });

  // ── updateDestination ─────────────────────────────────────

  describe('updateDestination', () => {
    const validId = '64a1b2c3d4e5f6a7b8c9d0e1';

    it('should update a destination and return updated doc', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce(mockDestination as never);
      vi.mocked(Destination.findByIdAndUpdate).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({ ...mockDestination, name: 'Updated Name' }),
      } as never);

      const result = await updateDestination(validId, { name: 'Updated Name' });
      expect(result?.name).toBe('Updated Name');
    });

    it('should throw ConflictError when new slug conflicts with another destination', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        ...mockDestination,
        slug: 'old-slug',
      } as never);
      // Simulate another destination with the same slug
      vi.mocked(Destination.findOne).mockResolvedValueOnce({
        ...mockDestination,
        _id: 'another-id',
      } as never);

      await expect(
        updateDestination(validId, { slug: 'existing-slug' }),
      ).rejects.toThrow(ConflictError);
    });

    it('should throw NotFoundError when destination does not exist', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce(null);

      await expect(updateDestination(validId, { name: 'New Name' })).rejects.toThrow(NotFoundError);
    });

    it('should reject mismatched countryId and regionId on updateDestination', async () => {
      const targetCountryId = '64a1b2c3d4e5f6a7b8c9d0e2';
      const targetRegionId = '64a1b2c3d4e5f6a7b8c9d0e1';
      vi.mocked(Destination.findById).mockResolvedValueOnce(mockDestination as never);
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: targetCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce({
        _id: targetRegionId,
        country: '64a1b2c3d4e5f6a7b8c9d0ff',
        isActive: true,
      } as never);

      await expect(
        updateDestination(validId, {
          countryId: targetCountryId,
          regionId: targetRegionId,
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('should reject regionId belonging to another country when destination country differs', async () => {
      const targetRegionId = '64a1b2c3d4e5f6a7b8c9d0e1';
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        ...mockDestination,
        country: '64a1b2c3d4e5f6a7b8c9d0e2',
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce({
        _id: targetRegionId,
        country: '64a1b2c3d4e5f6a7b8c9d0ff',
        isActive: true,
      } as never);

      await expect(
        updateDestination(validId, { regionId: targetRegionId }),
      ).rejects.toThrow(ValidationError);
    });

    it('should allow updating to a subdivision-free country and unset region', async () => {
      const subFreeCountryId = '64a1b2c3d4e5f6a7b8c9d0e5';
      vi.mocked(Destination.findById).mockResolvedValueOnce(mockDestination as never);
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: subFreeCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.countDocuments).mockResolvedValueOnce(0);
      vi.mocked(Destination.findByIdAndUpdate).mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({ ...mockDestination, country: subFreeCountryId }),
      } as never);

      const result = await updateDestination(validId, { countryId: subFreeCountryId });
      expect(result?.name).toBe('Kashmir Valley');
      const [, updateOpsArg, updateOptsArg] = vi.mocked(Destination.findByIdAndUpdate).mock.calls[0] as unknown as [
        string,
        { $set: { country: unknown }; $unset: Record<string, number> },
        { new: boolean; runValidators: boolean },
      ];
      expect(String(updateOpsArg.$set.country)).toBe(subFreeCountryId);
      expect(updateOpsArg.$unset).toEqual({ region: 1 });
      expect(updateOptsArg).toEqual({ new: true, runValidators: true });
    });
  });

  // ── archiveDestination ────────────────────────────────────

  describe('archiveDestination', () => {
    const validId = '64a1b2c3d4e5f6a7b8c9d0e1';

    it('should set status to archived', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        ...mockDestination,
        status: 'published',
      } as never);
      vi.mocked(Destination.findByIdAndUpdate).mockResolvedValueOnce({} as never);

      await archiveDestination(validId);

      expect(Destination.findByIdAndUpdate).toHaveBeenCalledWith(
        validId,
        { $set: { status: 'archived' } },
      );
    });

    it('should throw ConflictError when already archived', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        ...mockDestination,
        status: 'archived',
      } as never);

      await expect(archiveDestination(validId)).rejects.toThrow(ConflictError);
    });

    it('should throw NotFoundError when destination does not exist', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce(null);

      await expect(archiveDestination(validId)).rejects.toThrow(NotFoundError);
    });
  });

  // ── Country service ───────────────────────────────────────

  describe('createCountry', () => {
    it('should throw ConflictError when slug or code already exists', async () => {
      vi.mocked(Country.findOne).mockResolvedValueOnce({ name: 'India' } as never);

      await expect(
        createCountry({
          name: 'India',
          code: 'IN',
          slug: 'india',
          isActive: true,
          sortOrder: 0,
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('listCountries', () => {
    it('should return active countries sorted by name', async () => {
      const sortMock = { lean: vi.fn().mockResolvedValueOnce([{ name: 'India' }]) };
      vi.mocked(Country.find).mockReturnValueOnce({
        sort: vi.fn().mockReturnValue(sortMock),
      } as never);

      const result = await listCountries();
      expect(Country.find).toHaveBeenCalledWith({ isActive: true });
      expect(result).toHaveLength(1);
    });
  });

  // ── Region service ────────────────────────────────────────

  describe('createRegion', () => {
    const validCountryId = '64a1b2c3d4e5f6a7b8c9d0e1';

    it('should throw NotFoundError when country does not exist', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce(null);

      await expect(
        createRegion({
          name: 'Kashmir',
          slug: 'kashmir',
          countryId: validCountryId,
          type: 'REGION',
          isActive: true,
          sortOrder: 0,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ConflictError when slug already exists', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({ name: 'India' } as never);
      vi.mocked(Region.findOne).mockResolvedValueOnce({ name: 'Kashmir' } as never);

      await expect(
        createRegion({
          name: 'Kashmir',
          slug: 'kashmir',
          countryId: validCountryId,
          type: 'REGION',
          isActive: true,
          sortOrder: 0,
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('listRegions', () => {
    it('should return active regions without countryId filter', async () => {
      const sortMock = { lean: vi.fn().mockResolvedValueOnce([]) };
      vi.mocked(Region.find).mockReturnValueOnce({
        sort: vi.fn().mockReturnValue(sortMock),
      } as never);

      await listRegions();
      expect(Region.find).toHaveBeenCalledWith({ isActive: true });
    });

    it('should normalize .lean() _id to id for active international regions', async () => {
      const sortMock = {
        lean: vi.fn().mockResolvedValueOnce([
          {
            _id: 'reg-th-10',
            name: 'Bangkok',
            slug: 'bangkok',
            country: 'country-th',
            code: 'TH-10',
            type: 'PROVINCE',
            isActive: true,
          },
        ]),
      };
      vi.mocked(Region.find).mockReturnValueOnce({
        sort: vi.fn().mockReturnValue(sortMock),
      } as never);

      const regions = await listRegions('64a1b2c3d4e5f6a7b8c9d0e1');
      expect(regions[0]?.id).toBe('reg-th-10');
      expect(regions[0]?.type).toBe('PROVINCE');
    });
  });

  describe('createDestination — international & inactive region guards', () => {
    const validCountryId = '64a1b2c3d4e5f6a7b8c9d0e2';

    it('should allow direct countryId when country has zero active regions', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.countDocuments).mockResolvedValueOnce(0);
      vi.mocked(Destination.findOne).mockResolvedValueOnce(null);
      vi.mocked(Destination.create).mockResolvedValueOnce({
        ...mockDestination,
        toJSON: vi.fn().mockReturnValue({ id: 'dest-sg', name: 'Sentosa', country: validCountryId }),
      } as never);

      const result = await createDestination({
        name: 'Sentosa',
        countryId: validCountryId,
        status: 'draft',
        isFeatured: false,
        sortOrder: 0,
        images: [],
        bestTimeToVisit: [],
        tags: [],
      });

      expect(result.name).toBe('Sentosa');
    });

    it('should reject omitting regionId when country has active regions', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.countDocuments).mockResolvedValueOnce(36);

      await expect(
        createDestination({
          name: 'Jaipur',
          countryId: validCountryId,
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('should reject inactive regionId', async () => {
      vi.mocked(Country.findById).mockResolvedValueOnce({
        _id: validCountryId,
        isActive: true,
      } as never);
      vi.mocked(Region.findById).mockResolvedValueOnce({
        _id: '64a1b2c3d4e5f6a7b8c9d0e1',
        isActive: false,
        country: validCountryId,
      } as never);

      await expect(
        createDestination({
          name: 'Legacy Town',
          countryId: validCountryId,
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
          status: 'draft',
          isFeatured: false,
          sortOrder: 0,
          images: [],
          bestTimeToVisit: [],
          tags: [],
        }),
      ).rejects.toThrow(ValidationError);
    });
  });
});
