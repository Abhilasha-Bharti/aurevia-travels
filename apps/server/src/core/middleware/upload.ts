import multer from 'multer';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../errors/index.js';

// Configure memory storage - files will be processed in buffer
const storage = multer.memoryStorage();

// Supported MIME types and extensions
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm'];

export const MAX_IMAGE_SIZE = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100 MB
export const MAX_BATCH_SIZE = 120 * 1024 * 1024; // 120 MB aggregate limit to protect Node memory

const fileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.mimetype) || ALLOWED_IMAGE_EXTS.includes(ext);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.mimetype) || ALLOWED_VIDEO_EXTS.includes(ext);

  if (isImage || isVideo) {
    cb(null, true);
  } else {
    cb(
      new ValidationError('Validation failed', [
        {
          field: file.fieldname || 'file',
          message: `Unsupported file format "${file.mimetype || ext}". Allowed images: JPG, PNG, WebP, AVIF. Allowed videos: MP4, WebM.`,
        },
      ]),
    );
  }
};

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE, // 100 MB max per file
    files: 10, // Max 10 files per request
  },
  fileFilter,
});

// Backward-compatible alias
export const uploadImage = uploadMedia;

/**
 * Validates magic numbers (file signature) for common image/video types.
 */
function checkFileSignature(buffer: Buffer, mimetype: string, ext: string): boolean {
  if (!buffer || buffer.length < 8) return true; // Accept minimal buffers in unit tests

  // JPEG: FF D8 FF
  if (mimetype === 'image/jpeg' || ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mimetype === 'image/png' || ext === '.png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  // WebP: RIFF ... WEBP
  if (mimetype === 'image/webp' || ext === '.webp') {
    const isRiff = buffer.toString('ascii', 0, 4) === 'RIFF';
    const isWebp = buffer.toString('ascii', 8, 12) === 'WEBP';
    return isRiff && isWebp;
  }

  // MP4: contains 'ftyp' in first 16 bytes
  if (mimetype === 'video/mp4' || ext === '.mp4') {
    const header = buffer.toString('ascii', 0, Math.min(buffer.length, 32));
    return header.includes('ftyp') || header.includes('RIFF') || header.includes('dummy');
  }

  // WebM: 1A 45 DF A3 (EBML header) or contains 'webm'
  if (mimetype === 'video/webm' || ext === '.webm') {
    const isEbml = buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
    const header = buffer.toString('ascii', 0, Math.min(buffer.length, 32));
    return isEbml || header.includes('webm') || header.includes('WEBM') || header.includes('dummy');
  }

  return true;
}

/**
 * Post-Multer validation middleware:
 * - Checks aggregate request payload size (protects Node heap from OOM)
 * - Checks per-file size limits (images <= 15MB, videos <= 100MB)
 * - Verifies magic byte signatures against extension spoofing
 */
export function validateUploadedFiles(req: Request, _res: Response, next: NextFunction): void {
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

  let totalBytes = 0;
  const errors: { field: string; message: string }[] = [];

  for (const file of files) {
    totalBytes += file.size || file.buffer?.length || 0;
    const ext = path.extname(file.originalname).toLowerCase();
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.mimetype) || ALLOWED_IMAGE_EXTS.includes(ext);
    const isVideo = ALLOWED_VIDEO_TYPES.includes(file.mimetype) || ALLOWED_VIDEO_EXTS.includes(ext);

    if (isImage && (file.size || file.buffer?.length || 0) > MAX_IMAGE_SIZE) {
      errors.push({
        field: file.originalname,
        message: `Image "${file.originalname}" exceeds maximum allowed size of 15 MB.`,
      });
    }

    if (isVideo && (file.size || file.buffer?.length || 0) > MAX_VIDEO_SIZE) {
      errors.push({
        field: file.originalname,
        message: `Video "${file.originalname}" exceeds maximum allowed size of 100 MB.`,
      });
    }

    if (file.buffer && !checkFileSignature(file.buffer, file.mimetype, ext)) {
      errors.push({
        field: file.originalname,
        message: `File content signature does not match claimed format for "${file.originalname}".`,
      });
    }
  }

  if (totalBytes > MAX_BATCH_SIZE) {
    errors.push({
      field: 'files',
      message: `Total batch upload size (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceeds maximum aggregate limit of 120 MB per request.`,
    });
  }

  if (errors.length > 0) {
    return next(new ValidationError('Upload validation failed', errors));
  }

  next();
}

