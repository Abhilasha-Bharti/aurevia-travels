import { apiClient } from '@/lib/api-client';
import type { IPlace, ICountry, IRegion } from '@aurevia/shared-types';
import type { PlaceQueryInput } from '@aurevia/validation';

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
 * Public place listing (published only).
 */
export async function listPlaces(
  params: Partial<PlaceQueryInput> = {},
): Promise<PaginatedResponse<IPlace>> {
  const response = await apiClient.get<PaginatedResponse<IPlace>>(
    '/places',
    { params },
  );
  return response.data;
}

/**
 * Get a single published place by slug.
 */
export async function getPlaceBySlug(slug: string): Promise<IPlace> {
  const response = await apiClient.get<SingleResponse<IPlace>>(
    `/places/${slug}`,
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
