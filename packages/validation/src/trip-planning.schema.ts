import { z } from 'zod';

export const tripPlanningRequestSchema = z
  .object({
    destinationId: z.string({
      required_error: 'Please select a destination.',
    }).min(1, 'Please select a destination.'),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    flexibleDates: z.boolean().default(false),
    travelers: z.object({
      adults: z.number().int().min(1, 'At least 1 adult is required.'),
      children: z.number().int().min(0, 'Cannot have negative children.').default(0),
    }),
    budget: z.object({
      amount: z.number().min(0, 'Budget cannot be negative.').nullable(),
      currency: z.literal('INR'),
      type: z.literal('total'),
    }),
    travelStyles: z.array(z.string()).default([]),
  })
  .refine(
    (data) => {
      // If dates are flexible, dates can be null.
      if (data.flexibleDates) return true;
      // If dates are not flexible, they must exist.
      if (!data.startDate || !data.endDate) return false;
      return true;
    },
    {
      message: 'Exact dates are required when flexible dates is not selected.',
      path: ['startDate'],
    }
  )
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    {
      message: 'End date cannot be before start date.',
      path: ['endDate'],
    }
  );

export type TripPlanningRequestInput = z.infer<typeof tripPlanningRequestSchema>;
