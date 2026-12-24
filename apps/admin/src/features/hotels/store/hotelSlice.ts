import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { IHotel, ICountry, IRegion, IRoom } from '@aurevia/shared-types';
import type {
  CreateHotelInput,
  UpdateHotelInput,
  HotelQueryInput,
  CreateRoomInput,
  UpdateRoomInput,
  RoomQueryInput,
} from '@aurevia/validation';
import * as hotelApi from '@/features/hotels/api/hotel.api';

// ─── State ─────────────────────────────────────────────────

export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface HotelState {
  hotels: IHotel[];
  hotelRooms: IRoom[];
  roomsHotelId: string | null;
  activeRoomsRequestId: string | null;
  selectedRoom: IRoom | null;
  selectedHotel: IHotel | null;
  countries: ICountry[];
  regions: IRegion[];
  pagination: PaginationState | null;
  roomPagination: PaginationState | null;
  isLoading: boolean;
  isDetailLoading: boolean;
  isRoomsLoading: boolean;
  isSubmitting: boolean;
  isRoomSubmitting: boolean;
  error: string | null;
  detailError: string | null;
  detailErrorStatus: number | null;
  roomsError: string | null;
}

const initialState: HotelState = {
  hotels: [],
  hotelRooms: [],
  roomsHotelId: null,
  activeRoomsRequestId: null,
  selectedRoom: null,
  selectedHotel: null,
  countries: [],
  regions: [],
  pagination: null,
  roomPagination: null,
  isLoading: false,
  isDetailLoading: false,
  isRoomsLoading: false,
  isSubmitting: false,
  isRoomSubmitting: false,
  error: null,
  detailError: null,
  detailErrorStatus: null,
  roomsError: null,
};

interface RejectedDetailError {
  message: string;
  status: number | null;
}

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

export const fetchHotelById = createAsyncThunk<
  IHotel,
  string,
  { rejectValue: RejectedDetailError }
>(
  'hotels/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await hotelApi.getHotelByIdAdmin(id);
    } catch (error: unknown) {
      const err = error as {
        response?: { status?: number; data?: { error?: { message?: string } } };
      };
      return rejectWithValue({
        message: err.response?.data?.error?.message || 'Failed to load hotel',
        status: err.response?.status ?? null,
      });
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
  async (
    { hotelId, params }: { hotelId: string; params?: Partial<RoomQueryInput> },
    { rejectWithValue },
  ) => {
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
      state.detailError = null;
      state.detailErrorStatus = null;
    },
    clearRoomsError(state) {
      state.roomsError = null;
    },
    clearRooms(state) {
      state.hotelRooms = [];
      state.roomPagination = null;
      state.roomsHotelId = null;
      state.activeRoomsRequestId = null;
      state.roomsError = null;
    },
    clearSelectedRoom(state) {
      state.selectedRoom = null;
    },
    clearSelected(state) {
      state.selectedHotel = null;
      state.detailError = null;
      state.detailErrorStatus = null;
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
        state.isDetailLoading = true;
        state.isLoading = true;
        state.detailError = null;
        state.detailErrorStatus = null;
      })
      .addCase(fetchHotelById.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.isLoading = false;
        state.selectedHotel = action.payload;
        state.detailError = null;
        state.detailErrorStatus = null;
      })
      .addCase(fetchHotelById.rejected, (state, action) => {
        state.isDetailLoading = false;
        state.isLoading = false;
        state.selectedHotel = null;
        const msg = action.payload?.message ?? 'Failed to load hotel';
        state.detailError = msg;
        state.detailErrorStatus = action.payload?.status ?? null;
        state.error = msg;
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

    // archiveHotel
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

    // fetchRooms — hotel-scoped and request-tracked so stale responses never leak
    builder
      .addCase(fetchRooms.pending, (state, action) => {
        state.isRoomsLoading = true;
        state.roomsError = null;
        state.activeRoomsRequestId = action.meta.requestId;
        if (state.roomsHotelId !== action.meta.arg.hotelId) {
          state.roomsHotelId = action.meta.arg.hotelId;
          state.hotelRooms = [];
          state.roomPagination = null;
        }
      })
      .addCase(fetchRooms.fulfilled, (state, action) => {
        if (
          state.activeRoomsRequestId !== action.meta.requestId ||
          state.roomsHotelId !== action.meta.arg.hotelId
        ) {
          return;
        }
        state.isRoomsLoading = false;
        state.hotelRooms = action.payload.data;
        state.roomPagination = action.payload.pagination ?? null;
      })
      .addCase(fetchRooms.rejected, (state, action) => {
        if (state.activeRoomsRequestId !== action.meta.requestId) {
          return;
        }
        state.isRoomsLoading = false;
        state.hotelRooms = [];
        state.roomPagination = null;
        state.roomsError = action.payload as string;
      });

    // createRoom — only prepend if the created room belongs to the currently loaded hotel
    builder
      .addCase(createRoom.pending, (state) => {
        state.isRoomSubmitting = true;
        state.isSubmitting = true;
        state.roomsError = null;
      })
      .addCase(createRoom.fulfilled, (state, action) => {
        state.isRoomSubmitting = false;
        state.isSubmitting = false;
        if (action.payload && state.roomsHotelId === action.payload.hotelId) {
          state.hotelRooms.unshift(action.payload);
        }
      })
      .addCase(createRoom.rejected, (state, action) => {
        state.isRoomSubmitting = false;
        state.isSubmitting = false;
        state.roomsError = action.payload as string;
      });

    // updateRoom — update in place only if still in active hotel, else remove if reassigned away
    builder
      .addCase(updateRoom.pending, (state) => {
        state.isRoomSubmitting = true;
        state.isSubmitting = true;
        state.roomsError = null;
      })
      .addCase(updateRoom.fulfilled, (state, action) => {
        state.isRoomSubmitting = false;
        state.isSubmitting = false;
        const updated = action.payload;
        if (!updated) return;

        if (state.roomsHotelId !== null && updated.hotelId !== state.roomsHotelId) {
          state.hotelRooms = state.hotelRooms.filter((r) => r.id !== updated.id);
          return;
        }

        const idx = state.hotelRooms.findIndex((r) => r.id === updated.id);
        if (idx !== -1) {
          state.hotelRooms[idx] = updated;
        }
      })
      .addCase(updateRoom.rejected, (state, action) => {
        state.isRoomSubmitting = false;
        state.isSubmitting = false;
        state.roomsError = action.payload as string;
      });

    // archiveRoom
    builder
      .addCase(archiveRoom.fulfilled, (state, action) => {
        state.hotelRooms = state.hotelRooms.filter((r) => r.id !== action.payload);
      })
      .addCase(archiveRoom.rejected, (state, action) => {
        state.roomsError = action.payload as string;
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

export const {
  clearError,
  clearRooms,
  clearRoomsError,
  clearSelected,
  clearSelectedRoom,
  setSelectedHotel,
} = hotelSlice.actions;
export default hotelSlice.reducer;
