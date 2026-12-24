/**
 * Media Constants & Schemas — Unit Tests
 *
 * Tests shared Destination photo/video limits, format/MIME resolution,
 * batch bounds, signed upload & finalization contracts, and TypeScript inference.
 */

import { describe, it, expect, expectTypeOf } from 'vitest';
import {
  BYTES_PER_MIB,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_MAX_BATCH_FILES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  DESTINATION_MEDIA_VIDEO_MIME_TYPES,
  DESTINATION_MEDIA_IMAGE_EXTENSIONS,
  DESTINATION_MEDIA_VIDEO_EXTENSIONS,
  DESTINATION_MEDIA_LIMITS,
  resolveDestinationMediaType,
  validateDestinationMediaFile,
  validateDestinationMediaBatch,
  mediaResourceTypeSchema,
  signDestinationMediaUploadSchema,
  destinationMediaFileMetadataSchema,
  finalizeDestinationMediaSchema,
  signedDestinationMediaUploadResponseSchema,
  addDestinationMediaSchema,
  updateDestinationMediaSchema,
  reorderDestinationMediaSchema,
  type SignDestinationMediaUploadInput,
  type DestinationMediaFileMetadataInput,
  type FinalizeDestinationMediaInput,
  type SignedDestinationMediaUploadResponse,
} from '@aurevia/validation';

describe('Destination Media Shared Constants & Limits', () => {
  it('defines consistent binary MiB byte constants matching agreed limits', () => {
    expect(BYTES_PER_MIB).toBe(1024 * 1024);
    expect(DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB).toBe(10);
    expect(DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB).toBe(100);
    expect(DESTINATION_MEDIA_MAX_BATCH_FILES).toBe(10);
    expect(DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB).toBe(120);

    expect(DESTINATION_MEDIA_MAX_IMAGE_BYTES).toBe(10 * 1024 * 1024);
    expect(DESTINATION_MEDIA_MAX_VIDEO_BYTES).toBe(100 * 1024 * 1024);
    expect(DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES).toBe(120 * 1024 * 1024);

    expect(DESTINATION_MEDIA_LIMITS.maxImageBytes).toBe(10_485_760);
    expect(DESTINATION_MEDIA_LIMITS.maxVideoBytes).toBe(104_857_600);
    expect(DESTINATION_MEDIA_LIMITS.maxAggregateBatchBytes).toBe(125_829_120);
    expect(DESTINATION_MEDIA_LIMITS.maxBatchFiles).toBe(10);
  });

  it('supports only JPG/JPEG, PNG, WebP, AVIF images and MP4, WebM videos', () => {
    expect(DESTINATION_MEDIA_IMAGE_MIME_TYPES).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ]);
    expect(DESTINATION_MEDIA_VIDEO_MIME_TYPES).toEqual([
      'video/mp4',
      'video/webm',
    ]);
    expect(DESTINATION_MEDIA_IMAGE_EXTENSIONS).toEqual([
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
      '.avif',
    ]);
    expect(DESTINATION_MEDIA_VIDEO_EXTENSIONS).toEqual(['.mp4', '.webm']);
  });
});

describe('Destination Media File & Batch Validation Helpers', () => {
  it('accepts an image at the exact 10 MB boundary and rejects images larger than 10 MB', () => {
    const exact10Mb = validateDestinationMediaFile({
      name: 'lake-pichola.jpg',
      mimetype: 'image/jpeg',
      size: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
    });
    expect(exact10Mb).toEqual({
      valid: true,
      resourceType: 'image',
      extension: '.jpg',
    });

    const over10Mb = validateDestinationMediaFile({
      name: 'lake-pichola.png',
      mimetype: 'image/png',
      size: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1,
    });
    expect(over10Mb.valid).toBe(false);
    if (!over10Mb.valid) {
      expect(over10Mb.code).toBe('FILE_TOO_LARGE');
    }
  });

  it('accepts a video at the exact 100 MB boundary and rejects videos larger than 100 MB', () => {
    const exact100Mb = validateDestinationMediaFile({
      name: 'drone-tour.mp4',
      mimetype: 'video/mp4',
      size: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
    });
    expect(exact100Mb).toEqual({
      valid: true,
      resourceType: 'video',
      extension: '.mp4',
    });

    const over100Mb = validateDestinationMediaFile({
      name: 'drone-tour.webm',
      mimetype: 'video/webm',
      size: DESTINATION_MEDIA_MAX_VIDEO_BYTES + 1,
    });
    expect(over100Mb.valid).toBe(false);
    if (!over100Mb.valid) {
      expect(over100Mb.code).toBe('FILE_TOO_LARGE');
    }
  });

  it('rejects unsupported formats (MOV, GIF, SVG) and mismatched MIME/extension pairs', () => {
    const mov = validateDestinationMediaFile({
      name: 'clip.mov',
      mimetype: 'video/quicktime',
      size: 1024,
    });
    expect(mov.valid).toBe(false);
    if (!mov.valid) expect(mov.code).toBe('INVALID_FORMAT');

    const gif = validateDestinationMediaFile({
      name: 'anim.gif',
      mimetype: 'image/gif',
      size: 1024,
    });
    expect(gif.valid).toBe(false);
    if (!gif.valid) expect(gif.code).toBe('INVALID_FORMAT');

    const svg = validateDestinationMediaFile({
      name: 'vector.svg',
      mimetype: 'image/svg+xml',
      size: 1024,
    });
    expect(svg.valid).toBe(false);
    if (!svg.valid) expect(svg.code).toBe('INVALID_FORMAT');

    // Extension claims .mp4 while MIME claims image/jpeg
    expect(
      resolveDestinationMediaType({ filename: 'spoof.mp4', mimetype: 'image/jpeg' }),
    ).toBeNull();
  });

  it('accepts up to 10 files per batch and rejects more than 10 files', () => {
    const tenImages = Array.from({ length: 10 }, (_, idx) => ({
      name: `photo-${idx + 1}.webp`,
      mimetype: 'image/webp',
      size: 1024 * 1024,
    }));
    const validBatch = validateDestinationMediaBatch(tenImages);
    expect(validBatch.valid).toBe(true);
    expect(validBatch.totalFiles).toBe(10);

    const elevenImages = [
      ...tenImages,
      { name: 'photo-11.avif', mimetype: 'image/avif', size: 1024 * 1024 },
    ];
    const tooManyBatch = validateDestinationMediaBatch(elevenImages);
    expect(tooManyBatch.valid).toBe(false);
    expect(tooManyBatch.errors.some((e) => e.code === 'TOO_MANY_FILES')).toBe(true);

    // Enforces cumulative queued + incoming file cap
    const overflowExisting = validateDestinationMediaBatch(tenImages.slice(0, 3), {
      existingQueuedCount: 8,
      existingQueuedBytes: 8 * 1024 * 1024,
    });
    expect(overflowExisting.valid).toBe(false);
    expect(overflowExisting.errors.some((e) => e.code === 'TOO_MANY_FILES')).toBe(true);
  });

  it('enforces the 120 MB aggregate batch size boundary', () => {
    const exact120MbBatch = validateDestinationMediaBatch([
      { name: 'hero.mp4', mimetype: 'video/mp4', size: 100 * BYTES_PER_MIB },
      { name: 'cover-1.jpg', mimetype: 'image/jpeg', size: 10 * BYTES_PER_MIB },
      { name: 'cover-2.png', mimetype: 'image/png', size: 10 * BYTES_PER_MIB },
    ]);
    expect(exact120MbBatch.valid).toBe(true);
    expect(exact120MbBatch.totalBytes).toBe(DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES);

    const over120MbBatch = validateDestinationMediaBatch([
      { name: 'hero-1.webm', mimetype: 'video/webm', size: 60 * BYTES_PER_MIB },
      { name: 'hero-2.webm', mimetype: 'video/webm', size: 60 * BYTES_PER_MIB },
      { name: 'extra.jpg', mimetype: 'image/jpeg', size: 1 },
    ]);
    expect(over120MbBatch.valid).toBe(false);
    expect(over120MbBatch.errors.some((e) => e.code === 'BATCH_TOO_LARGE')).toBe(true);
  });
});

describe('Destination Media Zod Validation Contracts', () => {
  it('validates media resource types cleanly', () => {
    expect(mediaResourceTypeSchema.parse('image')).toBe('image');
    expect(mediaResourceTypeSchema.parse('video')).toBe('video');
    expect(mediaResourceTypeSchema.safeParse('raw').success).toBe(false);
  });

  it('validates destinationMediaFileMetadataSchema for valid and invalid inputs', () => {
    const validMeta = destinationMediaFileMetadataSchema.parse({
      filename: 'udaipur-palace.avif',
      mimetype: 'image/avif',
      size: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
      alt: 'City Palace reflection on Lake Pichola',
      isPrimary: true,
    });
    expect(validMeta.alt).toBe('City Palace reflection on Lake Pichola');
    expectTypeOf(validMeta).toEqualTypeOf<DestinationMediaFileMetadataInput>();

    // Oversized image
    expect(
      destinationMediaFileMetadataSchema.safeParse({
        filename: 'too-big.jpg',
        mimetype: 'image/jpeg',
        size: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1,
      }).success,
    ).toBe(false);

    // Empty file
    expect(
      destinationMediaFileMetadataSchema.safeParse({
        filename: 'empty.jpg',
        mimetype: 'image/jpeg',
        size: 0,
      }).success,
    ).toBe(false);

    // Unsupported format + extra unvalidated field
    expect(
      destinationMediaFileMetadataSchema.safeParse({
        filename: 'clip.mov',
        mimetype: 'video/quicktime',
        size: 5000,
      }).success,
    ).toBe(false);
    expect(
      destinationMediaFileMetadataSchema.safeParse({
        filename: 'valid.jpg',
        mimetype: 'image/jpeg',
        size: 5000,
        arbitraryExtra: 'rejected',
      }).success,
    ).toBe(false);
  });

  it('validates signDestinationMediaUploadSchema and rejects mismatched or oversized requests', () => {
    const minimalSign = signDestinationMediaUploadSchema.parse({ resourceType: 'video' });
    expect(minimalSign.resourceType).toBe('video');
    expectTypeOf(minimalSign).toEqualTypeOf<SignDestinationMediaUploadInput>();

    const detailedSign = signDestinationMediaUploadSchema.parse({
      resourceType: 'image',
      filename: 'jaipur.webp',
      mimetype: 'image/webp',
      bytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
    });
    expect(detailedSign.bytes).toBe(DESTINATION_MEDIA_MAX_IMAGE_BYTES);

    // Mismatched MIME for image resourceType
    expect(
      signDestinationMediaUploadSchema.safeParse({
        resourceType: 'image',
        mimetype: 'video/mp4',
      }).success,
    ).toBe(false);

    // Image exceeding 10 MB
    expect(
      signDestinationMediaUploadSchema.safeParse({
        resourceType: 'image',
        filename: 'huge.png',
        mimetype: 'image/png',
        bytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1,
      }).success,
    ).toBe(false);
  });

  it('validates finalizeDestinationMediaSchema strictly for Cloudinary direct upload completion', () => {
    const finalized = finalizeDestinationMediaSchema.parse({
      url: 'https://res.cloudinary.com/aurevia-demo/video/upload/v170000/aurevia/destinations/64a1b2/direct-a1b2.mp4',
      providerId: 'video:aurevia/destinations/64a1b2/direct-a1b2',
      type: 'video',
      format: 'mp4',
      bytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
      thumbnailUrl:
        'https://res.cloudinary.com/aurevia-demo/video/upload/v170000/aurevia/destinations/64a1b2/direct-a1b2.jpg',
      alt: 'Aerial valley flight',
      isPrimary: false,
    });
    expect(finalized.type).toBe('video');
    expectTypeOf(finalized).toEqualTypeOf<FinalizeDestinationMediaInput>();

    // Rejects HTTP URL, unscoped providerId, mismatched type/format, and extra keys
    expect(
      finalizeDestinationMediaSchema.safeParse({
        url: 'http://res.cloudinary.com/aurevia/image/upload/v1/aurevia/destinations/64a1/direct-1.jpg',
        providerId: 'image:aurevia/destinations/64a1/direct-1',
        type: 'image',
      }).success,
    ).toBe(false);

    expect(
      finalizeDestinationMediaSchema.safeParse({
        url: 'https://res.cloudinary.com/aurevia/image/upload/v1/other-folder/img.jpg',
        providerId: 'image:other-folder/img',
        type: 'image',
      }).success,
    ).toBe(false);

    expect(
      finalizeDestinationMediaSchema.safeParse({
        url: 'https://res.cloudinary.com/aurevia/image/upload/v1/aurevia/destinations/64a1/direct-1.mp4',
        providerId: 'image:aurevia/destinations/64a1/direct-1',
        type: 'image',
        format: 'mp4',
      }).success,
    ).toBe(false);

    expect(
      finalizeDestinationMediaSchema.safeParse({
        url: 'https://res.cloudinary.com/aurevia/image/upload/v1/aurevia/destinations/64a1/direct-1.jpg',
        providerId: 'image:aurevia/destinations/64a1/direct-1',
        type: 'image',
        unexpectedField: true,
      }).success,
    ).toBe(false);
  });

  it('validates signedDestinationMediaUploadResponseSchema and preserves existing CRUD media schemas', () => {
    const signedRes = signedDestinationMediaUploadResponseSchema.parse({
      directUploadAvailable: true,
      provider: 'cloudinary',
      cloudName: 'aurevia-demo',
      uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-demo/image/upload',
      signature: 'abc123signature',
      timestamp: 1734870000,
      apiKey: '1234567890',
      folder: 'aurevia/destinations/64a1b2c3d4e5f6a7b8c9d0e1',
      publicId: 'direct-abcd1234',
      resourceType: 'image',
      allowedFormats: 'jpg,jpeg,png,webp,avif',
      maxBytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
    });
    expect(signedRes.directUploadAvailable).toBe(true);
    expectTypeOf(signedRes).toEqualTypeOf<SignedDestinationMediaUploadResponse>();

    const fallbackRes = signedDestinationMediaUploadResponseSchema.parse({
      directUploadAvailable: false,
      message: 'Cloudinary not configured.',
    });
    expect(fallbackRes.directUploadAvailable).toBe(false);

    // Existing media schemas remain backward-compatible
    expect(
      addDestinationMediaSchema.parse({
        url: 'https://cdn.example.com/hotel.jpg',
      }).type,
    ).toBe('image');
    expect(
      updateDestinationMediaSchema.parse({ alt: 'Updated caption', isPrimary: true }).isPrimary,
    ).toBe(true);
    expect(reorderDestinationMediaSchema.parse({ mediaIds: ['m1', 'm2'] }).mediaIds).toEqual([
      'm1',
      'm2',
    ]);
  });
});
