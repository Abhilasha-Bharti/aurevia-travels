// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  RolePermissions,
  UserRole,
  UserStatus,
  type AuthUser,
  type IHotel,
  type IRoom,
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import placeReducer from '@/features/places/store/placeSlice';
import hotelReducer from '../store/hotelSlice';
import * as hotelApi from '../api/hotel.api';
import { RoomsManager } from '../components/RoomsManager';
import { RoomListPage } from '../pages/RoomListPage';

vi.mock('../api/hotel.api', () => ({
  listHotelsAdmin: vi.fn(),
  getHotelByIdAdmin: vi.fn(),
  createHotel: vi.fn(),
  updateHotel: vi.fn(),
  archiveHotel: vi.fn(),
  listCountries: vi.fn(),
  listRegions: vi.fn(),
  listHotelMedia: vi.fn(),
  uploadHotelMedia: vi.fn(),
  updateHotelMedia: vi.fn(),
  deleteHotelMedia: vi.fn(),
  reorderHotelMedia: vi.fn(),
  listRoomsAdmin: vi.fn(),
  getRoomByIdAdmin: vi.fn(),
  createRoom: vi.fn(),
  updateRoom: vi.fn(),
  archiveRoom: vi.fn(),
}));

function buildUser(role: AuthUser['role']): AuthUser {
  return {
    id: `${role}-1`,
    email: `${role}@aurevia.com`,
    firstName: 'Karan',
    lastName: 'Verma',
    role,
    status: UserStatus.ACTIVE,
    permissions: RolePermissions[role],
  };
}

const MOCK_HOTEL: IHotel = {
  id: 'hotel-1',
  destinationId: 'dest-1',
  name: 'Rambagh Palace',
  slug: 'rambagh-palace',
  amenities: ['Pool'],
  media: [],
  status: 'published',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_HOTEL_2: IHotel = {
  ...MOCK_HOTEL,
  id: 'hotel-2',
  name: 'Taj Falaknuma Palace',
  slug: 'taj-falaknuma-palace',
};

const MOCK_ROOM: IRoom = {
  id: 'room-1',
  hotelId: 'hotel-1',
  name: 'Peacock Suite',
  description: 'Heritage suite overlooking palace courtyard.',
  occupancy: { adults: 2, children: 1 },
  bedType: 'King',
  amenities: ['Butler Service', 'Balcony'],
  media: [],
  status: 'published',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function createTestStore(user: AuthUser) {
  return configureStore({
    reducer: {
      auth: authReducer,
      destinations: destinationReducer,
      places: placeReducer,
      hotels: hotelReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ immutableCheck: false, serializableCheck: false }),
    preloadedState: {
      auth: {
        user,
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
        error: null,
      },
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('Rooms Module — Listing, Hotel Association, Numeric Validation & Permissions', () => {
  it('renders RoomListPage with real hotel selector and room occupancy capacity', async () => {
    vi.mocked(hotelApi.listHotelsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_HOTEL, MOCK_HOTEL_2],
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(hotelApi.getHotelByIdAdmin).mockResolvedValue(MOCK_HOTEL);
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_ROOM],
      pagination: { page: 1, limit: 15, total: 20, totalPages: 2, hasNext: true, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels/hotel-1/rooms']}>
          <Routes>
            <Route path="/rooms" element={<RoomListPage />} />
            <Route path="/hotels/:hotelId/rooms" element={<RoomListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Peacock Suite').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('Rambagh Palace').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 Adults/).length).toBeGreaterThan(0);
  });

  it('filters rooms by status and paginates server queries', async () => {
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_ROOM],
      pagination: { page: 1, limit: 15, total: 20, totalPages: 2, hasNext: true, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <RoomsManager hotelId="hotel-1" hotelName="Rambagh Palace" hotels={[MOCK_HOTEL, MOCK_HOTEL_2]} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Peacock Suite').length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByLabelText('Filter rooms by status'), {
      target: { value: 'published' },
    });
    await waitFor(() => {
      expect(hotelApi.listRoomsAdmin).toHaveBeenLastCalledWith(
        'hotel-1',
        expect.objectContaining({ status: 'published', page: 1 }),
      );
    });

    fireEvent.click(document.getElementById('rooms-next-page') as HTMLElement);
    await waitFor(() => {
      expect(hotelApi.listRoomsAdmin).toHaveBeenLastCalledWith(
        'hotel-1',
        expect.objectContaining({ page: 2 }),
      );
    });
  });

  it('archives room cleanly via ConfirmDialog', async () => {
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_ROOM],
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(hotelApi.archiveRoom).mockResolvedValue(undefined);

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <RoomsManager hotelId="hotel-1" hotelName="Rambagh Palace" hotels={[MOCK_HOTEL]} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Peacock Suite').length).toBeGreaterThan(0);
    });

    fireEvent.click(document.getElementById('archive-room-room-1') as HTMLElement);
    expect(screen.getByText('Archive room?')).toBeInTheDocument();
    fireEvent.click(document.getElementById('archive-room-confirm-btn') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.archiveRoom).toHaveBeenCalledWith('room-1');
    });
  });

  it('validates occupancy numeric rules in RoomFormModal', async () => {
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.MANAGER));
    render(
      <Provider store={store}>
        <RoomsManager
          hotelId="hotel-1"
          hotelName="Rambagh Palace"
          hotels={[MOCK_HOTEL, MOCK_HOTEL_2]}
        />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('No rooms found')).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('add-room-btn') as HTMLElement);
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument();

    fireEvent.change(document.getElementById('room-adults') as HTMLInputElement, {
      target: { value: '0' },
    });
    fireEvent.change(document.getElementById('room-children') as HTMLInputElement, {
      target: { value: '25' },
    });
    fireEvent.click(document.getElementById('room-form-submit') as HTMLElement);

    expect(screen.getByText('Room name is required')).toBeInTheDocument();
    expect(screen.getByText('Max adults must be a whole number between 1 and 20.')).toBeInTheDocument();
    expect(screen.getByText('Max children must be a whole number between 0 and 20.')).toBeInTheDocument();
    expect(hotelApi.createRoom).not.toHaveBeenCalled();
  });

  it('creates room with selected hotel in RoomFormModal', async () => {
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });
    vi.mocked(hotelApi.createRoom).mockResolvedValue(MOCK_ROOM);

    const store = createTestStore(buildUser(UserRole.MANAGER));
    render(
      <Provider store={store}>
        <RoomsManager
          hotelId="hotel-1"
          hotelName="Rambagh Palace"
          hotels={[MOCK_HOTEL, MOCK_HOTEL_2]}
        />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('No rooms found')).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('add-room-btn') as HTMLElement);
    const hotelSelect = document.getElementById('room-hotel-id') as HTMLSelectElement;
    expect(hotelSelect.value).toBe('hotel-1');
    fireEvent.change(hotelSelect, { target: { value: 'hotel-2' } });

    fireEvent.change(document.getElementById('room-name') as HTMLInputElement, {
      target: { value: 'Sukh Niwas Suite' },
    });
    fireEvent.change(document.getElementById('room-adults') as HTMLInputElement, {
      target: { value: '3' },
    });
    fireEvent.change(document.getElementById('room-children') as HTMLInputElement, {
      target: { value: '1' },
    });
    fireEvent.change(document.getElementById('room-bed-type') as HTMLInputElement, {
      target: { value: 'King' },
    });
    fireEvent.click(document.getElementById('room-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.createRoom).toHaveBeenCalledWith(
        'hotel-2',
        expect.objectContaining({
          hotelId: 'hotel-2',
          name: 'Sukh Niwas Suite',
          bedType: 'King',
          occupancy: { adults: 3, children: 1 },
        }),
      );
    });
  });

  it('scopes Add, Edit, and Archive room actions strictly to user permissions and recovers from errors', async () => {
    vi.mocked(hotelApi.listRoomsAdmin)
      .mockRejectedValueOnce({ response: { data: { error: { message: 'Room feed failed' } } } })
      .mockResolvedValueOnce({
        success: true,
        data: [MOCK_ROOM],
        pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      });

    // Operations Executive: has ROOMS_UPDATE + ACCOMMODATIONS_UPDATE, lacks CREATE and DELETE
    const opsStore = createTestStore(buildUser(UserRole.OPERATIONS_EXECUTIVE));
    render(
      <Provider store={opsStore}>
        <RoomsManager hotelId="hotel-1" hotelName="Rambagh Palace" hotels={[MOCK_HOTEL]} />
      </Provider>,
    );

    expect(screen.queryByRole('button', { name: 'Add Room' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Room feed failed')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getAllByText('Peacock Suite').length).toBeGreaterThan(0);
    });

    expect(document.getElementById('edit-room-room-1')).toBeInTheDocument();
    expect(document.getElementById('archive-room-room-1')).not.toBeInTheDocument();
  });

  it('prevents cross-hotel room leakage on reassignment, external creation, and failed hotel reload (MED-03)', async () => {
    vi.mocked(hotelApi.listRoomsAdmin)
      .mockResolvedValueOnce({
        success: true,
        data: [MOCK_ROOM],
        pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      })
      .mockResolvedValueOnce({
        success: true,
        data: [],
        pagination: { page: 1, limit: 15, total: 0, totalPages: 1, hasNext: false, hasPrev: false },
      })
      .mockRejectedValueOnce({
        response: { status: 500, data: { error: { message: 'Hotel B rooms unreachable' } } },
      });

    vi.mocked(hotelApi.updateRoom).mockResolvedValueOnce({
      ...MOCK_ROOM,
      hotelId: 'hotel-2',
    });
    vi.mocked(hotelApi.createRoom).mockResolvedValueOnce({
      ...MOCK_ROOM,
      id: 'room-2',
      hotelId: 'hotel-2',
      name: 'Nizam Suite',
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    const { rerender } = render(
      <Provider store={store}>
        <RoomsManager
          hotelId="hotel-1"
          hotelName="Rambagh Palace"
          hotels={[MOCK_HOTEL, MOCK_HOTEL_2]}
        />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Peacock Suite').length).toBeGreaterThan(0);
    });

    // Reassign room from hotel-1 -> hotel-2 removes it from hotel-1 immediately
    fireEvent.click(document.getElementById('edit-room-room-1') as HTMLElement);
    fireEvent.change(document.getElementById('room-hotel-id') as HTMLSelectElement, {
      target: { value: 'hotel-2' },
    });
    fireEvent.click(document.getElementById('room-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.updateRoom).toHaveBeenCalledWith(
        'room-1',
        expect.objectContaining({ hotelId: 'hotel-2' }),
      );
    });
    expect(store.getState().hotels.hotelRooms).toHaveLength(0);
    await waitFor(() => {
      expect(screen.getByText(/Room moved to Taj Falaknuma Palace/)).toBeInTheDocument();
    });

    // Creating a room assigned to hotel-2 while viewing hotel-1 must NOT pollute hotel-1 state
    fireEvent.click(screen.getByRole('button', { name: 'Add First Room' }));
    fireEvent.change(document.getElementById('room-hotel-id') as HTMLSelectElement, {
      target: { value: 'hotel-2' },
    });
    fireEvent.change(document.getElementById('room-name') as HTMLInputElement, {
      target: { value: 'Nizam Suite' },
    });
    fireEvent.click(document.getElementById('room-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.createRoom).toHaveBeenCalledWith(
        'hotel-2',
        expect.objectContaining({ name: 'Nizam Suite' }),
      );
    });
    expect(store.getState().hotels.hotelRooms).toHaveLength(0);
    expect(screen.queryByText('Nizam Suite')).not.toBeInTheDocument();

    // Switching to hotel-2 when reload fails keeps hotel-1 data cleared
    rerender(
      <Provider store={store}>
        <RoomsManager
          hotelId="hotel-2"
          hotelName="Taj Falaknuma Palace"
          hotels={[MOCK_HOTEL, MOCK_HOTEL_2]}
        />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Hotel B rooms unreachable')).toBeInTheDocument();
    });
    expect(screen.queryByText('Peacock Suite')).not.toBeInTheDocument();
  });

  it('shows ErrorState instead of RoomsManager when RoomListPage :hotelId lookup fails (MED-04)', async () => {
    vi.mocked(hotelApi.listHotelsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_HOTEL],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(hotelApi.getHotelByIdAdmin).mockRejectedValueOnce({
      response: { status: 404, data: { error: { message: 'Hotel record not found' } } },
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels/invalid-id/rooms']}>
          <Routes>
            <Route path="/rooms" element={<RoomListPage />} />
            <Route path="/hotels/:hotelId/rooms" element={<RoomListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Hotel not found')).toBeInTheDocument();
    });
    expect(screen.getByText('Hotel record not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Available Hotels' })).toHaveAttribute(
      'href',
      '/rooms',
    );
    expect(hotelApi.listRoomsAdmin).not.toHaveBeenCalled();
  });
});
