import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { inquiryApi } from '../api/inquiry.api';
import type { IInquiry, PaginationMeta } from '@aurevia/shared-types';
import type { InquiryQueryInput, UpdateInquiryStatusInput } from '@aurevia/validation';

export interface InquiryState {
  inquiries: IInquiry[];
  pagination: PaginationMeta | null;
  selectedInquiry: IInquiry | null;
  isLoading: boolean;
  isDetailLoading: boolean;
  isUpdating: boolean;
  error: string | null;
}

const initialState: InquiryState = {
  inquiries: [],
  pagination: null,
  selectedInquiry: null,
  isLoading: false,
  isDetailLoading: false,
  isUpdating: false,
  error: null,
};

export const fetchInquiries = createAsyncThunk(
  'inquiries/fetchAll',
  async (params: Partial<InquiryQueryInput> | undefined, { rejectWithValue }) => {
    try {
      return await inquiryApi.getInquiries(params);
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.error?.message || 'Failed to fetch customer inquiries',
      );
    }
  },
);

export const fetchInquiryById = createAsyncThunk(
  'inquiries/fetchOne',
  async (id: string, { rejectWithValue }) => {
    try {
      return await inquiryApi.getInquiry(id);
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.error?.message || 'Failed to fetch inquiry details',
      );
    }
  },
);

export const updateInquiryStatus = createAsyncThunk(
  'inquiries/updateStatus',
  async (
    { id, input }: { id: string; input: UpdateInquiryStatusInput },
    { rejectWithValue },
  ) => {
    try {
      return await inquiryApi.updateInquiryStatus(id, input);
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to update inquiry status',
      );
    }
  },
);

const inquirySlice = createSlice({
  name: 'inquiries',
  initialState,
  reducers: {
    clearSelectedInquiry: (state) => {
      state.selectedInquiry = null;
    },
    clearInquiryError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch inquiries
      .addCase(fetchInquiries.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchInquiries.fulfilled, (state, action) => {
        state.isLoading = false;
        state.inquiries = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchInquiries.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch single inquiry
      .addCase(fetchInquiryById.pending, (state) => {
        state.isDetailLoading = true;
      })
      .addCase(fetchInquiryById.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.selectedInquiry = action.payload;
      })
      .addCase(fetchInquiryById.rejected, (state) => {
        state.isDetailLoading = false;
      })
      // Update inquiry status
      .addCase(updateInquiryStatus.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
      })
      .addCase(updateInquiryStatus.fulfilled, (state, action) => {
        state.isUpdating = false;
        state.selectedInquiry = action.payload;
        const index = state.inquiries.findIndex((i) => i.id === action.payload.id);
        if (index !== -1) {
          state.inquiries[index] = action.payload;
        }
      })
      .addCase(updateInquiryStatus.rejected, (state, action) => {
        state.isUpdating = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearSelectedInquiry, clearInquiryError } = inquirySlice.actions;
export default inquirySlice.reducer;
