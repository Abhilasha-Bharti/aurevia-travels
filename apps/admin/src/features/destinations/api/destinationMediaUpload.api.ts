import axios from 'axios';
import type { IMedia } from '@aurevia/shared-types';
import {
  DESTINATION_MEDIA_ALLOWED_FORMATS,
  finalizeDestinationMediaSchema,
  signDestinationMediaUploadSchema,
  signedDestinationMediaUploadResponseSchema,
  validateDestinationMediaFile,
  type DestinationMediaFormat,
  type FinalizeDestinationMediaInput,
  type SignDestinationMediaUploadInput,
  type SignedDestinationMediaUploadResponse,
} from '@aurevia/validation';
import { adminApiClient } from '@/lib/api-client';
import { normalizeMediaItem, type SingleResponse } from './destination.api';

// Isolated Axios client for direct Cloudinary uploads:
// never inherits Admin JWT Authorization headers, CSRF headers, cookies, or refresh interceptors.
export const cloudinaryUploadClient = axios.create({
  withCredentials: false,
});

export type MediaUploadStage = 'validate' | 'sign' | 'cloudinary' | 'finalize';

export interface DirectMediaUploadProgress {
  stage: MediaUploadStage;
  loadedBytes: number;
  totalBytes: number;
  percentage: number;
}

export type DirectCloudinarySignedParams = Extract<
  SignedDestinationMediaUploadResponse,
  { directUploadAvailable: true }
>;

export interface DirectCloudinaryUploadResult {
  url: string;
  providerId: string;
  type: 'image' | 'video';
  format?: DestinationMediaFormat;
  bytes?: number;
}

export type DirectUploadWorkflowResult =
  | {
      status: 'uploaded';
      media: IMedia;
    }
  | {
      status: 'fallback_required';
      reason: string;
    };

export class DestinationMediaUploadError extends Error {
  public readonly stage: MediaUploadStage;
  public readonly code: string;
  public readonly statusCode?: number;
  public readonly isCancelled: boolean;

  constructor(options: {
    message: string;
    stage: MediaUploadStage;
    code: string;
    statusCode?: number;
    isCancelled?: boolean;
  }) {
    super(options.message);
    this.name = 'DestinationMediaUploadError';
    this.stage = options.stage;
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.isCancelled = Boolean(options.isCancelled);
  }
}

interface CloudinaryRawUploadResponse {
  secure_url?: unknown;
  public_id?: unknown;
  resource_type?: unknown;
  format?: unknown;
  bytes?: unknown;
}

function isAbortOrCancelError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (axios.isCancel(error)) return true;
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; name?: unknown };
  return err.code === 'ERR_CANCELED' || err.name === 'CanceledError' || err.name === 'AbortError';
}

function extractSafeErrorMessage(error: unknown, fallback: string): { message: string; statusCode?: number } {
  if (!error || typeof error !== 'object') {
    return { message: fallback };
  }
  const err = error as {
    message?: unknown;
    response?: {
      status?: unknown;
      data?: {
        error?: { message?: unknown };
        message?: unknown;
      };
    };
  };

  const statusCode = typeof err.response?.status === 'number' ? err.response.status : undefined;
  const nestedMsg = err.response?.data?.error?.message;
  if (typeof nestedMsg === 'string' && nestedMsg.trim()) {
    return { message: nestedMsg.trim(), statusCode };
  }
  const directMsg = err.response?.data?.message;
  if (typeof directMsg === 'string' && directMsg.trim()) {
    return { message: directMsg.trim(), statusCode };
  }
  if (typeof err.message === 'string' && err.message.trim() && !statusCode) {
    return { message: err.message.trim() };
  }
  return { message: fallback, statusCode };
}

function throwMappedUploadError(
  error: unknown,
  stage: MediaUploadStage,
  fallbackMessage: string,
  fallbackCode: string,
  signal?: AbortSignal,
): never {
  if (error instanceof DestinationMediaUploadError) {
    throw error;
  }
  if (isAbortOrCancelError(error, signal)) {
    throw new DestinationMediaUploadError({
      message: 'Media upload was cancelled.',
      stage,
      code: 'UPLOAD_CANCELLED',
      isCancelled: true,
    });
  }
  const { message, statusCode } = extractSafeErrorMessage(error, fallbackMessage);
  throw new DestinationMediaUploadError({
    message,
    stage,
    code: fallbackCode,
    statusCode,
  });
}

function assertSafeCloudinaryUploadUrl(
  uploadUrl: string,
  cloudName: string,
  resourceType: 'image' | 'video',
): void {
  let parsed: URL;
  try {
    parsed = new URL(uploadUrl);
  } catch {
    throw new DestinationMediaUploadError({
      message: 'Invalid upload target URL returned by server.',
      stage: 'sign',
      code: 'INVALID_SIGNED_RESPONSE',
    });
  }

  const expectedPrefix = `/v1_1/${cloudName}/${resourceType}/upload`;
  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname.toLowerCase() !== 'api.cloudinary.com' ||
    parsed.pathname !== expectedPrefix
  ) {
    throw new DestinationMediaUploadError({
      message: 'Upload URL does not match expected Cloudinary upload endpoint.',
      stage: 'sign',
      code: 'INVALID_SIGNED_RESPONSE',
    });
  }
}

/**
 * Request short-lived server-signed Cloudinary upload parameters (or detect local fallback mode).
 */
export async function signDestinationMediaUpload(
  destinationId: string,
  payload: SignDestinationMediaUploadInput,
  options?: { signal?: AbortSignal },
): Promise<SignedDestinationMediaUploadResponse> {
  if (!destinationId.trim()) {
    throw new DestinationMediaUploadError({
      message: 'Destination ID is required before signing upload.',
      stage: 'sign',
      code: 'INVALID_DESTINATION_ID',
    });
  }

  if (options?.signal?.aborted) {
    throw new DestinationMediaUploadError({
      message: 'Media upload was cancelled.',
      stage: 'sign',
      code: 'UPLOAD_CANCELLED',
      isCancelled: true,
    });
  }

  const validatedRequest = signDestinationMediaUploadSchema.safeParse(payload);
  if (!validatedRequest.success) {
    throw new DestinationMediaUploadError({
      message: validatedRequest.error.issues[0]?.message || 'Invalid signed-upload request.',
      stage: 'sign',
      code: 'INVALID_SIGN_REQUEST',
    });
  }

  try {
    const response = await adminApiClient.post<SingleResponse<SignedDestinationMediaUploadResponse>>(
      `/destinations/${destinationId}/media/sign-upload`,
      validatedRequest.data,
      { signal: options?.signal },
    );

    const parsed = signedDestinationMediaUploadResponseSchema.safeParse(response.data?.data);
    if (!parsed.success) {
      throw new DestinationMediaUploadError({
        message: 'Server returned an invalid or incomplete signed upload payload.',
        stage: 'sign',
        code: 'INVALID_SIGNED_RESPONSE',
      });
    }

    if (parsed.data.directUploadAvailable) {
      if (parsed.data.folder !== `aurevia/destinations/${destinationId}`) {
        throw new DestinationMediaUploadError({
          message: 'Signed upload folder scope does not match the target destination.',
          stage: 'sign',
          code: 'INVALID_SIGNED_RESPONSE',
        });
      }
      assertSafeCloudinaryUploadUrl(
        parsed.data.uploadUrl,
        parsed.data.cloudName,
        parsed.data.resourceType,
      );
    }

    return parsed.data;
  } catch (error) {
    return throwMappedUploadError(
      error,
      'sign',
      'Failed to obtain signed upload authorization.',
      'SIGN_UPLOAD_FAILED',
      options?.signal,
    );
  }
}

/**
 * Upload a local file directly to Cloudinary using only the server-signed parameters.
 * Does NOT send Admin JWTs, cookies, credentials, or client-invented folder/publicId values.
 */
export async function uploadFileDirectToCloudinary(
  file: File,
  signedParams: DirectCloudinarySignedParams,
  options?: {
    onProgress?: (progress: DirectMediaUploadProgress) => void;
    signal?: AbortSignal;
  },
): Promise<DirectCloudinaryUploadResult> {
  if (options?.signal?.aborted) {
    throw new DestinationMediaUploadError({
      message: 'Media upload was cancelled.',
      stage: 'cloudinary',
      code: 'UPLOAD_CANCELLED',
      isCancelled: true,
    });
  }

  assertSafeCloudinaryUploadUrl(
    signedParams.uploadUrl,
    signedParams.cloudName,
    signedParams.resourceType,
  );

  // Send only the exact server-signed parameters required by Cloudinary signature verification
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signedParams.apiKey);
  formData.append('timestamp', String(signedParams.timestamp));
  formData.append('signature', signedParams.signature);
  formData.append('folder', signedParams.folder);
  formData.append('public_id', signedParams.publicId);
  if (signedParams.allowedFormats) {
    formData.append('allowed_formats', signedParams.allowedFormats);
  }

  try {
    const response = await cloudinaryUploadClient.post<CloudinaryRawUploadResponse>(
      signedParams.uploadUrl,
      formData,
      {
        withCredentials: false,
        signal: options?.signal,
        onUploadProgress: (progressEvent) => {
          if (!options?.onProgress) return;
          const totalBytes = progressEvent.total && progressEvent.total > 0 ? progressEvent.total : file.size;
          const loadedBytes = progressEvent.loaded;
          const percentage =
            totalBytes > 0 ? Math.min(100, Math.round((loadedBytes * 100) / totalBytes)) : 0;
          options.onProgress({
            stage: 'cloudinary',
            loadedBytes,
            totalBytes,
            percentage,
          });
        },
      },
    );

    const raw = response.data;
    const secureUrl = typeof raw?.secure_url === 'string' ? raw.secure_url.trim() : '';
    const publicId = typeof raw?.public_id === 'string' ? raw.public_id.trim() : '';
    const resourceType =
      raw?.resource_type === 'image' || raw?.resource_type === 'video' ? raw.resource_type : null;

    if (!secureUrl || !publicId || !resourceType) {
      throw new DestinationMediaUploadError({
        message: 'Cloudinary returned an incomplete upload response.',
        stage: 'cloudinary',
        code: 'INVALID_CLOUDINARY_RESPONSE',
      });
    }

    if (
      resourceType !== signedParams.resourceType ||
      !publicId.startsWith(`${signedParams.folder}/`)
    ) {
      throw new DestinationMediaUploadError({
        message: 'Uploaded asset metadata did not match signed destination scope.',
        stage: 'cloudinary',
        code: 'INVALID_CLOUDINARY_RESPONSE',
      });
    }

    const rawFormat = typeof raw?.format === 'string' ? raw.format.trim().toLowerCase() : undefined;
    const format =
      rawFormat && (DESTINATION_MEDIA_ALLOWED_FORMATS as readonly string[]).includes(rawFormat)
        ? (rawFormat as DestinationMediaFormat)
        : undefined;
    const bytes =
      typeof raw?.bytes === 'number' && Number.isInteger(raw.bytes) && raw.bytes > 0
        ? raw.bytes
        : undefined;

    return {
      url: secureUrl,
      providerId: `${resourceType}:${publicId}`,
      type: resourceType,
      format,
      bytes,
    };
  } catch (error) {
    return throwMappedUploadError(
      error,
      'cloudinary',
      'Direct upload to cloud media storage failed.',
      'CLOUDINARY_UPLOAD_FAILED',
      options?.signal,
    );
  }
}

/**
 * Register and verify a directly uploaded Cloudinary asset with the Aurevia backend.
 * Returns the backend-confirmed IMedia record.
 */
export async function finalizeDestinationMedia(
  destinationId: string,
  payload: FinalizeDestinationMediaInput,
  options?: { signal?: AbortSignal },
): Promise<IMedia> {
  if (options?.signal?.aborted) {
    throw new DestinationMediaUploadError({
      message: 'Media upload was cancelled.',
      stage: 'finalize',
      code: 'UPLOAD_CANCELLED',
      isCancelled: true,
    });
  }

  const parsedPayload = finalizeDestinationMediaSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new DestinationMediaUploadError({
      message: parsedPayload.error.issues[0]?.message || 'Invalid media finalization payload.',
      stage: 'finalize',
      code: 'INVALID_FINALIZE_PAYLOAD',
    });
  }

  try {
    const response = await adminApiClient.post<SingleResponse<IMedia>>(
      `/destinations/${destinationId}/media/finalize`,
      parsedPayload.data,
      { signal: options?.signal },
    );
    return normalizeMediaItem(response.data.data);
  } catch (error) {
    return throwMappedUploadError(
      error,
      'finalize',
      'Failed to verify and attach uploaded media asset.',
      'FINALIZE_MEDIA_FAILED',
      options?.signal,
    );
  }
}

/**
 * Orchestrate the single-file direct upload workflow:
 * 1. Validate local file via shared @aurevia/validation contract.
 * 2. Request signed authorization from backend.
 * 3. Return `fallback_required` when direct upload is disabled in local dev.
 * 4. Upload file directly to Cloudinary with typed progress & cancellation.
 * 5. Finalize via backend so server verifies Cloudinary asset before returning IMedia.
 */
export async function uploadDestinationMediaDirect(params: {
  destinationId: string;
  file: File;
  alt?: string;
  isPrimary?: boolean;
  onProgress?: (progress: DirectMediaUploadProgress) => void;
  signal?: AbortSignal;
}): Promise<DirectUploadWorkflowResult> {
  const { destinationId, file, alt = '', isPrimary = false, onProgress, signal } = params;

  const fileCheck = validateDestinationMediaFile({
    name: file.name,
    mimetype: file.type || undefined,
    size: file.size,
  });
  if (!fileCheck.valid) {
    throw new DestinationMediaUploadError({
      message: fileCheck.message,
      stage: 'validate',
      code: fileCheck.code,
    });
  }

  if (signal?.aborted) {
    throw new DestinationMediaUploadError({
      message: 'Media upload was cancelled.',
      stage: 'sign',
      code: 'UPLOAD_CANCELLED',
      isCancelled: true,
    });
  }

  const normalizedMime = file.type.trim().toLowerCase();
  const signPayload: SignDestinationMediaUploadInput = {
    resourceType: fileCheck.resourceType,
    filename: file.name,
    ...(normalizedMime ? { mimetype: normalizedMime as SignDestinationMediaUploadInput['mimetype'] } : {}),
    bytes: file.size,
  };

  const signed = await signDestinationMediaUpload(destinationId, signPayload, { signal });
  if (!signed.directUploadAvailable) {
    return {
      status: 'fallback_required',
      reason: signed.message,
    };
  }

  const uploaded = await uploadFileDirectToCloudinary(file, signed, {
    onProgress,
    signal,
  });

  const media = await finalizeDestinationMedia(
    destinationId,
    {
      url: uploaded.url,
      providerId: uploaded.providerId,
      type: uploaded.type,
      ...(uploaded.format ? { format: uploaded.format } : {}),
      ...(uploaded.bytes ? { bytes: uploaded.bytes } : {}),
      alt,
      isPrimary,
    },
    { signal },
  );

  onProgress?.({
    stage: 'finalize',
    loadedBytes: file.size,
    totalBytes: file.size,
    percentage: 100,
  });

  return {
    status: 'uploaded',
    media,
  };
}
