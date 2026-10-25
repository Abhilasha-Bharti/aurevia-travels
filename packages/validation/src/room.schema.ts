import { z } from 'zod';

const statusValues = ['draft', 'published', 'archived'] as const;

export const createRoomSchema = z.object({
  hotelId: z.string().min(1, 'Hotel is required'),
  name: z.string().min(1, 'Room name is required').max(200).trim(),
  description: z.string().max(5000).trim().optional(),
  occupancy: z
    .object({
      adults: z.number().int().min(1).max(20),
      children: z.number().int().min(0).max(20),
    })
    .optional(),
  bedType: z.string().max(100).trim().optional(),
  amenities: z.array(z.string().max(100)).max(50).optional().default([]),
  status: z.enum(statusValues).default('draft'),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const updateRoomSchema = createRoomSchema.partial();
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;

export const roomQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  hotelId: z.string().optional(),
  status: z.enum(statusValues).optional(),
});
export type RoomQueryInput = z.infer<typeof roomQuerySchema>;
