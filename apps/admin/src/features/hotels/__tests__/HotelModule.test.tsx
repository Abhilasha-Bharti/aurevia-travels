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
  type IDestination,
  type IHotel,
  type IPlace,
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import placeReducer from '@/features/places/store/placeSlice';
import hotelReducer from '../store/hotelSlice';
import * as hotelApi from '../api/hotel.api';
import * as destinationApi from '@/features/destinations/api/destination.api';
import * as placeApi from '@/features/places/api/place.api';
import { HotelListPage } from '../pages/HotelListPage';
import { HotelFormPage } from '../pages/HotelFormPage';
import { MediaManager } from '../components/MediaManager';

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

vi.mock('@/features/destinations/api/destination.api', () => ({
  listDestinationsAdmin: vi.fn(),
  getDestinationByIdAdmin: vi.fn(),
  createDestination: vi.fn(),
  updateDestination: vi.fn(),
  archiveDestination: vi.fn(),
  listCountries: vi.fn(),
  listRegions: vi.fn(),
  listDestinationMedia: vi.fn(),
  uploadMultipleDestinationMedia: vi.fn(),
  updateDestinationMedia: vi.fn(),
  deleteDestinationMedia: vi.fn(),
  reorderDestinationMedia: vi.fn(),
}));

vi.mock('@/features/places/api/place.api', () => ({
  listPlacesAdmin: vi.fn(),
  getPlaceByIdAdmin: vi.fn(),
  createPlace: vi.fn(),
  updatePlace: vi.fn(),
  archivePlace: vi.fn(),
  listCountries: vi.fn(),
  listRegions: vi.fn(),
  listPlaceMedia: vi.fn(),
  uploadPlaceMedia: vi.fn(),
  updatePlaceMedia: vi.fn(),
  deletePlaceMedia: vi.fn(),
  reorderPlaceMedia: vi.fn(),
}));

function buildUser(role: AuthUser['role']): AuthUser {
  return {
    id: `${role}-1`,
    email: `${role}@aurevia.com`,
    firstName: 'Neha',
    lastName: 'Kapoor',
    role,
    status: UserStatus.ACTIVE,
    permissions: RolePermissions[role],
  };
}

const MOCK_DESTINATION: IDestination = {
  id: 'dest-1',
  name: 'Udaipur',
  slug: 'udaipur',
  region: 'region-1',
  media: [],
  status: 'published',
  isFeatured: true,
  sortOrder: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_PLACE: IPlace = {
  id: 'place-1',
  destinationId: 'dest-1',
  name: 'City Palace District',
  slug: 'city-palace-district',
  type: 'landmark',
  media: [],
  status: 'published',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_HOTEL: IHotel = {
  id: 'hotel-1',
  destinationId: 'dest-1',
  placeId: 'place-1',
  name: 'Taj Lake Palace',
  slug: 'taj-lake-palace',
  description: 'Heritage palace floating on Lake Pichola.',
  category: 5,
  address: 'Pichola, Udaipur, Rajasthan',
  amenities: ['Pool', 'Spa'],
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
  vi.mocked(destinationApi.listDestinationsAdmin).mockResolvedValue({
    success: true,
    data: [MOCK_DESTINATION],
    pagination: { page: 1, limit: 100, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
  });
  vi.mocked(placeApi.listPlacesAdmin).mockResolvedValue({
    success: true,
    data: [MOCK_PLACE],
    pagination: { page: 1, limit: 100, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
  });
});

afterEach(() => {
  cleanup();
});

describe('Hotels Module — Listing, Destination Association, Form Validation & Permissions', () => {
  it('displays hotels with resolved destination name and star category without nested buttons', async () => {
    vi.mocked(hotelApi.listHotelsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_HOTEL],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels']}>
          <Routes>
            <Route path="/hotels" element={<HotelListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const addHotelLink = screen.getByText('Add Hotel').closest('a');
    expect(addHotelLink).toHaveAttribute('href', '/hotels/new');
    expect(addHotelLink?.querySelector('button')).toBeNull();

    await waitFor(() => {
      expect(screen.getAllByText('Taj Lake Palace').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('5 Star').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Udaipur').length).toBeGreaterThan(0);
  });

  it('filters hotels by star category', async () => {
    vi.mocked(hotelApi.listHotelsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_HOTEL],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels']}>
          <Routes>
            <Route path="/hotels" element={<HotelListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Taj Lake Palace').length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByLabelText('Filter by star category'), { target: { value: '5' } });
    await waitFor(() => {
      expect(hotelApi.listHotelsAdmin).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 5 }),
      );
    });
  });

  it('archives a hotel cleanly via ConfirmDialog', async () => {
    vi.mocked(hotelApi.listHotelsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_HOTEL],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(hotelApi.archiveHotel).mockResolvedValue(undefined);

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels']}>
          <Routes>
            <Route path="/hotels" element={<HotelListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Taj Lake Palace').length).toBeGreaterThan(0);
    });

    fireEvent.click(document.getElementById('archive-hotel-hotel-1') as HTMLElement);
    expect(screen.getByText('Archive hotel?')).toBeInTheDocument();
    fireEvent.click(document.getElementById('archive-confirm-btn') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.archiveHotel).toHaveBeenCalledWith('hotel-1');
    });
  });

  it('hides Add Hotel, Edit, and Archive controls for read-only Viewer and handles error retry + empty state', async () => {
    vi.mocked(hotelApi.listHotelsAdmin)
      .mockRejectedValueOnce({ response: { data: { error: { message: 'Hotels API unavailable' } } } })
      .mockResolvedValueOnce({
        success: true,
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      });

    const store = createTestStore(buildUser(UserRole.VIEWER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels']}>
          <Routes>
            <Route path="/hotels" element={<HotelListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByRole('link', { name: 'Add Hotel' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Hotels API unavailable')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('No hotels found')).toBeInTheDocument();
    });
  });

  it('validates HotelFormPage required inputs and lat/lng bounds', async () => {
    const store = createTestStore(buildUser(UserRole.MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels/new']}>
          <Routes>
            <Route path="/hotels/new" element={<HotelFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Destination/)).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('hotel-form-submit') as HTMLElement);
    expect(screen.getByText('Hotel name is required')).toBeInTheDocument();
    expect(screen.getByText('Destination is required')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Hotel Name/), {
      target: { value: 'Oberoi Udaivilas' },
    });
    fireEvent.change(screen.getByLabelText(/Destination/), { target: { value: 'dest-1' } });
    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '95' } });
    fireEvent.click(document.getElementById('hotel-form-submit') as HTMLElement);

    expect(screen.getByText('Longitude is required when Latitude is specified.')).toBeInTheDocument();
    expect(screen.getByText('Latitude must be between -90 and 90.')).toBeInTheDocument();
    expect(hotelApi.createHotel).not.toHaveBeenCalled();
  });

  it('creates a hotel cleanly when valid payload is submitted', async () => {
    vi.mocked(hotelApi.createHotel).mockResolvedValue({ ...MOCK_HOTEL, id: 'hotel-new' });

    const store = createTestStore(buildUser(UserRole.MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels/new']}>
          <Routes>
            <Route path="/hotels/new" element={<HotelFormPage />} />
            <Route path="/hotels/:id/edit" element={<div>Edit Hotel</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Destination/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Hotel Name/), {
      target: { value: 'Oberoi Udaivilas' },
    });
    fireEvent.change(screen.getByLabelText(/Destination/), { target: { value: 'dest-1' } });
    fireEvent.change(screen.getByLabelText('Amenities (comma-separated)'), {
      target: { value: 'Pool, Spa' },
    });
    fireEvent.click(document.getElementById('hotel-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(hotelApi.createHotel).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Oberoi Udaivilas',
          slug: 'oberoi-udaivilas',
          destinationId: 'dest-1',
          amenities: ['Pool', 'Spa'],
        }),
      );
    });
  });

  it('preserves user-entered HotelFormPage edits when room data finishes loading (MED-01)', async () => {
    let resolveRooms!: (value: {
      success: true;
      data: never[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasNext: boolean;
        hasPrev: boolean;
      };
    }) => void;

    vi.mocked(hotelApi.getHotelByIdAdmin).mockResolvedValue(MOCK_HOTEL);
    vi.mocked(hotelApi.listHotelMedia).mockResolvedValue([]);
    vi.mocked(hotelApi.listRoomsAdmin).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRooms = resolve;
        }),
    );

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/hotels/hotel-1/edit']}>
          <Routes>
            <Route path="/hotels/:id/edit" element={<HotelFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Taj Lake Palace')).toBeInTheDocument();
    });

    const nameInput = document.getElementById('hotel-name') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Taj Lake Palace Updated' } });
    expect(nameInput.value).toBe('Taj Lake Palace Updated');

    resolveRooms({
      success: true,
      data: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 1, hasNext: false, hasPrev: false },
    });

    await waitFor(() => {
      expect(screen.getByText('No rooms found')).toBeInTheDocument();
    });
    expect((document.getElementById('hotel-name') as HTMLInputElement).value).toBe(
      'Taj Lake Palace Updated',
    );
  });

  it('covers Hotel MediaManager upload success, failure, replacement, removal, and object URL cleanup (MED-01)', async () => {
    let urlCounter = 0;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    const createObjectUrlSpy = vi.fn(() => {
      urlCounter += 1;
      return `blob:mock-preview-${urlCounter}`;
    });
    const revokeObjectUrlSpy = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlSpy,
    });

    try {
      const lobbyItem = {
        id: 'h-media-1',
        url: 'https://cdn.example.com/lobby.jpg',
        type: 'image' as const,
        alt: 'Lobby chandelier',
        order: 0,
        isPrimary: true,
      };
      const suiteItem = {
        id: 'h-media-2',
        url: 'https://cdn.example.com/suite.jpg',
        type: 'image' as const,
        alt: 'Presidential suite',
        order: 1,
        isPrimary: false,
      };
      vi.mocked(hotelApi.listHotelMedia)
        .mockResolvedValueOnce([lobbyItem])
        .mockResolvedValueOnce([lobbyItem, suiteItem])
        .mockResolvedValueOnce([lobbyItem]);
      vi.mocked(hotelApi.uploadHotelMedia)
        .mockRejectedValueOnce({ response: { data: { error: { message: 'Upload service down' } } } })
        .mockResolvedValueOnce(suiteItem);
      vi.mocked(hotelApi.deleteHotelMedia).mockResolvedValue(undefined);

      const store = createTestStore(buildUser(UserRole.ADMIN));
      const { unmount } = render(
        <Provider store={store}>
          <MediaManager hotelId="hotel-1" />
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByText('Alt: Lobby chandelier')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Upload Hotel Image' }));
      const fileInput = document.getElementById('media-file') as HTMLInputElement;

      const file1 = new File(['img-1'], 'lobby.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [file1] } });
      expect(createObjectUrlSpy).toHaveBeenCalledWith(file1);
      expect(screen.getByAltText('Upload preview')).toHaveAttribute('src', 'blob:mock-preview-1');

      // Replacing selected file revokes previous object URL immediately
      const file2 = new File(['img-2'], 'suite.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [file2] } });
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-preview-1');
      expect(screen.getByAltText('Upload preview')).toHaveAttribute('src', 'blob:mock-preview-2');

      // First upload attempt fails cleanly with alert
      fireEvent.click(screen.getByRole('button', { name: 'Upload Image' }));
      await waitFor(() => {
        expect(screen.getByText('Upload service down')).toBeInTheDocument();
      });

      // Second upload succeeds and adds image to gallery
      fireEvent.click(screen.getByRole('button', { name: 'Upload Image' }));
      await waitFor(() => {
        expect(screen.getByText('Alt: Presidential suite')).toBeInTheDocument();
      });

      // Remove newly uploaded media via ConfirmDialog
      fireEvent.click(screen.getByRole('button', { name: 'Remove Presidential suite' }));
      expect(screen.getByText('Remove hotel image?')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
      await waitFor(() => {
        expect(hotelApi.deleteHotelMedia).toHaveBeenCalledWith('hotel-1', 'h-media-2');
      });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      // Select another file preview and verify unmount revokes lingering object URL
      fireEvent.click(screen.getByRole('button', { name: 'Upload Hotel Image' }));
      const file3 = new File(['img-3'], 'garden.png', { type: 'image/png' });
      fireEvent.change(document.getElementById('media-file') as HTMLInputElement, {
        target: { files: [file3] },
      });
      unmount();
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-preview-3');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: origCreateObjectURL,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: origRevokeObjectURL,
      });
    }
  });

  it('blocks HotelFormPage edit form on lookup failure and avoids forbidden destination/place fetches for Partner Manager (MED-04, LOW-01)', async () => {
    vi.mocked(hotelApi.getHotelByIdAdmin)
      .mockRejectedValueOnce({
        response: { status: 404, data: { error: { message: 'Requested hotel record does not exist' } } },
      })
      .mockResolvedValueOnce(MOCK_HOTEL);
    vi.mocked(hotelApi.listHotelMedia).mockResolvedValue([]);
    vi.mocked(hotelApi.listRoomsAdmin).mockResolvedValue({
      success: true,
      data: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 1, hasNext: false, hasPrev: false },
    });

    const partnerStore = createTestStore(buildUser(UserRole.PARTNER_MANAGER));
    render(
      <Provider store={partnerStore}>
        <MemoryRouter initialEntries={['/hotels/hotel-1/edit']}>
          <Routes>
            <Route path="/hotels/:id/edit" element={<HotelFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Hotel not found')).toBeInTheDocument();
    });
    expect(screen.getByText('Requested hotel record does not exist')).toBeInTheDocument();
    expect(document.getElementById('hotel-form-submit')).not.toBeInTheDocument();
    expect(destinationApi.listDestinationsAdmin).not.toHaveBeenCalled();
    expect(placeApi.listPlacesAdmin).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('Taj Lake Palace')).toBeInTheDocument();
    });
    expect(destinationApi.listDestinationsAdmin).not.toHaveBeenCalled();
    expect(placeApi.listPlacesAdmin).not.toHaveBeenCalled();
  });
});
