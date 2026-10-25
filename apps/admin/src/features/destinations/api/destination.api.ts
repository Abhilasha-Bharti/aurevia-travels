import { adminApiClient } from '@/lib/api-client';
import type { IDestination, ICountry, IRegion } from '@aurevia/shared-types';
import type {
  CreateDestinationInput,
  UpdateDestinationInput,
  DestinationQueryInput,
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

// ─── Destination API calls (Admin) ─────────────────────────

/**
 * List all destinations (all statuses) — admin endpoint.
 */
export async function listDestinationsAdmin(
  params: Partial<DestinationQueryInput> = {},
): Promise<PaginatedResponse<IDestination>> {
  const response = await adminApiClient.get<PaginatedResponse<IDestination>>(
    '/destinations/admin',
    { params },
  );
  return response.data;
}

/**
 * Get a destination by ID — admin endpoint.
 */
export async function getDestinationByIdAdmin(id: string): Promise<IDestination> {
  const response = await adminApiClient.get<SingleResponse<IDestination>>(
    `/destinations/admin/${id}`,
  );
  return response.data.data;
}

/**
 * Create a new destination.
 */
export async function createDestination(
  data: CreateDestinationInput,
): Promise<IDestination> {
  const response = await adminApiClient.post<SingleResponse<IDestination>>(
    '/destinations',
    data,
  );
  return response.data.data;
}

/**
 * Update a destination (partial).
 */
export async function updateDestination(
  id: string,
  data: UpdateDestinationInput,
): Promise<IDestination> {
  const response = await adminApiClient.patch<SingleResponse<IDestination>>(
    `/destinations/${id}`,
    data,
  );
  return response.data.data;
}

/**
 * Archive a destination (soft delete — preserves referential integrity).
 * Returns void on 204 success.
 */
export async function archiveDestination(id: string): Promise<void> {
  await adminApiClient.delete(`/destinations/${id}`);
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

export async function listDestinationMedia(destinationId: string): Promise<IMedia[]> {
  const response = await adminApiClient.get<SingleResponse<IMedia[]>>(
    `/destinations/${destinationId}/media`,
  );
  return response.data.data;
}

export async function uploadDestinationMedia(
  destinationId: string,
  formData: FormData,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/destinations/${destinationId}/media/upload`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  return response.data.data;
}

export async function uploadMultipleDestinationMedia(
  destinationId: string,
  formData: FormData,
  onUploadProgress?: (progressEvent: any) => void,
): Promise<IMedia[]> {
  const response = await adminApiClient.post<SingleResponse<IMedia[]>>(
    `/destinations/${destinationId}/media/upload-multiple`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    },
  );
  return response.data.data;
}

export async function addDestinationMedia(
  destinationId: string,
  data: AddDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/destinations/${destinationId}/media`,
    data,
  );
  return response.data.data;
}

export async function updateDestinationMedia(
  destinationId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.patch<SingleResponse<IMedia>>(
    `/destinations/${destinationId}/media/${mediaId}`,
    data,
  );
  return response.data.data;
}

export async function deleteDestinationMedia(
  destinationId: string,
  mediaId: string,
): Promise<void> {
  await adminApiClient.delete(`/destinations/${destinationId}/media/${mediaId}`);
}

export async function reorderDestinationMedia(
  destinationId: string,
  data: ReorderDestinationMediaInput,
): Promise<IMedia[]> {
  const response = await adminApiClient.post<SingleResponse<IMedia[]>>(
    `/destinations/${destinationId}/media/reorder`,
    data,
  );
  return response.data.data;
}
