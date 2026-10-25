import { z } from 'zod';

// ─── Media Validation Schemas ───────────────────────────────
// Shared between server (request validation) and
// admin (form validation) for consistency.
// ─────────────────────────────────────────────────────────────

export const mediaTypeValues = ['image', 'video'] as const;

/**
 * Add a media item to a destination.
 */
export const addDestinationMediaSchema = z.object({
  url: z.string().url('Media URL must be a valid URL').min(1),
  type: z.enum(mediaTypeValues).default('image'),
  alt: z.string().max(300, 'Alt text must be at most 300 characters').trim().default(''),
  isPrimary: z.boolean().default(false),
  thumbnailUrl: z.string().url('Thumbnail URL must be a valid URL').optional(),
});

export type AddDestinationMediaInput = z.infer<typeof addDestinationMediaSchema>;

/**
 * Update a media item (partial — PATCH).
 */
export const updateDestinationMediaSchema = z.object({
  url: z.string().url('Media URL must be a valid URL').optional(),
  alt: z.string().max(300, 'Alt text must be at most 300 characters').trim().optional(),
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
