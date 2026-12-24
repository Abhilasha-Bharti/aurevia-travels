import multer from 'multer';
import type { Request, Response, NextFunction } from 'express';
import {
  DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  DESTINATION_MEDIA_MAX_BATCH_FILES,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  getDestinationMediaExtension,
  resolveDestinationMediaType,
} from '@aurevia/validation';
import { ValidationError } from '../errors/index.js';

// Memory storage — Destination cloud staging uploads will migrate to direct signed Cloudinary
// uploads in Admin so heavy media bypasses Node RAM; local dev uses buffered disk persistence.
const storage = multer.memoryStorage();

export const MAX_IMAGE_SIZE = DESTINATION_MEDIA_MAX_IMAGE_BYTES; // 10 MiB
export const MAX_VIDEO_SIZE = DESTINATION_MEDIA_MAX_VIDEO_BYTES; // 100 MiB
export const MAX_BATCH_SIZE = DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES; // 120 MiB
export const MAX_BATCH_FILES = DESTINATION_MEDIA_MAX_BATCH_FILES; // 10 files

// Legacy Hotel & Place image limit preserved (unrelated to Destination Phase 2 limits)
const LEGACY_HOTEL_PLACE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
const LEGACY_HOTEL_PLACE_IMAGE_MAX_MIB = 15;

const ALLOWED_MP4_BRANDS = new Set([
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'm4v ',
  'M4V ',
  'avc1',
  'hvc1',
  'dash',
  'msnv',
  'f4v ',
]);

const AVIF_BRANDS = new Set(['avif', 'avis']);
const HEIF_CONTAINER_BRANDS = new Set(['mif1', 'miaf']);

function createFileFilter(options: { allowVideo: boolean }): multer.Options['fileFilter'] {
  return (_req, file, cb) => {
    const ext = getDestinationMediaExtension(file.originalname || '');
    const mime = file.mimetype?.trim().toLowerCase() || '';

    if (!ext || !mime) {
      cb(
        new ValidationError('Validation failed', [
          {
            field: file.fieldname || 'file',
            message: 'Both MIME type and valid file extension are required.',
          },
        ]),
      );
      return;
    }

    const mediaType = resolveDestinationMediaType({
      mimetype: mime,
      filename: file.originalname,
    });

    if (!mediaType || (!options.allowVideo && mediaType !== 'image')) {
      cb(
        new ValidationError('Validation failed', [
          {
            field: file.fieldname || 'file',
            message: options.allowVideo
              ? `Unsupported or mismatched file format ("${mime}", "${ext}"). Allowed images: JPG, PNG, WebP, AVIF. Allowed videos: MP4, WebM.`
              : `Unsupported or mismatched image format ("${mime}", "${ext}"). Allowed images: JPG, PNG, WebP, AVIF.`,
          },
        ]),
      );
      return;
    }

    cb(null, true);
  };
}

/**
 * Destination media Multer middleware (images <= 10 MiB, videos <= 100 MiB, up to 10 files).
 */
export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE,
    files: MAX_BATCH_FILES,
  },
  fileFilter: createFileFilter({ allowVideo: true }),
});

/**
 * Legacy single-image Multer middleware preserved for Hotel & Place routes (<= 15 MiB image only).
 */
export const uploadImage = multer({
  storage,
  limits: {
    fileSize: LEGACY_HOTEL_PLACE_IMAGE_MAX_BYTES,
    files: 1,
  },
  fileFilter: createFileFilter({ allowVideo: false }),
});

/**
 * Validates file signature (magic bytes) strictly against claimed MIME type and extension.
 *
 * Limitations (no external binary decoders/ffprobe installed):
 * - AVIF/MP4 validate ISO BMFF `ftyp` box framing and compatible brands, not deep codec frames.
 * - WebM validates EBML header magic bytes plus DocType `'webm'` header token.
 */
export function checkFileSignature(buffer: Buffer, mimetype: string, ext: string): boolean {
  if (!buffer || buffer.length === 0) return false;

  const mime = mimetype.trim().toLowerCase();
  const normExt = ext.trim().toLowerCase();

  // Enforce strict MIME <-> extension agreement before inspecting bytes
  if (!resolveDestinationMediaType({ mimetype: mime, filename: `file${normExt}` })) {
    return false;
  }

  // JPEG: FF D8 FF
  if (mime === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mime === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  // WebP: RIFF .... WEBP
  if (mime === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }

  // AVIF: ISO BMFF `ftyp` box with `avif`/`avis` major brand or `mif1`/`miaf` + compatible `avif`/`avis`
  if (mime === 'image/avif') {
    if (buffer.length < 12) return false;
    const boxSize = buffer.readUInt32BE(0);
    if (boxSize < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') {
      return false;
    }

    const majorBrand = buffer.toString('ascii', 8, 12);
    if (AVIF_BRANDS.has(majorBrand)) {
      return true;
    }

    if (!HEIF_CONTAINER_BRANDS.has(majorBrand)) {
      return false;
    }

    const scanLimit = Math.min(boxSize, buffer.length, 128);
    for (let offset = 16; offset + 4 <= scanLimit; offset += 4) {
      const compatBrand = buffer.toString('ascii', offset, offset + 4);
      if (AVIF_BRANDS.has(compatBrand)) {
        return true;
      }
    }
    return false;
  }

  // MP4: ISO BMFF `ftyp` box with recognized MP4 major or compatible brand (excluding QuickTime/HEIF/AVIF)
  if (mime === 'video/mp4') {
    if (buffer.length < 12) return false;
    const boxSize = buffer.readUInt32BE(0);
    if (boxSize < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') {
      return false;
    }

    const majorBrand = buffer.toString('ascii', 8, 12);
    if (ALLOWED_MP4_BRANDS.has(majorBrand)) {
      return true;
    }

    // Reject QuickTime ('qt  ') masquerading as MP4 unless explicit MP4 compatible brand present
    const scanLimit = Math.min(boxSize, buffer.length, 128);
    for (let offset = 16; offset + 4 <= scanLimit; offset += 4) {
      const compatBrand = buffer.toString('ascii', offset, offset + 4);
      if (ALLOWED_MP4_BRANDS.has(compatBrand)) {
        return true;
      }
    }
    return false;
  }

  // WebM: EBML magic bytes 1A 45 DF A3 + `'webm'` DocType header
  if (mime === 'video/webm') {
    if (buffer.length < 12) return false;
    const isEbml =
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3;
    if (!isEbml) return false;

    const headerSlice = buffer.subarray(4, Math.min(buffer.length, 128)).toString('latin1').toLowerCase();
    return headerSlice.includes('webm');
  }

  return false;
}

function buildUploadedFilesValidator(options: {
  maxImageBytes: number;
  maxImageMiB: number;
  maxVideoBytes: number;
  maxVideoMiB: number;
  maxBatchBytes: number;
  maxBatchMiB: number;
  maxFiles: number;
}) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const files: Express.Multer.File[] = req.files
      ? Array.isArray(req.files)
        ? req.files
        : Object.values(req.files).flat()
      : req.file
        ? [req.file]
        : [];

    if (files.length === 0) {
      return next();
    }

    if (files.length > options.maxFiles) {
      return next(
        new ValidationError('Upload validation failed', [
          {
            field: 'files',
            message: `Maximum ${options.maxFiles} files allowed per batch.`,
          },
        ]),
      );
    }

    let totalBytes = 0;
    const errors: { field: string; message: string }[] = [];

    for (const file of files) {
      const byteLength = file.size || file.buffer?.length || 0;
      totalBytes += byteLength;
      const ext = getDestinationMediaExtension(file.originalname || '');
      const mime = file.mimetype?.trim().toLowerCase() || '';
      const mediaType = resolveDestinationMediaType({
        mimetype: mime,
        filename: file.originalname,
      });

      if (!mediaType) {
        errors.push({
          field: file.originalname || 'file',
          message: `Unsupported or mismatched file format for "${file.originalname}".`,
        });
        continue;
      }

      if (byteLength <= 0) {
        errors.push({
          field: file.originalname || 'file',
          message: `File "${file.originalname}" is empty.`,
        });
        continue;
      }

      const isImage = (DESTINATION_MEDIA_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
      if (isImage && byteLength > options.maxImageBytes) {
        errors.push({
          field: file.originalname,
          message: `Image "${file.originalname}" exceeds maximum allowed size of ${options.maxImageMiB} MB.`,
        });
      }

      if (!isImage && byteLength > options.maxVideoBytes) {
        errors.push({
          field: file.originalname,
          message: `Video "${file.originalname}" exceeds maximum allowed size of ${options.maxVideoMiB} MB.`,
        });
      }

      if (!file.buffer || !checkFileSignature(file.buffer, mime, ext)) {
        errors.push({
          field: file.originalname,
          message: `File content signature does not match claimed format for "${file.originalname}".`,
        });
      }
    }

    if (totalBytes > options.maxBatchBytes) {
      errors.push({
        field: 'files',
        message: `Total batch upload size (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceeds maximum aggregate limit of ${options.maxBatchMiB} MB per request.`,
      });
    }

    if (errors.length > 0) {
      return next(new ValidationError('Upload validation failed', errors));
    }

    next();
  };
}

/**
 * Destination post-Multer validation middleware (10 MiB image, 100 MiB video, 120 MiB aggregate).
 */
export const validateDestinationUploadedFiles = buildUploadedFilesValidator({
  maxImageBytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  maxImageMiB: DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  maxVideoBytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  maxVideoMiB: DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  maxBatchBytes: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  maxBatchMiB: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  maxFiles: DESTINATION_MEDIA_MAX_BATCH_FILES,
});

/**
 * Legacy Hotel & Place post-Multer validation middleware (preserves 15 MiB image limit).
 */
export const validateUploadedFiles = buildUploadedFilesValidator({
  maxImageBytes: LEGACY_HOTEL_PLACE_IMAGE_MAX_BYTES,
  maxImageMiB: LEGACY_HOTEL_PLACE_IMAGE_MAX_MIB,
  maxVideoBytes: MAX_VIDEO_SIZE,
  maxVideoMiB: DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  maxBatchBytes: MAX_BATCH_SIZE,
  maxBatchMiB: DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  maxFiles: MAX_BATCH_FILES,
});
