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

export const inquiryStatusValues = [
  'new',
  'contacted',
  'qualified',
  'converted',
  'closed',
] as const;

export const inquiryQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(200).trim().optional(),
  status: z.enum(inquiryStatusValues).optional(),
  destinationId: z.string().optional(),
  sortBy: z.enum(['createdAt', 'name', 'travelersCount']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type InquiryQueryInput = z.input<typeof inquiryQuerySchema>;
export type InquiryQueryParams = z.infer<typeof inquiryQuerySchema>;

export const updateInquiryStatusSchema = z.object({
  status: z.enum(inquiryStatusValues, {
    required_error: 'Target status is required',
    invalid_type_error: 'Invalid target status',
  }),
  expectedStatus: z.enum(inquiryStatusValues, {
    required_error: 'expectedStatus is required for optimistic concurrency control',
    invalid_type_error: 'Invalid expected status',
  }),
  note: z
    .string()
    .max(500, 'Status update note must not exceed 500 characters')
    .trim()
    .optional()
    .or(z.literal('')),
});

export type UpdateInquiryStatusInput = z.infer<typeof updateInquiryStatusSchema>;
