// ─── Destination Media Constants & Validation Helpers ────────
// Single source of truth consumed by @aurevia/server and @aurevia/admin.
//
// Byte Unit Convention:
// Uses binary MiB (1 MiB = 1024 * 1024 = 1,048,576 bytes), aligning with
// Multer's byte-based `limits.fileSize` and browser `File.size` units.
// ─────────────────────────────────────────────────────────────

export const BYTES_PER_MIB = 1024 * 1024;

export const DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB = 10;
export const DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB = 100;
export const DESTINATION_MEDIA_MAX_BATCH_FILES = 10;
export const DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB = 120;

export const DESTINATION_MEDIA_MAX_IMAGE_BYTES =
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB * BYTES_PER_MIB; // 10,485,760 bytes
export const DESTINATION_MEDIA_MAX_VIDEO_BYTES =
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB * BYTES_PER_MIB; // 104,857,600 bytes
export const DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES =
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB * BYTES_PER_MIB; // 125,829,120 bytes

export const DESTINATION_MEDIA_MAX_ALT_LENGTH = 300;
export const DESTINATION_MEDIA_MAX_FILENAME_LENGTH = 255;

export const DESTINATION_MEDIA_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const DESTINATION_MEDIA_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
] as const;

export const DESTINATION_MEDIA_ALLOWED_MIME_TYPES = [
  ...DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  ...DESTINATION_MEDIA_VIDEO_MIME_TYPES,
] as const;

export const DESTINATION_MEDIA_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
] as const;

export const DESTINATION_MEDIA_VIDEO_EXTENSIONS = ['.mp4', '.webm'] as const;

export const DESTINATION_MEDIA_ALLOWED_EXTENSIONS = [
  ...DESTINATION_MEDIA_IMAGE_EXTENSIONS,
  ...DESTINATION_MEDIA_VIDEO_EXTENSIONS,
] as const;

export const DESTINATION_MEDIA_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'avif'] as const;
export const DESTINATION_MEDIA_VIDEO_FORMATS = ['mp4', 'webm'] as const;
export const DESTINATION_MEDIA_ALLOWED_FORMATS = [
  ...DESTINATION_MEDIA_IMAGE_FORMATS,
  ...DESTINATION_MEDIA_VIDEO_FORMATS,
] as const;

export type DestinationMediaImageMimeType = (typeof DESTINATION_MEDIA_IMAGE_MIME_TYPES)[number];
export type DestinationMediaVideoMimeType = (typeof DESTINATION_MEDIA_VIDEO_MIME_TYPES)[number];
export type DestinationMediaMimeType = (typeof DESTINATION_MEDIA_ALLOWED_MIME_TYPES)[number];

export type DestinationMediaImageExtension = (typeof DESTINATION_MEDIA_IMAGE_EXTENSIONS)[number];
export type DestinationMediaVideoExtension = (typeof DESTINATION_MEDIA_VIDEO_EXTENSIONS)[number];
export type DestinationMediaExtension = (typeof DESTINATION_MEDIA_ALLOWED_EXTENSIONS)[number];

export type DestinationMediaFormat = (typeof DESTINATION_MEDIA_ALLOWED_FORMATS)[number];
export type DestinationMediaResourceType = 'image' | 'video';

export const DESTINATION_MEDIA_MIME_TO_EXTENSIONS: Record<
  DestinationMediaMimeType,
  readonly DestinationMediaExtension[]
> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/avif': ['.avif'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
} as const;

export const DESTINATION_MEDIA_ACCEPT_ATTRIBUTE =
  DESTINATION_MEDIA_ALLOWED_MIME_TYPES.join(',');

export const DESTINATION_MEDIA_LIMITS = {
  bytesPerMiB: BYTES_PER_MIB,
  maxImageSizeMiB: DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  maxVideoSizeMiB: DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  maxBatchFiles: DESTINATION_MEDIA_MAX_BATCH_FILES,
  maxAggregateBatchSizeMiB: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  maxImageBytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  maxVideoBytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  maxAggregateBatchBytes: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  maxAltLength: DESTINATION_MEDIA_MAX_ALT_LENGTH,
  maxFilenameLength: DESTINATION_MEDIA_MAX_FILENAME_LENGTH,
  imageMimeTypes: DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  videoMimeTypes: DESTINATION_MEDIA_VIDEO_MIME_TYPES,
  allowedMimeTypes: DESTINATION_MEDIA_ALLOWED_MIME_TYPES,
  imageExtensions: DESTINATION_MEDIA_IMAGE_EXTENSIONS,
  videoExtensions: DESTINATION_MEDIA_VIDEO_EXTENSIONS,
  allowedExtensions: DESTINATION_MEDIA_ALLOWED_EXTENSIONS,
  imageFormats: DESTINATION_MEDIA_IMAGE_FORMATS,
  videoFormats: DESTINATION_MEDIA_VIDEO_FORMATS,
  allowedFormats: DESTINATION_MEDIA_ALLOWED_FORMATS,
  acceptAttribute: DESTINATION_MEDIA_ACCEPT_ATTRIBUTE,
} as const;

export interface DestinationMediaFileDescriptor {
  name?: string;
  mimetype?: string;
  size: number;
}

export type DestinationMediaFileValidationResult =
  | {
      valid: true;
      resourceType: DestinationMediaResourceType;
      extension: DestinationMediaExtension | '';
    }
  | {
      valid: false;
      code: 'INVALID_FORMAT' | 'FILE_TOO_LARGE' | 'EMPTY_FILE';
      message: string;
    };

export interface DestinationMediaBatchValidationResult {
  valid: boolean;
  totalFiles: number;
  totalBytes: number;
  errors: Array<{
    code: 'EMPTY_BATCH' | 'TOO_MANY_FILES' | 'BATCH_TOO_LARGE' | 'INVALID_FORMAT' | 'FILE_TOO_LARGE' | 'EMPTY_FILE';
    filename?: string;
    message: string;
  }>;
}

/**
 * Extract a lowercase dot-prefixed file extension (e.g. `.jpg`), or `""` if none exists.
 */
export function getDestinationMediaExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(lastDot).toLowerCase();
}

export function isAllowedDestinationMediaMimeType(
  mimetype: string,
): mimetype is DestinationMediaMimeType {
  return (DESTINATION_MEDIA_ALLOWED_MIME_TYPES as readonly string[]).includes(
    mimetype.trim().toLowerCase(),
  );
}

export function isAllowedDestinationMediaExtension(
  ext: string,
): ext is DestinationMediaExtension {
  return (DESTINATION_MEDIA_ALLOWED_EXTENSIONS as readonly string[]).includes(
    ext.trim().toLowerCase(),
  );
}

/**
 * Resolve media resource type ('image' | 'video') using strict MIME and extension matching.
 * When both MIME type and file extension are present, both must be supported and belong
 * to the same media format mapping.
 */
export function resolveDestinationMediaType(input: {
  mimetype?: string;
  filename?: string;
}): DestinationMediaResourceType | null {
  const normalizedMime = input.mimetype?.trim().toLowerCase() ?? '';
  const ext = input.filename ? getDestinationMediaExtension(input.filename) : '';

  if (!normalizedMime && !ext) {
    return null;
  }

  if (normalizedMime && !isAllowedDestinationMediaMimeType(normalizedMime)) {
    return null;
  }

  if (ext && !isAllowedDestinationMediaExtension(ext)) {
    return null;
  }

  if (normalizedMime && ext) {
    const allowedExtsForMime = DESTINATION_MEDIA_MIME_TO_EXTENSIONS[normalizedMime as DestinationMediaMimeType];
    if (!allowedExtsForMime.includes(ext as DestinationMediaExtension)) {
      return null;
    }
  }

  if (normalizedMime) {
    return (DESTINATION_MEDIA_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedMime)
      ? 'image'
      : 'video';
  }

  return (DESTINATION_MEDIA_IMAGE_EXTENSIONS as readonly string[]).includes(ext)
    ? 'image'
    : 'video';
}

/**
 * Validate a single Destination photo/video file descriptor against shared format and byte caps.
 */
export function validateDestinationMediaFile(
  file: DestinationMediaFileDescriptor,
): DestinationMediaFileValidationResult {
  const label = file.name?.trim() || 'file';
  const ext = file.name ? getDestinationMediaExtension(file.name) : '';
  const resourceType = resolveDestinationMediaType({
    mimetype: file.mimetype,
    filename: file.name,
  });

  if (!resourceType) {
    return {
      valid: false,
      code: 'INVALID_FORMAT',
      message: `"${label}": Unsupported format. Allowed images: JPG, PNG, WebP, AVIF. Allowed videos: MP4, WebM.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      code: 'EMPTY_FILE',
      message: `"${label}": File must be non-empty (greater than 0 bytes).`,
    };
  }

  const maxBytes =
    resourceType === 'image' ? DESTINATION_MEDIA_MAX_IMAGE_BYTES : DESTINATION_MEDIA_MAX_VIDEO_BYTES;
  const maxMiB =
    resourceType === 'image' ? DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB : DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB;
  const kindLabel = resourceType === 'image' ? 'image' : 'video';

  if (file.size > maxBytes) {
    return {
      valid: false,
      code: 'FILE_TOO_LARGE',
      message: `"${label}": Exceeds ${kindLabel} limit of ${maxMiB} MB (${maxBytes.toLocaleString('en-US')} bytes).`,
    };
  }

  return {
    valid: true,
    resourceType,
    extension: ext as DestinationMediaExtension | '',
  };
}

/**
 * Validate a batch of Destination media files against batch file count (10),
 * individual file constraints, and aggregate batch size (120 MiB).
 */
export function validateDestinationMediaBatch(
  files: readonly DestinationMediaFileDescriptor[],
  options: { existingQueuedCount?: number; existingQueuedBytes?: number } = {},
): DestinationMediaBatchValidationResult {
  const existingCount = options.existingQueuedCount ?? 0;
  const existingBytes = options.existingQueuedBytes ?? 0;
  const errors: DestinationMediaBatchValidationResult['errors'] = [];

  if (files.length === 0 && existingCount === 0) {
    errors.push({
      code: 'EMPTY_BATCH',
      message: 'At least one photo or video file is required.',
    });
    return { valid: false, totalFiles: 0, totalBytes: 0, errors };
  }

  const totalFiles = existingCount + files.length;
  if (totalFiles > DESTINATION_MEDIA_MAX_BATCH_FILES) {
    errors.push({
      code: 'TOO_MANY_FILES',
      message: `Maximum ${DESTINATION_MEDIA_MAX_BATCH_FILES} files can be uploaded in a single batch.`,
    });
  }

  let incomingBytes = 0;
  for (const file of files) {
    if (Number.isFinite(file.size) && file.size > 0) {
      incomingBytes += file.size;
    }
    const fileResult = validateDestinationMediaFile(file);
    if (!fileResult.valid) {
      errors.push({
        code: fileResult.code,
        filename: file.name,
        message: fileResult.message,
      });
    }
  }

  const totalBytes = existingBytes + incomingBytes;
  if (totalBytes > DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES) {
    const totalMiB = (totalBytes / BYTES_PER_MIB).toFixed(1);
    errors.push({
      code: 'BATCH_TOO_LARGE',
      message: `Total batch upload size (${totalMiB} MB) exceeds maximum aggregate limit of ${DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB} MB per batch.`,
    });
  }

  return {
    valid: errors.length === 0,
    totalFiles,
    totalBytes,
    errors,
  };
}
