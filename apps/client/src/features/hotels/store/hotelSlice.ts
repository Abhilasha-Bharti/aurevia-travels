import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { IHotel, ICountry, IRegion } from '@aurevia/shared-types';
import type { HotelQueryInput, RoomQueryInput } from '@aurevia/validation';
import type { IRoom } from '@aurevia/shared-types';
import * as hotelApi from '@/features/hotels/api/hotel.api';

// ─── State ─────────────────────────────────────────────────

export interface ClientHotelState {
  hotels: IHotel[];
  hotelRooms: IRoom[];
  currentHotel: IHotel | null;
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

const initialState: ClientHotelState = {
  hotels: [],
  hotelRooms: [],
  currentHotel: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isDetailLoading: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchHotels = createAsyncThunk(
  'clientHotels/fetchAll',
  async (params: Partial<HotelQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await hotelApi.listHotels(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load hotels');
    }
  },
);

export const fetchHotelBySlug = createAsyncThunk(
  'clientHotels/fetchBySlug',
  async (slug: string, { rejectWithValue }) => {
    try {
      return await hotelApi.getHotelBySlug(slug);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Hotel not found');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'clientHotels/fetchCountries',
  async (_, { rejectWithValue }) => {
    try {
      return await hotelApi.listCountries();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load countries');
    }
  },
);

export const fetchRegions = createAsyncThunk(
  'clientHotels/fetchRegions',
  async (countryId: string | undefined, { rejectWithValue }) => {
    try {
      return await hotelApi.listRegions(countryId);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load regions');
    }
  },
);


export const fetchRooms = createAsyncThunk(
  'clientHotels/fetchRooms',
  async ({ hotelId, params }: { hotelId: string; params?: Partial<RoomQueryInput> }, { rejectWithValue }) => {
    try {
      return await hotelApi.listRooms(hotelId, params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load rooms');
    }
  },
);

// ─── Slice ─────────────────────────────────────────────────

const hotelSlice = createSlice({
  name: 'clientHotels',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearCurrent(state) {
      state.currentHotel = null;
    },
  },
  extraReducers: (builder) => {
    // fetchHotels
    builder
      .addCase(fetchHotels.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchHotels.fulfilled, (state, action) => {
        state.isLoading = false;
        state.hotels = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchHotels.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // fetchHotelBySlug
    builder
      .addCase(fetchHotelBySlug.pending, (state) => {
        state.isDetailLoading = true;
        state.error = null;
      })
      .addCase(fetchHotelBySlug.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.currentHotel = action.payload;
      })
      .addCase(fetchHotelBySlug.rejected, (state, action) => {
        state.isDetailLoading = false;
        state.error = action.payload as string;
      });

    
    // fetchRooms
    builder
      .addCase(fetchRooms.pending, (state) => {
        state.hotelRooms = [];
      })
      .addCase(fetchRooms.fulfilled, (state, action) => {
        state.hotelRooms = action.payload.data;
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

export const { clearError, clearCurrent } = hotelSlice.actions;
export default hotelSlice.reducer;
