import { z } from 'zod';
import { slugSchema } from './destination.schema.js';

const statusValues = ['draft', 'published', 'archived'] as const;

export const createHotelSchema = z.object({
  name: z.string().min(1, 'Hotel name is required').max(200).trim(),
  slug: slugSchema.optional(),
  destinationId: z.string().min(1, 'Destination is required'),
  placeId: z.string().optional(),
  description: z.string().max(5000).trim().optional(),
  category: z.number().min(1).max(5).optional(),
  address: z.string().max(500).trim().optional(),
  location: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
  amenities: z.array(z.string().max(100)).max(50).optional().default([]),
  status: z.enum(statusValues).default('draft'),
});

export type CreateHotelInput = z.infer<typeof createHotelSchema>;

export const updateHotelSchema = createHotelSchema.partial();
export type UpdateHotelInput = z.infer<typeof updateHotelSchema>;

export const hotelQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(200).trim().optional(),
  destinationId: z.string().optional(),
  placeId: z.string().optional(),
  status: z.enum(statusValues).optional(),
  category: z.coerce.number().optional(),
  sortBy: z.enum(['name', 'category', 'createdAt']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});
export type HotelQueryInput = z.infer<typeof hotelQuerySchema>;
