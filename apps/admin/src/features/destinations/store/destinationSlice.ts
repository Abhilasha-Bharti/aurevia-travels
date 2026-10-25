import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { IDestination, ICountry, IRegion } from '@aurevia/shared-types';
import type { CreateDestinationInput, UpdateDestinationInput, DestinationQueryInput } from '@aurevia/validation';
import * as destinationApi from '@/features/destinations/api/destination.api';

// ─── State ─────────────────────────────────────────────────

export interface DestinationState {
  destinations: IDestination[];
  selectedDestination: IDestination | null;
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
  isSubmitting: boolean;
  error: string | null;
}

const initialState: DestinationState = {
  destinations: [],
  selectedDestination: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isSubmitting: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchDestinations = createAsyncThunk(
  'destinations/fetchAll',
  async (params: Partial<DestinationQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await destinationApi.listDestinationsAdmin(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load destinations');
    }
  },
);

export const fetchDestinationById = createAsyncThunk(
  'destinations/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await destinationApi.getDestinationByIdAdmin(id);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load destination');
    }
  },
);

export const createDestination = createAsyncThunk(
  'destinations/create',
  async (data: CreateDestinationInput, { rejectWithValue }) => {
    try {
      return await destinationApi.createDestination(data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to create destination');
    }
  },
);

export const updateDestination = createAsyncThunk(
  'destinations/update',
  async ({ id, data }: { id: string; data: UpdateDestinationInput }, { rejectWithValue }) => {
    try {
      return await destinationApi.updateDestination(id, data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to update destination');
    }
  },
);

export const archiveDestination = createAsyncThunk(
  'destinations/archive',
  async (id: string, { rejectWithValue }) => {
    try {
      await destinationApi.archiveDestination(id);
      return id;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to archive destination');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'destinations/fetchCountries',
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
  'destinations/fetchRegions',
  async (countryId: string | undefined, { rejectWithValue }) => {
    try {
      return await destinationApi.listRegions(countryId);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load regions');
    }
  },
);

// ─── Slice ─────────────────────────────────────────────────

const destinationSlice = createSlice({
  name: 'destinations',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearSelected(state) {
      state.selectedDestination = null;
    },
    setSelectedDestination(state, action: PayloadAction<IDestination | null>) {
      state.selectedDestination = action.payload;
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
        state.destinations = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchDestinations.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // fetchDestinationById
    builder
      .addCase(fetchDestinationById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchDestinationById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.selectedDestination = action.payload;
      })
      .addCase(fetchDestinationById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // createDestination
    builder
      .addCase(createDestination.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(createDestination.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.destinations.unshift(action.payload);
      })
      .addCase(createDestination.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // updateDestination
    builder
      .addCase(updateDestination.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(updateDestination.fulfilled, (state, action) => {
        state.isSubmitting = false;
        const idx = state.destinations.findIndex((d) => d.id === action.payload?.id);
        if (idx !== -1 && action.payload) {
          state.destinations[idx] = action.payload;
        }
        if (state.selectedDestination?.id === action.payload?.id) {
          state.selectedDestination = action.payload ?? null;
        }
      })
      .addCase(updateDestination.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // archiveDestination (removes from list view)
    builder
      .addCase(archiveDestination.fulfilled, (state, action) => {
        state.destinations = state.destinations.filter((d) => d.id !== action.payload);
        if (state.selectedDestination?.id === action.payload) {
          state.selectedDestination = null;
        }
      })
      .addCase(archiveDestination.rejected, (state, action) => {
        state.error = action.payload as string;
      });

    // fetchCountries
    builder.addCase(fetchCountries.fulfilled, (state, action) => {
      state.countries = action.payload;
    });

    // fetchRegions
    builder.addCase(fetchRegions.fulfilled, (state, action) => {
      state.regions = action.payload;
    });
  },
});

export const { clearError, clearSelected, setSelectedDestination } = destinationSlice.actions;
export default destinationSlice.reducer;
