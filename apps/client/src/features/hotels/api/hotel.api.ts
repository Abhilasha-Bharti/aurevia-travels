import { apiClient } from '@/lib/api-client';
import type { IHotel, ICountry, IRegion } from '@aurevia/shared-types';
import type { HotelQueryInput, RoomQueryInput } from '@aurevia/validation';
import type { IRoom } from '@aurevia/shared-types';

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface SingleResponse<T> {
  success: boolean;
  data: T;
}

/**
 * Public hotel listing (published only).
 */
export async function listHotels(
  params: Partial<HotelQueryInput> = {},
): Promise<PaginatedResponse<IHotel>> {
  const response = await apiClient.get<PaginatedResponse<IHotel>>(
    '/hotels',
    { params },
  );
  return response.data;
}

/**
 * Get a single published hotel by slug.
 */
export async function getHotelBySlug(slug: string): Promise<IHotel> {
  const response = await apiClient.get<SingleResponse<IHotel>>(
    `/hotels/${slug}`,
  );
  return response.data.data;
}

/**
 * Public country list.
 */
export async function listCountries(): Promise<ICountry[]> {
  const response = await apiClient.get<SingleResponse<ICountry[]>>('/destinations/countries');
  return response.data.data;
}

/**
 * Public region list.
 */
export async function listRegions(countryId?: string): Promise<IRegion[]> {
  const response = await apiClient.get<SingleResponse<IRegion[]>>(
    '/destinations/regions',
    { params: countryId ? { countryId } : {} },
  );
  return response.data.data;
}

/**
 * Public room listing for a hotel.
 */
export async function listRooms(
  hotelId: string,
  params: Partial<RoomQueryInput> = {},
): Promise<PaginatedResponse<IRoom>> {
  const response = await apiClient.get<PaginatedResponse<IRoom>>(
    `/hotels/${hotelId}/rooms`,
    { params },
  );
  return response.data;
}
