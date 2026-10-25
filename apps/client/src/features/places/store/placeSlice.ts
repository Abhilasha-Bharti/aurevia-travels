import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { IPlace, ICountry, IRegion } from '@aurevia/shared-types';
import type { PlaceQueryInput } from '@aurevia/validation';
import * as placeApi from '@/features/places/api/place.api';

// ─── State ─────────────────────────────────────────────────

export interface ClientPlaceState {
  places: IPlace[];
  currentPlace: IPlace | null;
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

const initialState: ClientPlaceState = {
  places: [],
  currentPlace: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isDetailLoading: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchPlaces = createAsyncThunk(
  'clientPlaces/fetchAll',
  async (params: Partial<PlaceQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await placeApi.listPlaces(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load places');
    }
  },
);

export const fetchPlaceBySlug = createAsyncThunk(
  'clientPlaces/fetchBySlug',
  async (slug: string, { rejectWithValue }) => {
    try {
      return await placeApi.getPlaceBySlug(slug);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Place not found');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'clientPlaces/fetchCountries',
  async (_, { rejectWithValue }) => {
    try {
      return await placeApi.listCountries();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load countries');
    }
  },
);

export const fetchRegions = createAsyncThunk(
  'clientPlaces/fetchRegions',
  async (countryId: string | undefined, { rejectWithValue }) => {
    try {
      return await placeApi.listRegions(countryId);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load regions');
    }
  },
);

// ─── Slice ─────────────────────────────────────────────────

const placeSlice = createSlice({
  name: 'clientPlaces',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearCurrent(state) {
      state.currentPlace = null;
    },
  },
  extraReducers: (builder) => {
    // fetchPlaces
    builder
      .addCase(fetchPlaces.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchPlaces.fulfilled, (state, action) => {
        state.isLoading = false;
        state.places = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchPlaces.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // fetchPlaceBySlug
    builder
      .addCase(fetchPlaceBySlug.pending, (state) => {
        state.isDetailLoading = true;
        state.error = null;
      })
      .addCase(fetchPlaceBySlug.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.currentPlace = action.payload;
      })
      .addCase(fetchPlaceBySlug.rejected, (state, action) => {
        state.isDetailLoading = false;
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

export const { clearError, clearCurrent } = placeSlice.actions;
export default placeSlice.reducer;
