import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { IHotel, ICountry, IRegion, IRoom } from '@aurevia/shared-types';
import type { CreateHotelInput, UpdateHotelInput, HotelQueryInput, CreateRoomInput, UpdateRoomInput, RoomQueryInput } from '@aurevia/validation';
import * as hotelApi from '@/features/hotels/api/hotel.api';

// ─── State ─────────────────────────────────────────────────

export interface HotelState {
  hotels: IHotel[];
  hotelRooms: IRoom[];
  selectedRoom: IRoom | null;
  selectedHotel: IHotel | null;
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

const initialState: HotelState = {
  hotels: [],
  hotelRooms: [],
  selectedRoom: null,
  selectedHotel: null,
  countries: [],
  regions: [],
  pagination: null,
  isLoading: false,
  isSubmitting: false,
  error: null,
};

// ─── Async Thunks ──────────────────────────────────────────

export const fetchHotels = createAsyncThunk(
  'hotels/fetchAll',
  async (params: Partial<HotelQueryInput> = {}, { rejectWithValue }) => {
    try {
      return await hotelApi.listHotelsAdmin(params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load hotels');
    }
  },
);

export const fetchHotelById = createAsyncThunk(
  'hotels/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await hotelApi.getHotelByIdAdmin(id);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load hotel');
    }
  },
);

export const createHotel = createAsyncThunk(
  'hotels/create',
  async (data: CreateHotelInput, { rejectWithValue }) => {
    try {
      return await hotelApi.createHotel(data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to create hotel');
    }
  },
);

export const updateHotel = createAsyncThunk(
  'hotels/update',
  async ({ id, data }: { id: string; data: UpdateHotelInput }, { rejectWithValue }) => {
    try {
      return await hotelApi.updateHotel(id, data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to update hotel');
    }
  },
);

export const archiveHotel = createAsyncThunk(
  'hotels/archive',
  async (id: string, { rejectWithValue }) => {
    try {
      await hotelApi.archiveHotel(id);
      return id;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to archive hotel');
    }
  },
);

export const fetchCountries = createAsyncThunk(
  'hotels/fetchCountries',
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
  'hotels/fetchRegions',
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
  'hotels/fetchRooms',
  async ({ hotelId, params }: { hotelId: string; params?: Partial<RoomQueryInput> }, { rejectWithValue }) => {
    try {
      return await hotelApi.listRoomsAdmin(hotelId, params);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to load rooms');
    }
  },
);

export const createRoom = createAsyncThunk(
  'hotels/createRoom',
  async ({ hotelId, data }: { hotelId: string; data: CreateRoomInput }, { rejectWithValue }) => {
    try {
      return await hotelApi.createRoom(hotelId, data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to create room');
    }
  },
);

export const updateRoom = createAsyncThunk(
  'hotels/updateRoom',
  async ({ id, data }: { id: string; data: UpdateRoomInput }, { rejectWithValue }) => {
    try {
      return await hotelApi.updateRoom(id, data);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to update room');
    }
  },
);

export const archiveRoom = createAsyncThunk(
  'hotels/archiveRoom',
  async (id: string, { rejectWithValue }) => {
    try {
      await hotelApi.archiveRoom(id);
      return id;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      return rejectWithValue(err.response?.data?.error?.message || 'Failed to archive room');
    }
  },
);

// ─── Slice ─────────────────────────────────────────────────

const hotelSlice = createSlice({
  name: 'hotels',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearSelectedRoom(state) {
      state.selectedRoom = null;
    },
    clearSelected(state) {
      state.selectedHotel = null;
    },
    setSelectedHotel(state, action: PayloadAction<IHotel | null>) {
      state.selectedHotel = action.payload;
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

    // fetchHotelById
    builder
      .addCase(fetchHotelById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchHotelById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.selectedHotel = action.payload;
      })
      .addCase(fetchHotelById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // createHotel
    builder
      .addCase(createHotel.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(createHotel.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.hotels.unshift(action.payload);
      })
      .addCase(createHotel.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // updateHotel
    builder
      .addCase(updateHotel.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(updateHotel.fulfilled, (state, action) => {
        state.isSubmitting = false;
        const idx = state.hotels.findIndex((d) => d.id === action.payload?.id);
        if (idx !== -1 && action.payload) {
          state.hotels[idx] = action.payload;
        }
        if (state.selectedHotel?.id === action.payload?.id) {
          state.selectedHotel = action.payload ?? null;
        }
      })
      .addCase(updateHotel.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // archiveHotel (removes from list view)
    builder
      .addCase(archiveHotel.fulfilled, (state, action) => {
        state.hotels = state.hotels.filter((d) => d.id !== action.payload);
        if (state.selectedHotel?.id === action.payload) {
          state.selectedHotel = null;
        }
      })
      .addCase(archiveHotel.rejected, (state, action) => {
        state.error = action.payload as string;
      });

    
    // fetchRooms
    builder
      .addCase(fetchRooms.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchRooms.fulfilled, (state, action) => {
        state.isLoading = false;
        state.hotelRooms = action.payload.data;
      })
      .addCase(fetchRooms.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // createRoom
    builder
      .addCase(createRoom.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(createRoom.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.hotelRooms.unshift(action.payload);
      })
      .addCase(createRoom.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // updateRoom
    builder
      .addCase(updateRoom.pending, (state) => {
        state.isSubmitting = true;
        state.error = null;
      })
      .addCase(updateRoom.fulfilled, (state, action) => {
        state.isSubmitting = false;
        const idx = state.hotelRooms.findIndex((r) => r.id === action.payload?.id);
        if (idx !== -1 && action.payload) {
          state.hotelRooms[idx] = action.payload;
        }
      })
      .addCase(updateRoom.rejected, (state, action) => {
        state.isSubmitting = false;
        state.error = action.payload as string;
      });

    // archiveRoom
    builder
      .addCase(archiveRoom.fulfilled, (state, action) => {
        state.hotelRooms = state.hotelRooms.filter((r) => r.id !== action.payload);
      })
      .addCase(archiveRoom.rejected, (state, action) => {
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

export const { clearError, clearSelected, clearSelectedRoom, setSelectedHotel } = hotelSlice.actions;
export default hotelSlice.reducer;
