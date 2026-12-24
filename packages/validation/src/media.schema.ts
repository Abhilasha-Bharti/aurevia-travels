import { z } from 'zod';
import {
  DESTINATION_MEDIA_ALLOWED_FORMATS,
  DESTINATION_MEDIA_ALLOWED_MIME_TYPES,
  DESTINATION_MEDIA_IMAGE_FORMATS,
  DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  DESTINATION_MEDIA_MAX_ALT_LENGTH,
  DESTINATION_MEDIA_MAX_FILENAME_LENGTH,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_VIDEO_FORMATS,
  DESTINATION_MEDIA_VIDEO_MIME_TYPES,
  resolveDestinationMediaType,
} from './media.constants.js';

// ─── Media Validation Schemas ───────────────────────────────
// Shared between server (request validation) and
// admin (form validation) for consistency.
// ─────────────────────────────────────────────────────────────

export const mediaTypeValues = ['image', 'video'] as const;

export const mediaResourceTypeSchema = z.enum(mediaTypeValues, {
  errorMap: () => ({ message: 'Media resource type must be "image" or "video"' }),
});

/**
 * Add a media item to a destination, hotel, or place (URL-based legacy / admin link).
 */
export const addDestinationMediaSchema = z.object({
  url: z.string().url('Media URL must be a valid URL').min(1),
  type: z.enum(mediaTypeValues).default('image'),
  alt: z
    .string()
    .max(DESTINATION_MEDIA_MAX_ALT_LENGTH, `Alt text must be at most ${DESTINATION_MEDIA_MAX_ALT_LENGTH} characters`)
    .trim()
    .default(''),
  isPrimary: z.boolean().default(false),
  thumbnailUrl: z.string().url('Thumbnail URL must be a valid URL').optional(),
});

export type AddDestinationMediaInput = z.infer<typeof addDestinationMediaSchema>;

/**
 * Validate request body for `POST /api/v1/destinations/:destinationId/media/sign-upload`.
 * Strictly enforces allowed resource types and optional pre-sign file metadata bounds.
 */
export const signDestinationMediaUploadSchema = z
  .object({
    resourceType: mediaResourceTypeSchema.default('image'),
    filename: z
      .string()
      .trim()
      .min(1, 'File name must not be empty')
      .max(DESTINATION_MEDIA_MAX_FILENAME_LENGTH)
      .optional(),
    mimetype: z
      .enum(DESTINATION_MEDIA_ALLOWED_MIME_TYPES, {
        errorMap: () => ({
          message: 'Unsupported MIME type. Allowed: image/jpeg, image/png, image/webp, image/avif, video/mp4, video/webm',
        }),
      })
      .optional(),
    bytes: z
      .number()
      .int('File size must be an integer byte count')
      .positive('File size must be greater than 0 bytes')
      .max(
        DESTINATION_MEDIA_MAX_VIDEO_BYTES,
        `File size must not exceed ${DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB} MB`,
      )
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.mimetype) {
      const mimeTypeMatches =
        data.resourceType === 'image'
          ? (DESTINATION_MEDIA_IMAGE_MIME_TYPES as readonly string[]).includes(data.mimetype)
          : (DESTINATION_MEDIA_VIDEO_MIME_TYPES as readonly string[]).includes(data.mimetype);
      if (!mimeTypeMatches) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mimetype'],
          message: `MIME type "${data.mimetype}" does not match resourceType "${data.resourceType}"`,
        });
      }
    }

    if (data.filename) {
      const resolved = resolveDestinationMediaType({
        filename: data.filename,
        mimetype: data.mimetype,
      });
      if (!resolved || resolved !== data.resourceType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['filename'],
          message: `File extension for "${data.filename}" does not match resourceType "${data.resourceType}"`,
        });
      }
    }

    if (
      data.bytes !== undefined &&
      data.resourceType === 'image' &&
      data.bytes > DESTINATION_MEDIA_MAX_IMAGE_BYTES
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bytes'],
        message: `Image file size exceeds maximum limit of ${DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB} MB`,
      });
    }
  });

export type SignDestinationMediaUploadInput = z.infer<typeof signDestinationMediaUploadSchema>;

/**
 * Shared contract for validating file metadata prior to upload.
 */
export const destinationMediaFileMetadataSchema = z
  .object({
    filename: z
      .string()
      .trim()
      .min(1, 'File name is required')
      .max(DESTINATION_MEDIA_MAX_FILENAME_LENGTH),
    mimetype: z.enum(DESTINATION_MEDIA_ALLOWED_MIME_TYPES, {
      errorMap: () => ({
        message: 'Unsupported MIME type. Allowed: image/jpeg, image/png, image/webp, image/avif, video/mp4, video/webm',
      }),
    }),
    size: z
      .number()
      .int('File size must be an integer byte count')
      .positive('File must not be empty')
      .max(
        DESTINATION_MEDIA_MAX_VIDEO_BYTES,
        `File size must not exceed ${DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB} MB`,
      ),
    alt: z
      .string()
      .trim()
      .max(DESTINATION_MEDIA_MAX_ALT_LENGTH, `Alt text must be at most ${DESTINATION_MEDIA_MAX_ALT_LENGTH} characters`)
      .default(''),
    isPrimary: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    const resolved = resolveDestinationMediaType({
      filename: data.filename,
      mimetype: data.mimetype,
    });
    if (!resolved) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['filename'],
        message: `File extension for "${data.filename}" does not match MIME type "${data.mimetype}"`,
      });
      return;
    }

    if (resolved === 'image' && data.size > DESTINATION_MEDIA_MAX_IMAGE_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['size'],
        message: `Image size exceeds maximum limit of ${DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB} MB`,
      });
    }
  });

export type DestinationMediaFileMetadataInput = z.infer<typeof destinationMediaFileMetadataSchema>;

/**
 * Validate finalization payload after direct client-to-Cloudinary upload.
 * Rejects unverified protocols, unscoped providerId prefixes, mismatched format/type,
 * oversized byte counts, and arbitrary unvalidated properties.
 */
export const finalizeDestinationMediaSchema = z
  .object({
    url: z
      .string()
      .trim()
      .url('Media URL must be a valid URL')
      .refine((value) => value.startsWith('https://'), 'Cloud media URL must use HTTPS'),
    providerId: z
      .string()
      .trim()
      .min(1, 'Provider ID is required')
      .max(300)
      .regex(
        /^(image|video):aurevia\/destinations\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/,
        'Provider ID must be a scoped Destination Cloudinary asset identifier',
      ),
    type: mediaResourceTypeSchema,
    format: z
      .enum(DESTINATION_MEDIA_ALLOWED_FORMATS, {
        errorMap: () => ({ message: 'Unsupported media format' }),
      })
      .optional(),
    bytes: z
      .number()
      .int('Uploaded asset byte size must be an integer')
      .positive('Uploaded asset byte size must be positive')
      .max(
        DESTINATION_MEDIA_MAX_VIDEO_BYTES,
        `Uploaded asset exceeds maximum video size of ${DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB} MB`,
      )
      .optional(),
    thumbnailUrl: z
      .string()
      .trim()
      .url('Thumbnail URL must be a valid URL')
      .refine((value) => value.startsWith('https://'), 'Thumbnail URL must use HTTPS')
      .optional(),
    alt: z
      .string()
      .trim()
      .max(DESTINATION_MEDIA_MAX_ALT_LENGTH, `Alt text must be at most ${DESTINATION_MEDIA_MAX_ALT_LENGTH} characters`)
      .default(''),
    isPrimary: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.providerId.startsWith(`${data.type}:`)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['providerId'],
        message: `Provider ID prefix must match media type "${data.type}"`,
      });
    }

    if (data.format) {
      const validFormat =
        data.type === 'image'
          ? (DESTINATION_MEDIA_IMAGE_FORMATS as readonly string[]).includes(data.format)
          : (DESTINATION_MEDIA_VIDEO_FORMATS as readonly string[]).includes(data.format);
      if (!validFormat) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['format'],
          message: `Format "${data.format}" is invalid for media type "${data.type}"`,
        });
      }
    }

    if (
      data.bytes !== undefined &&
      data.type === 'image' &&
      data.bytes > DESTINATION_MEDIA_MAX_IMAGE_BYTES
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bytes'],
        message: `Uploaded image exceeds maximum limit of ${DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB} MB`,
      });
    }
  });

export type FinalizeDestinationMediaInput = z.infer<typeof finalizeDestinationMediaSchema>;

/**
 * Shared contract describing the `/media/sign-upload` endpoint response.
 */
export const signedDestinationMediaUploadResponseSchema = z.discriminatedUnion(
  'directUploadAvailable',
  [
    z
      .object({
        directUploadAvailable: z.literal(true),
        provider: z.literal('cloudinary'),
        cloudName: z.string().min(1),
        uploadUrl: z.string().url().refine((value) => value.startsWith('https://')),
        signature: z.string().min(1),
        timestamp: z.number().int().positive(),
        apiKey: z.string().min(1),
        folder: z.string().regex(/^aurevia\/destinations\/[a-zA-Z0-9_-]+$/),
        publicId: z.string().min(1),
        resourceType: mediaResourceTypeSchema,
        allowedFormats: z.string().min(1).optional(),
        maxBytes: z.number().int().positive().optional(),
      })
      .strict(),
    z
      .object({
        directUploadAvailable: z.literal(false),
        message: z.string().min(1),
      })
      .strict(),
  ],
);

export type SignedDestinationMediaUploadResponse = z.infer<
  typeof signedDestinationMediaUploadResponseSchema
>;

/**
 * Update a media item (partial — PATCH).
 */
export const updateDestinationMediaSchema = z.object({
  url: z.string().url('Media URL must be a valid URL').optional(),
  alt: z
    .string()
    .max(DESTINATION_MEDIA_MAX_ALT_LENGTH, `Alt text must be at most ${DESTINATION_MEDIA_MAX_ALT_LENGTH} characters`)
    .trim()
    .optional(),
  isPrimary: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
});

export type UpdateDestinationMediaInput = z.infer<typeof updateDestinationMediaSchema>;

/**
 * Reorder all media items for a destination.
 * Expects an array of media IDs in the desired display order.
 */
export const reorderDestinationMediaSchema = z.object({
  mediaIds: z.array(z.string().min(1)).min(1, 'At least one media ID is required'),
});

export type ReorderDestinationMediaInput = z.infer<typeof reorderDestinationMediaSchema>;
