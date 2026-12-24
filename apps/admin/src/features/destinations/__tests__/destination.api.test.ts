import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminApiClient } from '@/lib/api-client';
import * as destinationApi from '../api/destination.api';

vi.mock('@/lib/api-client', () => ({
  adminApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Destination API Normalization (_id -> id)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes Mongoose .lean() _id responses to id across countries, regions, destinations, and nested media', async () => {
    vi.mocked(adminApiClient.get)
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: [{ _id: 'c-lean-1', name: 'India', code: 'IN', slug: 'india', isActive: true }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: [
            {
              _id: 'r-lean-1',
              name: 'Rajasthan',
              slug: 'rajasthan',
              country: 'c-lean-1',
              isActive: true,
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: [
            {
              _id: 'd-lean-1',
              name: 'Sonmarg',
              slug: 'sonmarg',
              region: 'r-lean-1',
              status: 'published',
              isFeatured: false,
              sortOrder: 0,
              media: [{ _id: 'm-lean-1', url: '/uploads/lake.png', type: 'image', alt: 'Lake', order: 0, isPrimary: true }],
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            _id: 'd-lean-1',
            name: 'Sonmarg',
            slug: 'sonmarg',
            region: 'r-lean-1',
            status: 'published',
            isFeatured: false,
            sortOrder: 0,
            media: [{ _id: 'm-lean-1', url: '/uploads/lake.png', type: 'image', alt: 'Lake', order: 0, isPrimary: true }],
          },
        },
      });

    vi.mocked(adminApiClient.patch).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          _id: 'd-lean-1',
          name: 'Sonmarg Updated',
          slug: 'sonmarg',
          region: 'r-lean-1',
          status: 'published',
          isFeatured: true,
          sortOrder: 1,
          media: [],
        },
      },
    });

    const countries = await destinationApi.listCountries();
    expect(countries[0]?.id).toBe('c-lean-1');

    const regions = await destinationApi.listRegions();
    expect(regions[0]?.id).toBe('r-lean-1');
    expect(regions[0]?.country).toBe('c-lean-1');

    const listRes = await destinationApi.listDestinationsAdmin();
    expect(listRes.data[0]?.id).toBe('d-lean-1');
    expect(listRes.data[0]?.media[0]?.id).toBe('m-lean-1');

    const detail = await destinationApi.getDestinationByIdAdmin('d-lean-1');
    expect(detail.id).toBe('d-lean-1');
    expect(detail.media[0]?.id).toBe('m-lean-1');

    const updated = await destinationApi.updateDestination('d-lean-1', { name: 'Sonmarg Updated' });
    expect(updated.id).toBe('d-lean-1');
    expect(updated.name).toBe('Sonmarg Updated');
  });
});
