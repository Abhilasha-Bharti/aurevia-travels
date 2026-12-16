import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminApiClient } from '@/lib/api-client';
import * as hotelApi from '../api/hotel.api';
import * as placeApi from '../../places/api/place.api';

vi.mock('@/lib/api-client', () => ({
  adminApiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Admin Hotel & Place Geo API Paths', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminApiClient.get).mockResolvedValue({ data: { data: [] } });
  });

  it('calls shared /destinations/countries and /destinations/regions for hotel geo lookups', async () => {
    await hotelApi.listCountries();
    await hotelApi.listRegions('country-1');

    expect(adminApiClient.get).toHaveBeenNthCalledWith(1, '/destinations/countries');
    expect(adminApiClient.get).toHaveBeenNthCalledWith(2, '/destinations/regions', {
      params: { countryId: 'country-1' },
    });
  });

  it('calls shared /destinations/countries and /destinations/regions for place geo lookups', async () => {
    await placeApi.listCountries();
    await placeApi.listRegions('country-1');

    expect(adminApiClient.get).toHaveBeenNthCalledWith(1, '/destinations/countries');
    expect(adminApiClient.get).toHaveBeenNthCalledWith(2, '/destinations/regions', {
      params: { countryId: 'country-1' },
    });
  });
});
