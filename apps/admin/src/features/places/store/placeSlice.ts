import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { IPlace, ICountry, IRegion } from '@aurevia/shared-types';
import type { CreatePlaceInput, UpdatePlaceInput, PlaceQueryInput } from '@aurevia/validation';
import * as placeApi from '@/features/places/api/place.api';

// ─── State ─────────────────────────────────────────────────

export interface PlaceState {
  places: IPlace[];
  selectedPlace: IPlace | null;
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

const initialState: PlaceState = {
  places: [],
  selectedPlace: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isSubmitting: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchPlaces = createAsyncThunk(
  'places/fetchAll',
  async (params: Partial<PlaceQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await placeApi.listPlacesAdmin(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load places');
    }
  },
);

export const fetchPlaceById = createAsyncThunk(
  'places/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await placeApi.getPlaceByIdAdmin(id);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load place');
    }
  },
);

export const createPlace = createAsyncThunk(
  'places/create',
  async (data: CreatePlaceInput, { rejectWithValue }) => {
    try {
      return await placeApi.createPlace(data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to create place');
    }
  },
);

export const updatePlace = createAsyncThunk(
  'places/update',
  async ({ id, data }: { id: string; data: UpdatePlaceInput }, { rejectWithValue }) => {
    try {
      return await placeApi.updatePlace(id, data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to update place');
    }
  },
);

export const archivePlace = createAsyncThunk(
  'places/archive',
  async (id: string, { rejectWithValue }) => {
    try {
      await placeApi.archivePlace(id);
      return id;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to archive place');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'places/fetchCountries',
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
  'places/fetchRegions',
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
  name: 'places',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearSelected(state) {
      state.selectedPlace = null;
    },
    setSelectedPlace(state, action: PayloadAction<IPlace | null>) {
      state.selectedPlace = action.payload;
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

    // fetchPlaceById
    builder
      .addCase(fetchPlaceById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchPlaceById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.selectedPlace = action.payload;
      })
      .addCase(fetchPlaceById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // createPlace
    builder
      .addCase(createPlace.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(createPlace.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.places.unshift(action.payload);
      })
      .addCase(createPlace.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // updatePlace
    builder
      .addCase(updatePlace.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(updatePlace.fulfilled, (state, action) => {
        state.isSubmitting = false;
        const idx = state.places.findIndex((d) => d.id === action.payload?.id);
        if (idx !== -1 && action.payload) {
          state.places[idx] = action.payload;
        }
        if (state.selectedPlace?.id === action.payload?.id) {
          state.selectedPlace = action.payload ?? null;
        }
      })
      .addCase(updatePlace.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // archivePlace (removes from list view)
    builder
      .addCase(archivePlace.fulfilled, (state, action) => {
        state.places = state.places.filter((d) => d.id !== action.payload);
        if (state.selectedPlace?.id === action.payload) {
          state.selectedPlace = null;
        }
      })
      .addCase(archivePlace.rejected, (state, action) => {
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

export const { clearError, clearSelected, setSelectedPlace } = placeSlice.actions;
export default placeSlice.reducer;
