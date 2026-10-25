import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tripPlanningRequestSchema, createInquirySchema } from '@aurevia/validation';
import { submitTripPlanningInquiry } from '../api/tripPlanning.api';
import { apiClient } from '@/lib/api-client';
import tripPlanningReducer, {
  submitPlanning,
  resetPlanning,
  type TripPlanningState,
} from '../store/tripPlanningSlice';

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    post: vi.fn(),
  },
}));

describe('Build My Trip — Inquiry Persistence & Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Wizard Draft & Inquiry Schema Validation', () => {
    it('validates a complete, valid trip planning draft and inquiry payload', () => {
      const draft = {
        destinationId: '6acdc7a0d82019fc776a937b',
        startDate: '2026-12-10',
        endDate: '2026-12-20',
        flexibleDates: false,
        travelers: {
          adults: 2,
          children: 1,
        },
        budget: {
          amount: 150000,
          currency: 'INR' as const,
          type: 'total' as const,
        },
        travelStyles: ['Luxury', 'Adventure'],
      };

      const draftResult = tripPlanningRequestSchema.safeParse(draft);
      expect(draftResult.success).toBe(true);

      const contact = {
        name: 'Lady Eleanor Vance',
        email: 'eleanor.vance@example.com',
        phone: '+91 98765 43210',
        notes: 'Private mountain view suite preferred',
      };

      const totalTravelers = draft.travelers.adults + draft.travelers.children;
      const combinedNotes = [
        `Dates: ${draft.startDate} to ${draft.endDate}`,
        `Travel Style: ${draft.travelStyles.join(', ')}`,
        `Special Requests: ${contact.notes}`,
      ].join(' | ');

      const inquiryPayload = {
        destinationId: draft.destinationId,
        destinationName: 'Auli',
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        travelersCount: totalTravelers,
        preferredSeason: `${draft.startDate} to ${draft.endDate}`,
        estimatedBudget: `₹${draft.budget.amount.toLocaleString('en-IN')} INR`,
        notes: combinedNotes,
      };

      const inquiryResult = createInquirySchema.safeParse(inquiryPayload);
      expect(inquiryResult.success).toBe(true);
      if (inquiryResult.success) {
        expect(inquiryResult.data.name).toBe('Lady Eleanor Vance');
        expect(inquiryResult.data.email).toBe('eleanor.vance@example.com');
        expect(inquiryResult.data.travelersCount).toBe(3);
        expect(inquiryResult.data.destinationId).toBe('6acdc7a0d82019fc776a937b');
      }
    });

    it('rejects inquiry payload when contact name is under 2 characters or email is invalid', () => {
      const invalidInquiry = {
        destinationId: '6acdc7a0d82019fc776a937b',
        name: 'A',
        email: 'not-an-email',
        travelersCount: 2,
      };

      const result = createInquirySchema.safeParse(invalidInquiry);
      expect(result.success).toBe(false);
      if (!result.success) {
        const issues = result.error.issues;
        expect(issues.some((i) => i.path.includes('name'))).toBe(true);
        expect(issues.some((i) => i.path.includes('email'))).toBe(true);
      }
    });

    it('rejects trip planning draft when end date is before start date', () => {
      const invalidDraft = {
        destinationId: '6acdc7a0d82019fc776a937b',
        startDate: '2026-12-20',
        endDate: '2026-12-10',
        flexibleDates: false,
        travelers: { adults: 2, children: 0 },
        budget: { amount: 50000, currency: 'INR' as const, type: 'total' as const },
        travelStyles: ['Luxury'],
      };

      const result = tripPlanningRequestSchema.safeParse(invalidDraft);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes('End date cannot be before'))).toBe(true);
      }
    });

    it('permits null dates when flexibleDates is enabled', () => {
      const flexibleDraft = {
        destinationId: '6acdc7a0d82019fc776a937b',
        startDate: null,
        endDate: null,
        flexibleDates: true,
        travelers: { adults: 2, children: 0 },
        budget: { amount: 50000, currency: 'INR' as const, type: 'total' as const },
        travelStyles: ['Luxury'],
      };

      const result = tripPlanningRequestSchema.safeParse(flexibleDraft);
      expect(result.success).toBe(true);
    });
  });

  describe('2. API Persistence Contract & Error Handling', () => {
    it('persists inquiry via apiClient.post to /inquiries and returns confirmation', async () => {
      const mockApiResponse = {
        data: {
          success: true,
          data: {
            id: 'inquiry-lead-12345',
            destinationName: 'Auli',
            message: 'Your journey inquiry has been received.',
            createdAt: '2026-10-24T12:00:00.000Z',
          },
        },
      };

      vi.mocked(apiClient.post).mockResolvedValueOnce(mockApiResponse);

      const inputPayload = {
        destinationId: '6acdc7a0d82019fc776a937b',
        destinationName: 'Auli',
        name: 'Lord Henry',
        email: 'henry@example.com',
        travelersCount: 2,
        notes: 'Winter retreat',
      };

      const response = await submitTripPlanningInquiry(inputPayload);

      expect(apiClient.post).toHaveBeenCalledWith('/inquiries', inputPayload);
      expect(response.id).toBe('inquiry-lead-12345');
      expect(response.message).toContain('received');
    });

    it('propagates API error response on network or server failure', async () => {
      const mockError = {
        response: {
          data: {
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              message: 'Too many inquiries submitted from this IP address.',
            },
          },
        },
      };

      vi.mocked(apiClient.post).mockRejectedValueOnce(mockError);

      await expect(
        submitTripPlanningInquiry({
          name: 'Jane Doe',
          email: 'jane@example.com',
          travelersCount: 1,
        }),
      ).rejects.toEqual(mockError);
    });
  });

  describe('3. Redux Trip Planning Slice State Transitions', () => {
    const initialTestState: TripPlanningState = {
      draft: {
        destinationId: null,
        startDate: null,
        endDate: null,
        flexibleDates: false,
        travelers: { adults: 2, children: 0 },
        budget: { amount: null, currency: 'INR', type: 'total' },
        travelStyles: [],
      },
      currentStep: 6,
      completedSteps: [1, 2, 3, 4, 5],
      isSubmitted: false,
      submissionResult: null,
    };

    it('stores submissionResult on submitPlanning with payload', () => {
      const resultPayload = {
        id: 'inquiry-789',
        message: 'Inquiry received successfully.',
      };

      const nextState = tripPlanningReducer(initialTestState, submitPlanning(resultPayload));
      expect(nextState.isSubmitted).toBe(true);
      expect(nextState.submissionResult).toEqual(resultPayload);
    });

    it('supports submitPlanning without payload', () => {
      const nextState = tripPlanningReducer(initialTestState, submitPlanning());
      expect(nextState.isSubmitted).toBe(true);
      expect(nextState.submissionResult).toBeNull();
    });

    it('resets entire planning state on resetPlanning', () => {
      const submittedState: TripPlanningState = {
        ...initialTestState,
        isSubmitted: true,
        submissionResult: { id: 'inq-123', message: 'Done' },
      };

      const resetState = tripPlanningReducer(submittedState, resetPlanning());
      expect(resetState.isSubmitted).toBe(false);
      expect(resetState.submissionResult).toBeNull();
      expect(resetState.currentStep).toBe(1);
      expect(resetState.draft.destinationId).toBeNull();
    });
  });
});
