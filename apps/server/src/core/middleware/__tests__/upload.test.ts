import { describe, it, expect, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import {
  BYTES_PER_MIB,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
} from '@aurevia/validation';
import {
  MAX_BATCH_FILES,
  MAX_BATCH_SIZE,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  checkFileSignature,
  validateDestinationUploadedFiles,
  validateUploadedFiles,
} from '../upload.js';
import { ValidationError } from '../../errors/index.js';

function makeAvifBuffer(majorBrand = 'avif', compatBrands: string[] = []): Buffer {
  const boxSize = 16 + compatBrands.length * 4;
  const buf = Buffer.alloc(boxSize);
  buf.writeUInt32BE(boxSize, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write(majorBrand, 8, 'ascii');
  buf.writeUInt32BE(0, 12); // minor version
  compatBrands.forEach((brand, idx) => {
    buf.write(brand, 16 + idx * 4, 'ascii');
  });
  return buf;
}

function makeMp4Buffer(majorBrand = 'isom', compatBrands: string[] = ['iso2', 'mp41']): Buffer {
  const boxSize = 16 + compatBrands.length * 4;
  const buf = Buffer.alloc(boxSize);
  buf.writeUInt32BE(boxSize, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write(majorBrand, 8, 'ascii');
  buf.writeUInt32BE(512, 12);
  compatBrands.forEach((brand, idx) => {
    buf.write(brand, 16 + idx * 4, 'ascii');
  });
  return buf;
}

function makeWebmBuffer(docType = 'webm'): Buffer {
  const header = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84]);
  return Buffer.concat([header, Buffer.from(docType, 'ascii')]);
}

function makeWebpBuffer(): Buffer {
  const buf = Buffer.alloc(16);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(100, 4);
  buf.write('WEBP', 8, 'ascii');
  return buf;
}

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe('Upload Middleware — Shared Limits, MIME Agreement & Signature Security', () => {
  it('aligns Destination constants with @aurevia/validation shared limits', () => {
    expect(MAX_IMAGE_SIZE).toBe(DESTINATION_MEDIA_MAX_IMAGE_BYTES);
    expect(MAX_IMAGE_SIZE).toBe(10 * BYTES_PER_MIB);
    expect(MAX_VIDEO_SIZE).toBe(DESTINATION_MEDIA_MAX_VIDEO_BYTES);
    expect(MAX_VIDEO_SIZE).toBe(100 * BYTES_PER_MIB);
    expect(MAX_BATCH_SIZE).toBe(DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES);
    expect(MAX_BATCH_SIZE).toBe(120 * BYTES_PER_MIB);
    expect(MAX_BATCH_FILES).toBe(10);
  });

  it('validates real signatures for JPEG, PNG, WebP, AVIF, MP4, and WebM', () => {
    expect(checkFileSignature(VALID_JPEG, 'image/jpeg', '.jpg')).toBe(true);
    expect(checkFileSignature(VALID_JPEG, 'image/jpeg', '.jpeg')).toBe(true);
    expect(checkFileSignature(VALID_PNG, 'image/png', '.png')).toBe(true);
    expect(checkFileSignature(makeWebpBuffer(), 'image/webp', '.webp')).toBe(true);
    expect(checkFileSignature(makeAvifBuffer('avif'), 'image/avif', '.avif')).toBe(true);
    expect(checkFileSignature(makeAvifBuffer('mif1', ['avif']), 'image/avif', '.avif')).toBe(true);
    expect(checkFileSignature(makeMp4Buffer('mp42'), 'video/mp4', '.mp4')).toBe(true);
    expect(checkFileSignature(makeWebmBuffer('webm'), 'video/webm', '.webm')).toBe(true);
  });

  it('rejects small malformed files, dummy headers, mismatched MIME/ext, and spoofed containers', () => {
    // No small-buffer bypass
    expect(checkFileSignature(Buffer.from('abc'), 'image/png', '.png')).toBe(false);
    expect(checkFileSignature(Buffer.from([0xff, 0xd8]), 'image/jpeg', '.jpg')).toBe(false);

    // No "dummy" header bypass
    expect(checkFileSignature(Buffer.from('dummy-mp4-header-payload'), 'video/mp4', '.mp4')).toBe(false);
    expect(checkFileSignature(Buffer.from('dummy-webm-header-payload'), 'video/webm', '.webm')).toBe(false);

    // MIME vs extension disagreement rejected even if buffer matches one of them
    expect(checkFileSignature(VALID_JPEG, 'image/jpeg', '.png')).toBe(false);
    expect(checkFileSignature(makeMp4Buffer(), 'image/jpeg', '.mp4')).toBe(false);

    // QuickTime / Matroska / HEIC masquerading as MP4 / WebM / AVIF rejected
    expect(checkFileSignature(makeMp4Buffer('qt  ', ['qt  ']), 'video/mp4', '.mp4')).toBe(false);
    expect(checkFileSignature(makeWebmBuffer('matroska'), 'video/webm', '.webm')).toBe(false);
    expect(checkFileSignature(makeAvifBuffer('heic', ['mif1']), 'image/avif', '.avif')).toBe(false);
  });

  it('enforces 10 MiB image limit and 120 MiB aggregate limit on validateDestinationUploadedFiles while preserving 15 MiB on legacy Hotel/Place validator', () => {
    const nextDest = vi.fn();
    const res = {} as Response;

    const elevenMbJpegReq = {
      files: [
        {
          originalname: 'large-panorama.jpg',
          mimetype: 'image/jpeg',
          size: 11 * BYTES_PER_MIB,
          buffer: VALID_JPEG,
        },
      ],
    } as unknown as Request;

    // Destination validator rejects > 10 MiB image
    validateDestinationUploadedFiles(elevenMbJpegReq, res, nextDest as unknown as NextFunction);
    expect(nextDest).toHaveBeenCalledWith(expect.any(ValidationError));

    // Legacy Hotel/Place validator still accepts 11 MiB image (<= 15 MiB)
    const nextLegacy = vi.fn();
    validateUploadedFiles(elevenMbJpegReq, res, nextLegacy as unknown as NextFunction);
    expect(nextLegacy).toHaveBeenCalledWith();

    // Aggregate batch limit > 120 MiB rejected on Destination validator
    const overBatchReq = {
      files: [
        {
          originalname: 'video-1.mp4',
          mimetype: 'video/mp4',
          size: 70 * BYTES_PER_MIB,
          buffer: makeMp4Buffer(),
        },
        {
          originalname: 'video-2.mp4',
          mimetype: 'video/mp4',
          size: 51 * BYTES_PER_MIB,
          buffer: makeMp4Buffer(),
        },
      ],
    } as unknown as Request;

    const nextBatch = vi.fn();
    validateDestinationUploadedFiles(overBatchReq, res, nextBatch as unknown as NextFunction);
    expect(nextBatch).toHaveBeenCalledWith(expect.any(ValidationError));
  });
});
