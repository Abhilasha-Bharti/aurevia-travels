import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { IDestination, ICountry, IRegion } from '@aurevia/shared-types';
import type { DestinationQueryInput } from '@aurevia/validation';
import * as destinationApi from '@/features/destinations/api/destination.api';

// ─── State ─────────────────────────────────────────────────

export interface ClientDestinationState {
  destinations: IDestination[];
  currentDestination: IDestination | null;
  countries: ICountry[];
  regions: IRegion[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  } | null;
  isLoading: boolean;
  isDetailLoading: boolean;
  error: string | null;
}

const initialState: ClientDestinationState = {
  destinations: [],
  currentDestination: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isDetailLoading: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchDestinations = createAsyncThunk(
  'clientDestinations/fetchAll',
  async (params: Partial<DestinationQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await destinationApi.listDestinations(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load destinations');
    }
  },
);

export const fetchDestinationBySlug = createAsyncThunk(
  'clientDestinations/fetchBySlug',
  async (slug: string, { rejectWithValue }) => {
    try {
      return await destinationApi.getDestinationBySlug(slug);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Destination not found');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'clientDestinations/fetchCountries',
  async (_, { rejectWithValue }) => {
    try {
      return await destinationApi.listCountries();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load countries');
    }
  },
);

export const fetchRegions = createAsyncThunk(
  'clientDestinations/fetchRegions',
  async (countryId: string | undefined, { rejectWithValue }) => {
    try {
      return await destinationApi.listRegions(countryId);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load regions');
    }
  },
);

// ─── Helpers ───────────────────────────────────────────────

function normalizeId<T extends { id?: string; _id?: string }>(item: T): T {
  const resolvedId = item.id || item._id;
  if (!resolvedId || item.id === resolvedId) return item;
  return { ...item, id: resolvedId };
}

// ─── Slice ─────────────────────────────────────────────────

const destinationSlice = createSlice({
  name: 'clientDestinations',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearCurrent(state) {
      state.currentDestination = null;
    },
  },
  extraReducers: (builder) => {
    // fetchDestinations
    builder
      .addCase(fetchDestinations.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchDestinations.fulfilled, (state, action) => {
        state.isLoading = false;
        state.destinations = action.payload.data.map(normalizeId);
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchDestinations.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // fetchDestinationBySlug
    builder
      .addCase(fetchDestinationBySlug.pending, (state) => {
        state.isDetailLoading = true;
        state.error = null;
      })
      .addCase(fetchDestinationBySlug.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.currentDestination = action.payload ? normalizeId(action.payload) : null;
      })
      .addCase(fetchDestinationBySlug.rejected, (state, action) => {
        state.isDetailLoading = false;
        state.error = action.payload as string;
      });

    // fetchCountries
    builder.addCase(fetchCountries.fulfilled, (state, action) => {
      state.countries = action.payload.map(normalizeId);
    });

    // fetchRegions
    builder.addCase(fetchRegions.fulfilled, (state, action) => {
      state.regions = action.payload.map(normalizeId);
    });
  },
});

export const { clearError, clearCurrent } = destinationSlice.actions;
export default destinationSlice.reducer;
