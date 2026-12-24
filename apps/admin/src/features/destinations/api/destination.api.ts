import { adminApiClient } from '@/lib/api-client';
import type { IDestination, ICountry, IRegion, IMedia } from '@aurevia/shared-types';
import type {
  CreateDestinationInput,
  UpdateDestinationInput,
  DestinationQueryInput,
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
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

// ─── Response Normalizers ───────────────────────────────────
// Backend `.lean()` queries omit Mongoose `toJSON` transforms and return `_id`.
// Normalizing `_id -> id` keeps Admin lists, selects, and edit lookups consistent
// across both `.toJSON()` and `.lean()` endpoints.

type RawRecord = Record<string, unknown> & {
  id?: unknown;
  _id?: unknown;
};

function resolveId(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as RawRecord;
    if (typeof obj.id === 'string' && obj.id) return obj.id;
    if (typeof obj._id === 'string' && obj._id) return obj._id;
    if (typeof (obj as { toString?: () => string }).toString === 'function') {
      const str = String(obj);
      if (str && str !== '[object Object]') return str;
    }
  }
  return '';
}

function normalizeCountry(raw: ICountry | RawRecord): ICountry {
  const rec = raw as RawRecord;
  return {
    ...(raw as ICountry),
    id: resolveId(rec.id) || resolveId(rec._id),
    alpha3Code: typeof rec.alpha3Code === 'string' ? rec.alpha3Code : undefined,
    sortOrder: typeof rec.sortOrder === 'number' ? rec.sortOrder : 0,
    isActive: rec.isActive !== false,
  };
}

function normalizeRegion(raw: IRegion | RawRecord): IRegion {
  const rec = raw as RawRecord;
  return {
    ...(raw as IRegion),
    id: resolveId(rec.id) || resolveId(rec._id),
    country: resolveId(rec.country),
    code: typeof rec.code === 'string' ? rec.code : undefined,
    type: typeof rec.type === 'string' ? (rec.type as IRegion['type']) : undefined,
    sortOrder: typeof rec.sortOrder === 'number' ? rec.sortOrder : 0,
    isActive: rec.isActive !== false,
  };
}

export function normalizeMediaItem(raw: IMedia | RawRecord, fallbackOrder = 0): IMedia {
  const rec = raw as RawRecord;
  return {
    ...(raw as IMedia),
    id: resolveId(rec.id) || resolveId(rec._id),
    alt: typeof rec.alt === 'string' ? rec.alt : '',
    order: typeof rec.order === 'number' ? rec.order : fallbackOrder,
    isPrimary: Boolean(rec.isPrimary),
    ...(typeof rec.thumbnailUrl === 'string' && rec.thumbnailUrl
      ? { thumbnailUrl: rec.thumbnailUrl }
      : {}),
  };
}

function normalizeDestination(raw: IDestination | RawRecord): IDestination {
  const rec = raw as RawRecord;
  const rawMedia = Array.isArray(rec.media) ? (rec.media as Array<IMedia | RawRecord>) : [];
  const normalizedRegion = resolveId(rec.region);
  const normalizedCountry = resolveId(rec.country);
  return {
    ...(raw as IDestination),
    id: resolveId(rec.id) || resolveId(rec._id),
    region: normalizedRegion || undefined,
    country: normalizedCountry || undefined,
    media: rawMedia.map((m, idx) => normalizeMediaItem(m, idx)),
  };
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
  return {
    ...response.data,
    data: (response.data.data ?? []).map(normalizeDestination),
  };
}

/**
 * Get a destination by ID — admin endpoint.
 */
export async function getDestinationByIdAdmin(id: string): Promise<IDestination> {
  const response = await adminApiClient.get<SingleResponse<IDestination>>(
    `/destinations/admin/${id}`,
  );
  return normalizeDestination(response.data.data);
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
  return normalizeDestination(response.data.data);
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
  return normalizeDestination(response.data.data);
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
  return (response.data.data ?? []).map(normalizeCountry);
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
  return normalizeCountry(response.data.data);
}

// ─── Region API calls ───────────────────────────────────────

export async function listRegions(countryId?: string): Promise<IRegion[]> {
  const response = await adminApiClient.get<SingleResponse<IRegion[]>>(
    '/destinations/regions',
    { params: countryId ? { countryId } : {} },
  );
  return (response.data.data ?? []).map(normalizeRegion);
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
  return normalizeRegion(response.data.data);
}

// ─── Media API calls ────────────────────────────────────────

export async function listDestinationMedia(destinationId: string): Promise<IMedia[]> {
  const response = await adminApiClient.get<SingleResponse<IMedia[]>>(
    `/destinations/${destinationId}/media`,
  );
  return (response.data.data ?? []).map((m, idx) => normalizeMediaItem(m, idx));
}

export async function uploadDestinationMedia(
  destinationId: string,
  formData: FormData,
  options?: {
    onUploadProgress?: (progressEvent: { loaded: number; total?: number }) => void;
    signal?: AbortSignal;
  },
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/destinations/${destinationId}/media/upload`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: options?.onUploadProgress,
      signal: options?.signal,
    },
  );
  return normalizeMediaItem(response.data.data);
}

export async function uploadMultipleDestinationMedia(
  destinationId: string,
  formData: FormData,
  onUploadProgress?: (progressEvent: { loaded: number; total?: number }) => void,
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
  return (response.data.data ?? []).map((m, idx) => normalizeMediaItem(m, idx));
}

export async function addDestinationMedia(
  destinationId: string,
  data: AddDestinationMediaInput,
): Promise<IMedia> {
  const response = await adminApiClient.post<SingleResponse<IMedia>>(
    `/destinations/${destinationId}/media`,
    data,
  );
  return normalizeMediaItem(response.data.data);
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
  return normalizeMediaItem(response.data.data);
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
  return (response.data.data ?? []).map((m, idx) => normalizeMediaItem(m, idx));
}

export {
  cloudinaryUploadClient,
  DestinationMediaUploadError,
  signDestinationMediaUpload,
  uploadFileDirectToCloudinary,
  finalizeDestinationMedia,
  uploadDestinationMediaDirect,
  type MediaUploadStage,
  type DirectMediaUploadProgress,
  type DirectCloudinarySignedParams,
  type DirectCloudinaryUploadResult,
  type DirectUploadWorkflowResult,
} from './destinationMediaUpload.api';
