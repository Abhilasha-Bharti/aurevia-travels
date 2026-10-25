import { z } from 'zod';
import { slugSchema } from './destination.schema.js';

const statusValues = ['draft', 'published', 'archived'] as const;

export const createPlaceSchema = z.object({
  name: z.string().min(1, 'Place name is required').max(200).trim(),
  slug: slugSchema.optional(),
  destinationId: z.string().min(1, 'Destination is required'),
  description: z.string().max(5000).trim().optional(),
  type: z.string().min(1, 'Type is required').max(50).trim(),
  location: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
  status: z.enum(statusValues).default('draft'),
});

export type CreatePlaceInput = z.infer<typeof createPlaceSchema>;

export const updatePlaceSchema = createPlaceSchema.partial();
export type UpdatePlaceInput = z.infer<typeof updatePlaceSchema>;

export const placeQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(200).trim().optional(),
  destinationId: z.string().optional(),
  status: z.enum(statusValues).optional(),
  type: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});
export type PlaceQueryInput = z.infer<typeof placeQuerySchema>;
