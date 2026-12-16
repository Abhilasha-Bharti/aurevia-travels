import { adminApiClient } from '@/lib/api-client';
import type { IHotel, ICountry, IRegion } from '@aurevia/shared-types';
import type {
  CreateHotelInput,
  UpdateHotelInput,
  HotelQueryInput,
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

// ─── Hotel API calls (Admin) ─────────────────────────

/**
 * List all hotels (all statuses) — admin endpoint.
 */
export async function listHotelsAdmin(
  params: Partial<HotelQueryInput> = {},
): Promise<PaginatedResponse<IHotel>> {
  const response = await adminApiClient.get<PaginatedResponse<IHotel>>(
    '/hotels/admin',
    { params },
  );
  return response.data;
}

/**
 * Get a hotel by ID — admin endpoint.
 */
export async function getHotelByIdAdmin(id: string): Promise<IHotel> {
  const response = await adminApiClient.get<SingleResponse<IHotel>>(
    `/hotels/admin/${id}`,
  );
  return response.data.data;
}

/**
 * Create a new hotel.
 */
export async function createHotel(
  data: CreateHotelInput,
): Promise<IHotel> {
  const response = await adminApiClient.post<SingleResponse<IHotel>>(
    '/hotels',
    data,
  );
  return response.data.data;
}

/**
 * Update a hotel (partial).
 */
export async function updateHotel(
  id: string,
  data: UpdateHotelInput,
): Promise<IHotel> {
  const response = await adminApiClient.patch<SingleResponse<IHotel>>(
    `/hotels/${id}`,
    data,
  );
  return response.data.data;
}

/**
 * Archive a hotel (soft delete — preserves referential integrity).
 * Returns void on 204 success.
 */
export async function archiveHotel(id: string): Promise<void> {
  await adminApiClient.delete(`/hotels/${id}`);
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

export async function listHotelMedia(hotelId: string): Promise<IMedia[]> {
  const response = await adminApiClient.get<SingleResponse<IMedia[]>>(
    `/hotels/${hotelId}/media`,
  );
  return response.data.data;
}

export async function uploadHotelMedia(
  hotelId: string,
  formData: FormData,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/hotels/${hotelId}/media/upload`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  return response.data.data;
}

export async function addHotelMedia(
  hotelId: string,
  data: AddDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/hotels/${hotelId}/media`,
    data,
  );
  return response.data.data;
}

export async function updateHotelMedia(
  hotelId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.patch<SingleResponse<IMedia>>(
    `/hotels/${hotelId}/media/${mediaId}`,
    data,
  );
  return response.data.data;
}

export async function deleteHotelMedia(
  hotelId: string,
  mediaId: string,
): Promise<void> {
  await adminApiClient.delete(`/hotels/${hotelId}/media/${mediaId}`);
}

export async function reorderHotelMedia(
  hotelId: string,
  data: ReorderDestinationMediaInput,
): Promise<IMedia[]> {
  const response = await adminApiClient.post<SingleResponse<IMedia[]>>(
    `/hotels/${hotelId}/media/reorder`,
    data,
  );
  return response.data.data;
}
// ��������� Room API calls ������������������������������������������������������������������������������������������������������������������������

import type { IRoom } from '@aurevia/shared-types';
import type { CreateRoomInput, UpdateRoomInput, RoomQueryInput } from '@aurevia/validation';

export async function listRoomsAdmin(
  hotelId: string,
  params: Partial<RoomQueryInput> = {},
): Promise<PaginatedResponse<IRoom>> {
  const response = await adminApiClient.get<PaginatedResponse<IRoom>>(
    `/hotels/admin/${hotelId}/rooms`,
    { params },
  );
  return response.data;
}

export async function getRoomByIdAdmin(id: string): Promise<IRoom> {
  const response = await adminApiClient.get<SingleResponse<IRoom>>(
    `/rooms/admin/${id}`,
  );
  return response.data.data;
}

export async function createRoom(
  hotelId: string,
  data: CreateRoomInput,
): Promise<IRoom> {
  const response = await adminApiClient.post<SingleResponse<IRoom>>(
    `/hotels/${hotelId}/rooms`,
    data,
  );
  return response.data.data;
}

export async function updateRoom(
  id: string,
  data: UpdateRoomInput,
): Promise<IRoom> {
  const response = await adminApiClient.patch<SingleResponse<IRoom>>(
    `/rooms/${id}`,
    data,
  );
  return response.data.data;
}

export async function archiveRoom(id: string): Promise<void> {
  await adminApiClient.delete(`/rooms/${id}`);
}
