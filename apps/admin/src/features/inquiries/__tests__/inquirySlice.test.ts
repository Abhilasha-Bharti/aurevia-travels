import { describe, it, expect } from 'vitest';
import inquiryReducer, {
  clearSelectedInquiry,
  clearInquiryError,
  fetchInquiries,
  fetchInquiryById,
  updateInquiryStatus,
  type InquiryState,
} from '../store/inquirySlice';
import { inquiryQuerySchema, updateInquiryStatusSchema } from '@aurevia/validation';
import {
  type IInquiry,
  type PaginationMeta,
  INQUIRY_STATUS_TRANSITIONS,
} from '@aurevia/shared-types';

describe('Admin Inquiry Slice & State Transitions', () => {
  const initialTestState: InquiryState = {
    inquiries: [],
    pagination: null,
    selectedInquiry: null,
    isLoading: false,
    isDetailLoading: false,
    isUpdating: false,
    error: null,
  };

  const sampleInquiry: IInquiry = {
    id: '67bf4a5598108c90fe123456',
    name: 'Alexander Wright',
    email: 'alexander@example.com',
    phone: '+1 415 555 0192',
    destinationName: 'Swiss Alps Luxury Retreat',
    travelersCount: 4,
    preferredSeason: 'Winter 2026',
    estimatedBudget: '$15,000 - $25,000',
    notes: 'Private helicopter transfer and chalet fireplace',
    status: 'new',
    createdAt: '2026-10-27T10:00:00.000Z',
    updatedAt: '2026-10-27T10:00:00.000Z',
  };

  const samplePagination: PaginationMeta = {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  };

  it('returns the initial state when called with undefined state', () => {
    const state = inquiryReducer(undefined, { type: 'unknown' });
    expect(state).toEqual(initialTestState);
  });

  it('handles clearSelectedInquiry action', () => {
    const stateWithSelected: InquiryState = {
      ...initialTestState,
      selectedInquiry: sampleInquiry,
    };
    const nextState = inquiryReducer(stateWithSelected, clearSelectedInquiry());
    expect(nextState.selectedInquiry).toBeNull();
  });

  it('handles clearInquiryError action', () => {
    const stateWithError: InquiryState = {
      ...initialTestState,
      error: 'Failed to fetch customer inquiries',
    };
    const nextState = inquiryReducer(stateWithError, clearInquiryError());
    expect(nextState.error).toBeNull();
  });

  it('handles fetchInquiries.pending', () => {
    const nextState = inquiryReducer(initialTestState, {
      type: fetchInquiries.pending.type,
    });
    expect(nextState.isLoading).toBe(true);
    expect(nextState.error).toBeNull();
  });

  it('handles fetchInquiries.fulfilled with paginated inquiries', () => {
    const payload = {
      data: [sampleInquiry],
      pagination: samplePagination,
    };
    const nextState = inquiryReducer(
      { ...initialTestState, isLoading: true },
      { type: fetchInquiries.fulfilled.type, payload },
    );
    expect(nextState.isLoading).toBe(false);
    expect(nextState.inquiries).toHaveLength(1);
    expect(nextState.inquiries[0].name).toBe('Alexander Wright');
    expect(nextState.pagination).toEqual(samplePagination);
  });

  it('handles fetchInquiries.rejected with error message', () => {
    const errorMsg = 'Access denied: requires LEADS_READ';
    const nextState = inquiryReducer(
      { ...initialTestState, isLoading: true },
      { type: fetchInquiries.rejected.type, payload: errorMsg },
    );
    expect(nextState.isLoading).toBe(false);
    expect(nextState.error).toBe(errorMsg);
  });

  it('handles fetchInquiryById.pending', () => {
    const nextState = inquiryReducer(initialTestState, {
      type: fetchInquiryById.pending.type,
    });
    expect(nextState.isDetailLoading).toBe(true);
  });

  it('handles fetchInquiryById.fulfilled', () => {
    const nextState = inquiryReducer(
      { ...initialTestState, isDetailLoading: true },
      { type: fetchInquiryById.fulfilled.type, payload: sampleInquiry },
    );
    expect(nextState.isDetailLoading).toBe(false);
    expect(nextState.selectedInquiry).toEqual(sampleInquiry);
  });

  it('handles fetchInquiryById.rejected', () => {
    const nextState = inquiryReducer(
      { ...initialTestState, isDetailLoading: true },
      { type: fetchInquiryById.rejected.type },
    );
    expect(nextState.isDetailLoading).toBe(false);
  });

  it('handles updateInquiryStatus.pending', () => {
    const stateWithError: InquiryState = {
      ...initialTestState,
      error: 'Previous error',
    };
    const nextState = inquiryReducer(stateWithError, {
      type: updateInquiryStatus.pending.type,
    });
    expect(nextState.isUpdating).toBe(true);
    expect(nextState.error).toBeNull();
  });

  it('handles updateInquiryStatus.fulfilled by updating selectedInquiry and inquiries list preserving pagination', () => {
    const existingInquiry: IInquiry = { ...sampleInquiry, status: 'new' };
    const otherInquiry: IInquiry = {
      ...sampleInquiry,
      id: '67bf4a5598108c90fe999999',
      name: 'Other Traveler',
      status: 'contacted',
    };

    const updatedInquiry: IInquiry = {
      ...existingInquiry,
      status: 'contacted',
      statusHistory: [
        {
          fromStatus: 'new',
          toStatus: 'contacted',
          changedBy: {
            id: 'user123',
            email: 'admin@aurevia.com',
            role: 'super_admin',
          },
          changedAt: '2026-10-29T10:00:00.000Z',
          note: 'Spoke with client on phone',
        },
      ],
    };

    const stateWithList: InquiryState = {
      ...initialTestState,
      inquiries: [existingInquiry, otherInquiry],
      pagination: samplePagination,
      selectedInquiry: existingInquiry,
      isUpdating: true,
    };

    const nextState = inquiryReducer(stateWithList, {
      type: updateInquiryStatus.fulfilled.type,
      payload: updatedInquiry,
    });

    expect(nextState.isUpdating).toBe(false);
    expect(nextState.selectedInquiry).toEqual(updatedInquiry);
    expect(nextState.inquiries[0].status).toBe('contacted');
    expect(nextState.inquiries[0].statusHistory).toHaveLength(1);
    expect(nextState.inquiries[1].name).toBe('Other Traveler');
    // Verify pagination is preserved intact
    expect(nextState.pagination).toEqual(samplePagination);
  });

  it('handles updateInquiryStatus.rejected by saving error and clearing isUpdating', () => {
    const conflictError = 'Conflict: inquiry status was concurrently modified by another user.';
    const nextState = inquiryReducer(
      { ...initialTestState, isUpdating: true },
      { type: updateInquiryStatus.rejected.type, payload: conflictError },
    );
    expect(nextState.isUpdating).toBe(false);
    expect(nextState.error).toBe(conflictError);
  });
});

describe('Inquiry Transition Matrix Business Rules', () => {
  it('enforces expected allowed transitions for every lifecycle stage', () => {
    expect(INQUIRY_STATUS_TRANSITIONS.new).toEqual(['contacted', 'closed']);
    expect(INQUIRY_STATUS_TRANSITIONS.contacted).toEqual(['qualified', 'closed']);
    expect(INQUIRY_STATUS_TRANSITIONS.qualified).toEqual(['contacted', 'converted', 'closed']);
    expect(INQUIRY_STATUS_TRANSITIONS.closed).toEqual(['contacted']);
    expect(INQUIRY_STATUS_TRANSITIONS.converted).toEqual([]);
  });

  it('validates UpdateInquiryStatusInput schema with expectedStatus', () => {
    const valid = updateInquiryStatusSchema.safeParse({
      status: 'contacted',
      expectedStatus: 'new',
      note: 'Initial consultation call scheduled.',
    });
    expect(valid.success).toBe(true);

    const invalid = updateInquiryStatusSchema.safeParse({
      status: 'converted',
      // missing expectedStatus
    });
    expect(invalid.success).toBe(false);
  });
});

describe('Inquiry Query Validation for Admin Filters', () => {
  it('parses valid pagination and search filter queries', () => {
    const parsed = inquiryQuerySchema.safeParse({
      page: '2',
      limit: '10',
      status: 'contacted',
      search: 'Swiss Alps',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(2);
      expect(parsed.data.limit).toBe(10);
      expect(parsed.data.status).toBe('contacted');
      expect(parsed.data.search).toBe('Swiss Alps');
    }
  });

  it('applies default page (1) and limit (20)', () => {
    const parsed = inquiryQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.limit).toBe(20);
    }
  });

  it('rejects unsupported status filters', () => {
    const parsed = inquiryQuerySchema.safeParse({
      status: 'invalid_status',
    });
    expect(parsed.success).toBe(false);
  });

  it('caps max limit to 100', () => {
    const parsed = inquiryQuerySchema.safeParse({
      limit: '150',
    });
    expect(parsed.success).toBe(false);
  });
});
