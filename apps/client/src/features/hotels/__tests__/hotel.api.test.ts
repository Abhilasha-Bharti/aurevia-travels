import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api-client';
import * as hotelApi from '../api/hotel.api';
import * as placeApi from '../../places/api/place.api';

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('Client Hotel & Place Geo API Paths', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [] } });
  });

  it('calls /destinations/countries and /destinations/regions for hotel lookups', async () => {
    await hotelApi.listCountries();
    await hotelApi.listRegions('country-1');

    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/destinations/countries');
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/destinations/regions', {
      params: { countryId: 'country-1' },
    });
  });

  it('calls /destinations/countries and /destinations/regions for place lookups', async () => {
    await placeApi.listCountries();
    await placeApi.listRegions('country-1');

    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/destinations/countries');
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/destinations/regions', {
      params: { countryId: 'country-1' },
    });
  });
});
