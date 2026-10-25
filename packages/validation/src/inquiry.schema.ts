import { z } from 'zod';

export const createInquirySchema = z.object({
  destinationId: z.string().optional(),
  destinationName: z.string().max(200).trim().optional(),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters').trim(),
  email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
  phone: z.string().max(25, 'Phone number must be at most 25 characters').trim().optional().or(z.literal('')),
  travelersCount: z.coerce.number().int().min(1, 'At least 1 traveler required').max(50, 'Max 50 travelers').default(2),
  preferredSeason: z.string().max(100).trim().optional().or(z.literal('')),
  estimatedBudget: z.string().max(100).trim().optional().or(z.literal('')),
  notes: z.string().max(1000, 'Notes must be at most 1000 characters').trim().optional().or(z.literal('')),
});

export type CreateInquiryInput = z.infer<typeof createInquirySchema>;
