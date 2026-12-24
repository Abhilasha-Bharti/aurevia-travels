import { z } from 'zod';

// ─── Destination Validation Schemas ──────────────────────────
// Shared between server (request validation) and
// admin (form validation) for consistency.
// ─────────────────────────────────────────────────────────────

// ─── Reusable primitives ─────────────────────────────────────

/**
 * Slug: lowercase, letters, numbers, hyphens only.
 * Generated automatically from name when not provided.
 */
export const slugSchema = z
  .string()
  .min(1, 'Slug is required')
  .max(120, 'Slug must be at most 120 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must be lowercase letters, numbers, and hyphens only (e.g. "nubra-valley")',
  );

export const regionTypeValues = [
  'STATE',
  'UNION_TERRITORY',
  'PROVINCE',
  'TERRITORY',
  'REGION',
  'OTHER',
] as const;

// ─── Country ─────────────────────────────────────────────────

export const createCountrySchema = z.object({
  name: z.string().trim().min(1, 'Country name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Country code must be 2-3 characters')
    .max(3, 'Country code must be 2-3 characters')
    .toUpperCase(),
  alpha3Code: z
    .string()
    .trim()
    .length(3, 'ISO alpha-3 country code must be 3 characters')
    .toUpperCase()
    .optional(),
  slug: slugSchema,
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).optional().default(0),
});

export type CreateCountryInput = z.infer<typeof createCountrySchema>;

// ─── Region ──────────────────────────────────────────────────

export const createRegionSchema = z.object({
  name: z.string().trim().min(1, 'Region name is required').max(100),
  slug: slugSchema,
  countryId: z.string().min(1, 'Country is required'),
  code: z
    .string()
    .trim()
    .min(2, 'Region code must be at least 2 characters')
    .max(20, 'Region code must be at most 20 characters')
    .toUpperCase()
    .optional(),
  type: z.enum(regionTypeValues).optional().default('REGION'),
  description: z.string().max(1000).trim().optional(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).optional().default(0),
});

export type CreateRegionInput = z.infer<typeof createRegionSchema>;

// ─── Destination ─────────────────────────────────────────────

const destinationStatusValues = ['draft', 'published', 'archived'] as const;

const destinationBaseSchema = z.object({
  name: z.string().trim().min(1, 'Destination name is required').max(200),
  /**
   * Slug is optional — auto-generated from name if not provided.
   * If provided, must be valid slug format.
   */
  slug: slugSchema.optional(),
  /** Required when parent Country uses subdivisions; optional when linked directly via countryId */
  regionId: z.string().trim().min(1, 'Region is required').optional(),
  /** Required Country reference for every Destination */
  countryId: z.string().trim().min(1, 'Country is required'),
  description: z.string().max(5000).trim().optional(),
  shortDescription: z.string().max(300).trim().optional(),
  coordinates: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
  coverImage: z.string().url('Cover image must be a valid URL').optional(),
  images: z.array(z.string().url()).max(20).optional().default([]),
  status: z.enum(destinationStatusValues).default('draft'),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
  bestTimeToVisit: z.array(z.string().max(50)).max(12).optional().default([]),
  altitude: z.number().min(0).max(9000).optional(),
  tags: z.array(z.string().max(50).toLowerCase().trim()).max(20).optional().default([]),
  seoTitle: z.string().max(70).trim().optional(),
  seoDescription: z.string().max(160).trim().optional(),
});

export const createDestinationSchema = destinationBaseSchema;

export type CreateDestinationInput = z.infer<typeof createDestinationSchema>;

/**
 * Update schema — all fields optional.
 * Used for PATCH requests (partial update).
 */
export const updateDestinationSchema = destinationBaseSchema.partial();

export type UpdateDestinationInput = z.infer<typeof updateDestinationSchema>;

// ─── Destination Query / Filter ───────────────────────────────

/**
 * Query parameters for destination listing.
 * Coerces string query params to the correct types.
 */
export const destinationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(200).trim().optional(),
  regionId: z.string().optional(),
  countryId: z.string().optional(),
  status: z.enum(destinationStatusValues).optional(),
  isFeatured: z
    .string()
    .optional()
    .transform((v) => (v === 'true' ? true : v === 'false' ? false : undefined)),
  sortBy: z.enum(['name', 'sortOrder', 'createdAt']).optional().default('sortOrder'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type DestinationQueryInput = z.infer<typeof destinationQuerySchema>;
