import { adminApiClient } from '@/lib/api-client';
import type { IPlace, ICountry, IRegion } from '@aurevia/shared-types';
import type {
  CreatePlaceInput,
  UpdatePlaceInput,
  PlaceQueryInput,
} from '@aurevia/validation';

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

// ─── Place API calls (Admin) ─────────────────────────

/**
 * List all places (all statuses) — admin endpoint.
 */
export async function listPlacesAdmin(
  params: Partial<PlaceQueryInput> = {},
): Promise<PaginatedResponse<IPlace>> {
  const response = await adminApiClient.get<PaginatedResponse<IPlace>>(
    '/places/admin',
    { params },
  );
  return response.data;
}

/**
 * Get a place by ID — admin endpoint.
 */
export async function getPlaceByIdAdmin(id: string): Promise<IPlace> {
  const response = await adminApiClient.get<SingleResponse<IPlace>>(
    `/places/admin/${id}`,
  );
  return response.data.data;
}

/**
 * Create a new place.
 */
export async function createPlace(
  data: CreatePlaceInput,
): Promise<IPlace> {
  const response = await adminApiClient.post<SingleResponse<IPlace>>(
    '/places',
    data,
  );
  return response.data.data;
}

/**
 * Update a place (partial).
 */
export async function updatePlace(
  id: string,
  data: UpdatePlaceInput,
): Promise<IPlace> {
  const response = await adminApiClient.patch<SingleResponse<IPlace>>(
    `/places/${id}`,
    data,
  );
  return response.data.data;
}

/**
 * Archive a place (soft delete — preserves referential integrity).
 * Returns void on 204 success.
 */
export async function archivePlace(id: string): Promise<void> {
  await adminApiClient.delete(`/places/${id}`);
}

// ─── Country API calls ──────────────────────────────────────

export async function listCountries(): Promise<ICountry[]> {
  const response = await adminApiClient.get<SingleResponse<ICountry[]>>('/destinations/countries');
  return response.data.data;
}

export async function createCountry(data: {
  name: string;
  code: string;
  slug: string;
}): Promise<ICountry> {
  const response = await adminApiClient.post<SingleResponse<ICountry>>(
    '/destinations/countries',
    data,
  );
  return response.data.data;
}

// ─── Region API calls ───────────────────────────────────────

export async function listRegions(countryId?: string): Promise<IRegion[]> {
  const response = await adminApiClient.get<SingleResponse<IRegion[]>>(
    '/destinations/regions',
    { params: countryId ? { countryId } : {} },
  );
  return response.data.data;
}

export async function createRegion(data: {
  name: string;
  slug: string;
  countryId: string;
  description?: string;
}): Promise<IRegion> {
  const response = await adminApiClient.post<SingleResponse<IRegion>>(
    '/destinations/regions',
    data,
  );
  return response.data.data;
}

// ─── Media API calls ────────────────────────────────────────

import type { IMedia } from '@aurevia/shared-types';
import type {
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from '@aurevia/validation';

export async function listPlaceMedia(placeId: string): Promise<IMedia[]> {
  const response = await adminApiClient.get<SingleResponse<IMedia[]>>(
    `/places/${placeId}/media`,
  );
  return response.data.data;
}

export async function uploadPlaceMedia(
  placeId: string,
  formData: FormData,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/places/${placeId}/media/upload`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  return response.data.data;
}

export async function addPlaceMedia(
  placeId: string,
  data: AddDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/places/${placeId}/media`,
    data,
  );
  return response.data.data;
}

export async function updatePlaceMedia(
  placeId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.patch<SingleResponse<IMedia>>(
    `/places/${placeId}/media/${mediaId}`,
    data,
  );
  return response.data.data;
}

export async function deletePlaceMedia(
  placeId: string,
  mediaId: string,
): Promise<void> {
  await adminApiClient.delete(`/places/${placeId}/media/${mediaId}`);
}

export async function reorderPlaceMedia(
  placeId: string,
  data: ReorderDestinationMediaInput,
): Promise<IMedia[]> {
  const response = await adminApiClient.post<SingleResponse<IMedia[]>>(
    `/places/${placeId}/media/reorder`,
    data,
  );
  return response.data.data;
}
