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
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '../store/destinationSlice';
import * as destinationApi from '../api/destination.api';
import { DestinationListPage } from '../pages/DestinationListPage';
import { DestinationFormPage } from '../pages/DestinationFormPage';
import { MediaManager } from '../components/MediaManager';

vi.mock('../api/destination.api', () => ({
  listDestinationsAdmin: vi.fn(),
  getDestinationByIdAdmin: vi.fn(),
  createDestination: vi.fn(),
  updateDestination: vi.fn(),
  archiveDestination: vi.fn(),
  listCountries: vi.fn(),
  listRegions: vi.fn(),
  listDestinationMedia: vi.fn(),
  uploadDestinationMedia: vi.fn(),
  uploadMultipleDestinationMedia: vi.fn(),
  uploadDestinationMediaDirect: vi.fn(),
  signDestinationMediaUpload: vi.fn(),
  finalizeDestinationMedia: vi.fn(),
  updateDestinationMedia: vi.fn(),
  deleteDestinationMedia: vi.fn(),
  reorderDestinationMedia: vi.fn(),
}));

function buildUser(role: AuthUser['role']): AuthUser {
  return {
    id: `${role}-1`,
    email: `${role}@aurevia.com`,
    firstName: 'Aarav',
    lastName: 'Mehta',
    role,
    status: UserStatus.ACTIVE,
    permissions: RolePermissions[role],
  };
}

const MOCK_COUNTRY = {
  id: 'country-1',
  name: 'India',
  code: 'IN',
  slug: 'india',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_REGION = {
  id: 'region-1',
  name: 'Rajasthan',
  slug: 'rajasthan',
  country: 'country-1',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_DESTINATION: IDestination = {
  id: 'dest-1',
  name: 'Udaipur',
  slug: 'udaipur',
  region: 'region-1',
  shortDescription: 'City of Lakes & Palaces',
  description: 'Historic lakeside retreats in southern Rajasthan.',
  media: [],
  status: 'published',
  isFeatured: true,
  sortOrder: 1,
  altitude: 598,
  bestTimeToVisit: ['October', 'November'],
  tags: ['lakes', 'palaces'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function createTestStore(user: AuthUser, destinationPreload = {}) {
  return configureStore({
    reducer: {
      auth: authReducer,
      destinations: destinationReducer,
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
      destinations: {
        destinations: [],
        selectedDestination: null,
        countries: [],
        regions: [],
        pagination: null,
        isLoading: false,
        isDetailLoading: false,
        isSubmitting: false,
        error: null,
        detailError: null,
        detailErrorStatus: null,
        ...destinationPreload,
      },
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(destinationApi.listCountries).mockResolvedValue([MOCK_COUNTRY]);
  vi.mocked(destinationApi.listRegions).mockResolvedValue([MOCK_REGION]);
  vi.mocked(destinationApi.listDestinationMedia).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

describe('Destinations Module — Listing, Permissions, Form Validation & Media', () => {
  it('resolves destinations and region on DestinationListPage without nested link buttons', async () => {
    vi.mocked(destinationApi.listDestinationsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_DESTINATION],
      pagination: {
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
        hasNext: true,
        hasPrev: false,
      },
    });

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations']}>
          <Routes>
            <Route path="/destinations" element={<DestinationListPage />} />
            <Route path="/destinations/new" element={<div>Create Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const addLink = screen.getByText('Add Destination').closest('a');
    expect(addLink).toHaveAttribute('href', '/destinations/new');
    expect(addLink?.querySelector('button')).toBeNull();

    await waitFor(() => {
      expect(screen.getAllByText('Udaipur').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText('Rajasthan').length).toBeGreaterThan(0);
    expect(screen.getByText(/Showing page/)).toHaveTextContent('Showing page 1 of 2');
  });

  it('opens destination detail modal and closes cleanly on Escape', async () => {
    vi.mocked(destinationApi.listDestinationsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_DESTINATION],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations']}>
          <Routes>
            <Route path="/destinations" element={<DestinationListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Udaipur').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByLabelText('View Udaipur'));
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument();
    expect(screen.getByText('Historic lakeside retreats in southern Rajasthan.')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument();
  });

  it('archives destination via ConfirmDialog', async () => {
    vi.mocked(destinationApi.listDestinationsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_DESTINATION],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(destinationApi.archiveDestination).mockResolvedValue(undefined);

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations']}>
          <Routes>
            <Route path="/destinations" element={<DestinationListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Udaipur').length).toBeGreaterThan(0);
    });

    fireEvent.click(document.getElementById('archive-destination-dest-1') as HTMLElement);
    expect(screen.getByText('Archive destination?')).toBeInTheDocument();
    fireEvent.click(document.getElementById('archive-confirm-btn') as HTMLElement);

    await waitFor(() => {
      expect(destinationApi.archiveDestination).toHaveBeenCalledWith('dest-1');
    });
  });

  it('requests page 2 when clicking destination pagination next', async () => {
    vi.mocked(destinationApi.listDestinationsAdmin).mockResolvedValue({
      success: true,
      data: [MOCK_DESTINATION],
      pagination: { page: 1, limit: 20, total: 25, totalPages: 2, hasNext: true, hasPrev: false },
    });

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations']}>
          <Routes>
            <Route path="/destinations" element={<DestinationListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(document.getElementById('destinations-next-page')).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('destinations-next-page') as HTMLElement);
    await waitFor(() => {
      expect(destinationApi.listDestinationsAdmin).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      );
    });
  });

  it('hides create/edit/archive actions for read-only Viewer role and shows empty & error recovery states', async () => {
    vi.mocked(destinationApi.listDestinationsAdmin)
      .mockRejectedValueOnce({ response: { data: { error: { message: 'Server unreachable' } } } })
      .mockResolvedValueOnce({
        success: true,
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      });

    const store = createTestStore(buildUser(UserRole.VIEWER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations']}>
          <Routes>
            <Route path="/destinations" element={<DestinationListPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByRole('link', { name: 'Add Destination' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Server unreachable')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('No destinations found')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Create first destination' })).not.toBeInTheDocument();
  });

  it('validates DestinationFormPage inputs via shared Zod schema and warns on unsaved changes', async () => {
    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
            <Route path="/destinations" element={<div>Destinations List</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });

    const countrySelect = document.getElementById('dest-country') as HTMLSelectElement;
    const regionSelect = document.getElementById('dest-region') as HTMLSelectElement;

    expect(screen.getByRole('option', { name: 'Select a country…' })).toBeInTheDocument();
    expect(regionSelect).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Select a country first' })).toBeInTheDocument();
    expect(destinationApi.listRegions).not.toHaveBeenCalled();

    // Empty submit triggers Country + Name validation without calling createDestination
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    expect(screen.getByText('Destination name is required')).toBeInTheDocument();
    expect(screen.getByText('Country is required')).toBeInTheDocument();
    expect(destinationApi.createDestination).not.toHaveBeenCalled();

    // Selecting a country enables Region and requires picking one before submit
    fireEvent.change(countrySelect, { target: { value: 'country-1' } });
    await waitFor(() => {
      expect(regionSelect).not.toBeDisabled();
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    expect(screen.getByText('Region is required')).toBeInTheDocument();
    expect(destinationApi.createDestination).not.toHaveBeenCalled();

    // Fill name -> triggers unsaved changes warning when clicking Cancel
    fireEvent.change(screen.getByLabelText(/Destination Name/), { target: { value: 'Auli' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
  });

  it('creates a new destination cleanly when valid inputs are submitted', async () => {
    vi.mocked(destinationApi.createDestination).mockResolvedValue({
      ...MOCK_DESTINATION,
      id: 'dest-new',
    });

    const store = createTestStore(buildUser(UserRole.ADMIN));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
            <Route path="/destinations/:id/edit" element={<div>Edit Destination</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Destination Name/), { target: { value: 'Auli' } });
    fireEvent.change(document.getElementById('dest-country') as HTMLSelectElement, {
      target: { value: 'country-1' },
    });
    await waitFor(() => {
      expect(document.getElementById('dest-region')).not.toBeDisabled();
    });
    fireEvent.change(document.getElementById('dest-region') as HTMLSelectElement, {
      target: { value: 'region-1' },
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(destinationApi.createDestination).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Auli',
          slug: 'auli',
          countryId: 'country-1',
          regionId: 'region-1',
        }),
      );
    });
  });

  it('supports Destination MediaManager gallery rendering and deletion confirmation', async () => {
    vi.mocked(destinationApi.listDestinationMedia).mockResolvedValue([
      {
        id: 'media-1',
        url: 'https://cdn.example.com/udaipur.jpg',
        type: 'image',
        alt: 'Lake Pichola sunset',
        order: 0,
        isPrimary: true,
      },
    ]);
    vi.mocked(destinationApi.deleteDestinationMedia).mockResolvedValue(undefined);

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MediaManager destinationId="dest-1" />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Lake Pichola sunset')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Lake Pichola sunset' }));
    expect(screen.getByText('Remove media asset?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove asset' }));

    await waitFor(() => {
      expect(destinationApi.deleteDestinationMedia).toHaveBeenCalledWith('dest-1', 'media-1');
    });
  });

  it('blocks DestinationFormPage edit form on 403/500 lookup failure and retries cleanly (MED-04)', async () => {
    vi.mocked(destinationApi.getDestinationByIdAdmin)
      .mockRejectedValueOnce({
        response: { status: 403, data: { error: { message: 'Forbidden destination' } } },
      })
      .mockRejectedValueOnce({
        response: { status: 500, data: { error: { message: 'Transient backend failure' } } },
      })
      .mockResolvedValueOnce(MOCK_DESTINATION);

    render(
      <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
        <MemoryRouter initialEntries={['/destinations/dest-403/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Access denied')).toBeInTheDocument();
    });
    expect(screen.getByText('Forbidden destination')).toBeInTheDocument();
    expect(document.getElementById('destination-form-submit')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();

    cleanup();

    render(
      <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
        <MemoryRouter initialEntries={['/destinations/dest-1/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Transient backend failure')).toBeInTheDocument();
    });
    expect(document.getElementById('destination-form-submit')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('Udaipur')).toBeInTheDocument();
    });
  });

  it('resets to Select a country and disables Region on DestinationFormPage edit, and renders direct media uploaders in Create mode (LOW-02)', async () => {
    vi.mocked(destinationApi.getDestinationByIdAdmin).mockResolvedValue({
      ...MOCK_DESTINATION,
      country: 'country-1',
    });

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations/dest-1/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Udaipur')).toBeInTheDocument();
    });

    const countrySelect = document.getElementById('dest-country') as HTMLSelectElement;
    const regionSelect = document.getElementById('dest-region') as HTMLSelectElement;
    expect(countrySelect.value).toBe('country-1');
    await waitFor(() => {
      expect(regionSelect.value).toBe('region-1');
    });

    fireEvent.change(countrySelect, { target: { value: '' } });
    expect(countrySelect.value).toBe('');
    expect(regionSelect.value).toBe('');
    expect(regionSelect).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Select a country first' })).toBeInTheDocument();

    // Verify Create mode replaces manual Cover URL input with photo/video upload controls
    cleanup();
    render(
      <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(document.getElementById('dest-cover')).toBeNull();
    expect(screen.getByRole('button', { name: /Upload Photos/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload Videos/ })).toBeInTheDocument();
  });

  it('rejects whitespace-only name, preserves manual slug overrides, and prevents double submit on Create', async () => {
    let resolveCreate!: (value: IDestination) => void;
    vi.mocked(destinationApi.createDestination).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );

    render(
      <Provider store={createTestStore(buildUser(UserRole.ADMIN))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
            <Route path="/destinations/:id/edit" element={<div>Edit Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });

    // Reject whitespace-only name
    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: '   ' },
    });
    fireEvent.change(document.getElementById('dest-country') as HTMLSelectElement, {
      target: { value: 'country-1' },
    });
    await waitFor(() => {
      expect(document.getElementById('dest-region')).not.toBeDisabled();
    });
    fireEvent.change(document.getElementById('dest-region') as HTMLSelectElement, {
      target: { value: 'region-1' },
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    expect(screen.getByText('Destination name is required')).toBeInTheDocument();
    expect(destinationApi.createDestination).not.toHaveBeenCalled();

    // Auto-slug works then manual slug stays preserved when Name is edited further
    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: 'Nubra Valley' },
    });
    expect((document.getElementById('dest-slug') as HTMLInputElement).value).toBe('nubra-valley');

    fireEvent.change(document.getElementById('dest-slug') as HTMLInputElement, {
      target: { value: 'manual-nubra' },
    });
    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: 'Nubra Luxury Retreat' },
    });
    expect((document.getElementById('dest-slug') as HTMLInputElement).value).toBe('manual-nubra');

    // Double-click during pending submit fires exactly one createDestination request
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    expect(destinationApi.createDestination).toHaveBeenCalledTimes(1);

    resolveCreate({ ...MOCK_DESTINATION, id: 'dest-created', slug: 'manual-nubra' });
    await waitFor(() => {
      expect(screen.getByText('Destination saved')).toBeInTheDocument();
    });
  });

  it('preserves entered values on Create 409 duplicate slug conflict', async () => {
    vi.mocked(destinationApi.createDestination).mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { message: 'A destination with slug "manual-udaipur" already exists' } },
      },
    });

    render(
      <Provider store={createTestStore(buildUser(UserRole.ADMIN))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });

    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: 'Nubra Luxury Retreat' },
    });
    fireEvent.change(document.getElementById('dest-slug') as HTMLInputElement, {
      target: { value: 'manual-udaipur' },
    });
    fireEvent.change(document.getElementById('dest-country') as HTMLSelectElement, {
      target: { value: 'country-1' },
    });
    await waitFor(() => {
      expect(document.getElementById('dest-region')).not.toBeDisabled();
    });
    fireEvent.change(document.getElementById('dest-region') as HTMLSelectElement, {
      target: { value: 'region-1' },
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(screen.getAllByText(/already exists/).length).toBeGreaterThan(0);
    });
    expect((document.getElementById('dest-name') as HTMLInputElement).value).toBe(
      'Nubra Luxury Retreat',
    );
    expect((document.getElementById('dest-slug') as HTMLInputElement).value).toBe('manual-udaipur');
  });

  it('populates Edit Destination accurately, clears optional text cleanly, updates existing record, and preserves inputs on update failure', async () => {
    const richDestination: IDestination = {
      ...MOCK_DESTINATION,
      country: 'country-1',
      seoTitle: 'Old SEO Title',
      seoDescription: 'Old SEO Description',
    };
    vi.mocked(destinationApi.getDestinationByIdAdmin).mockResolvedValue(richDestination);
    vi.mocked(destinationApi.updateDestination)
      .mockRejectedValueOnce({
        response: { status: 500, data: { error: { message: 'Temporary database write failure' } } },
      })
      .mockResolvedValueOnce({
        ...richDestination,
        name: 'Udaipur Imperial',
        shortDescription: '',
        seoTitle: '',
        seoDescription: '',
      });

    const store = createTestStore(buildUser(UserRole.CONTENT_MANAGER), {
      destinations: [richDestination],
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/destinations/dest-1/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
            <Route path="/destinations" element={<div>Destinations List</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Udaipur')).toBeInTheDocument();
    });

    // Restores saved Country & Region via a single scoped listRegions call
    expect((document.getElementById('dest-country') as HTMLSelectElement).value).toBe('country-1');
    await waitFor(() => {
      const regionSelect = document.getElementById('dest-region') as HTMLSelectElement;
      expect(regionSelect).not.toBeDisabled();
      expect(regionSelect.value).toBe('region-1');
    });
    expect(destinationApi.listRegions).toHaveBeenCalledTimes(1);
    expect(destinationApi.listRegions).toHaveBeenCalledWith('country-1');

    // Edit Name leaves existing slug unchanged
    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: 'Udaipur Imperial' },
    });
    expect((document.getElementById('dest-slug') as HTMLInputElement).value).toBe('udaipur');

    // Clearing optional text sends '' so backend PATCH actually clears stored strings
    fireEvent.change(document.getElementById('dest-short-desc') as HTMLTextAreaElement, {
      target: { value: '' },
    });
    fireEvent.change(document.getElementById('dest-seo-title') as HTMLInputElement, {
      target: { value: '' },
    });
    fireEvent.change(document.getElementById('dest-seo-desc') as HTMLTextAreaElement, {
      target: { value: '' },
    });

    // Failed PATCH preserves user edits
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText('Temporary database write failure')).toBeInTheDocument();
    });
    expect((document.getElementById('dest-name') as HTMLInputElement).value).toBe(
      'Udaipur Imperial',
    );
    expect(destinationApi.createDestination).not.toHaveBeenCalled();

    // Retry PATCH updates existing record in place without creating duplicates
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    await waitFor(() => {
      expect(destinationApi.updateDestination).toHaveBeenLastCalledWith(
        'dest-1',
        expect.objectContaining({
          name: 'Udaipur Imperial',
          slug: 'udaipur',
          shortDescription: '',
          seoTitle: '',
          seoDescription: '',
        }),
      );
    });
    expect(destinationApi.createDestination).not.toHaveBeenCalled();
    expect(store.getState().destinations.destinations).toHaveLength(1);
    expect(store.getState().destinations.destinations[0]?.name).toBe('Udaipur Imperial');
  });

  it('supports Destination MediaManager queue retry, upload, reorder, primary cover, alt edit, broken fallback, lightbox accessibility, and unmount cleanup', async () => {
    let urlCounter = 0;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    const createSpy = vi.fn(() => {
      urlCounter += 1;
      return `blob:dest-preview-${urlCounter}`;
    });
    const revokeSpy = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeSpy,
    });

    try {
      const m1 = {
        id: 'dm-1',
        url: 'https://cdn.example.com/palace-1.jpg',
        type: 'image' as const,
        alt: 'City Palace view',
        order: 0,
        isPrimary: true,
      };
      const m2 = {
        id: 'dm-2',
        url: 'https://cdn.example.com/palace-2.jpg',
        type: 'image' as const,
        alt: 'Broken courtyard photo',
        order: 1,
        isPrimary: false,
      };

      vi.mocked(destinationApi.listDestinationMedia)
        .mockResolvedValueOnce([m1])
        .mockResolvedValueOnce([m1, m2])
        .mockResolvedValueOnce([{ ...m1, isPrimary: false }, { ...m2, isPrimary: true }])
        .mockResolvedValueOnce([{ ...m1, isPrimary: false, alt: 'Updated sunset alt' }, { ...m2, isPrimary: true }]);
      vi.mocked(destinationApi.uploadDestinationMediaDirect)
        .mockRejectedValueOnce(new Error('Storage timeout'))
        .mockResolvedValueOnce({ status: 'uploaded', media: m2 });
      vi.mocked(destinationApi.reorderDestinationMedia).mockResolvedValueOnce([m2, m1]);
      vi.mocked(destinationApi.updateDestinationMedia)
        .mockResolvedValueOnce({ ...m2, isPrimary: true })
        .mockResolvedValueOnce({ ...m1, isPrimary: false, alt: 'Updated sunset alt' });

      const { unmount } = render(
        <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
          <MediaManager destinationId="dest-1" />
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByText('City Palace view')).toBeInTheDocument();
      });

      // Stage file in local queue
      const fileInput = document.getElementById('multi-media-upload-input') as HTMLInputElement;
      const photoFile = new File(['abc'], 'courtyard.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [photoFile] } });
      expect(screen.getByText('Not yet uploaded')).toBeInTheDocument();
      expect(createSpy).toHaveBeenCalledTimes(1);

      // Failed batch upload enters retry state while keeping queued item
      fireEvent.click(document.getElementById('submit-media-queue-btn') as HTMLElement);
      await waitFor(() => {
        expect(screen.getAllByText('Storage timeout').length).toBeGreaterThan(0);
      });
      expect(screen.getByRole('button', { name: /Retry Upload/ })).toBeInTheDocument();

      // Retry upload succeeds, clears queue, revokes local preview, and loads persisted asset
      fireEvent.click(document.getElementById('submit-media-queue-btn') as HTMLElement);
      await waitFor(() => {
        expect(screen.getByText('Broken courtyard photo')).toBeInTheDocument();
      });
      expect(revokeSpy).toHaveBeenCalledWith('blob:dest-preview-1');

      // Broken gallery image switches cleanly to accessible ImageOff fallback
      const brokenImg = screen.getByAltText('Broken courtyard photo');
      fireEvent.error(brokenImg);
      expect(screen.getByText('Image unavailable')).toBeInTheDocument();

      // Reorder asset 2 earlier
      const moveEarlierBtns = screen.getAllByLabelText('Move asset earlier');
      fireEvent.click(moveEarlierBtns[1] as HTMLElement);
      await waitFor(() => {
        expect(destinationApi.reorderDestinationMedia).toHaveBeenCalledWith('dest-1', {
          mediaIds: ['dm-2', 'dm-1'],
        });
      });

      // Set Cover on secondary image
      fireEvent.click(screen.getByRole('button', { name: 'Cover' }));
      await waitFor(() => {
        expect(destinationApi.updateDestinationMedia).toHaveBeenCalledWith('dest-1', 'dm-2', {
          isPrimary: true,
        });
      });

      // Edit alt text inline
      const editAltButtons = screen.getAllByRole('button', { name: 'Edit' });
      fireEvent.click(editAltButtons[0] as HTMLElement);
      fireEvent.change(document.getElementById('dest-alt-dm-1') as HTMLInputElement, {
        target: { value: 'Updated sunset alt' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => {
        expect(destinationApi.updateDestinationMedia).toHaveBeenCalledWith('dest-1', 'dm-1', {
          alt: 'Updated sunset alt',
        });
      });

      // Lightbox preview uses accessible dialog & restores trigger focus on Escape
      const previewBtn = screen.getByLabelText('Preview Updated sunset alt');
      previewBtn.focus();
      fireEvent.click(previewBtn);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(document.activeElement).toBe(previewBtn);

      // Queue another local file then verify unmount revokes lingering object URL
      const extraFile = new File(['def'], 'terrace.png', { type: 'image/png' });
      fireEvent.change(document.getElementById('multi-media-upload-input') as HTMLInputElement, {
        target: { files: [extraFile] },
      });
      unmount();
      expect(revokeSpy).toHaveBeenCalledWith('blob:dest-preview-2');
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

  it('cascades international Countries, labels Region types, clears stale Region on switch, and filters inactive Regions', async () => {
    const india = { ...MOCK_COUNTRY, id: 'c-in', name: 'India', code: 'IN', slug: 'india' };
    const thailand = { ...MOCK_COUNTRY, id: 'c-th', name: 'Thailand', code: 'TH', slug: 'thailand' };
    const rajasthan = {
      ...MOCK_REGION,
      id: 'reg-rj',
      name: 'Rajasthan',
      slug: 'rajasthan',
      country: 'c-in',
      type: 'STATE' as const,
      isActive: true,
    };
    const ladakh = {
      ...MOCK_REGION,
      id: 'reg-la',
      name: 'Ladakh',
      slug: 'ladakh',
      country: 'c-in',
      type: 'UNION_TERRITORY' as const,
      isActive: true,
    };
    const bangkok = {
      ...MOCK_REGION,
      id: 'reg-bkk',
      name: 'Bangkok',
      slug: 'bangkok',
      country: 'c-th',
      type: 'PROVINCE' as const,
      isActive: true,
    };
    const inactiveThai = {
      ...MOCK_REGION,
      id: 'reg-old',
      name: 'Deprecated Zone',
      slug: 'deprecated-zone',
      country: 'c-th',
      type: 'REGION' as const,
      isActive: false,
    };

    vi.mocked(destinationApi.listCountries).mockResolvedValue([india, thailand]);
    vi.mocked(destinationApi.listRegions)
      .mockResolvedValueOnce([rajasthan, ladakh])
      .mockResolvedValueOnce([bangkok, inactiveThai]);

    render(
      <Provider store={createTestStore(buildUser(UserRole.ADMIN))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const countrySelect = document.getElementById('dest-country') as HTMLSelectElement;
    const regionSelect = document.getElementById('dest-region') as HTMLSelectElement;

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });
    expect(regionSelect).toBeDisabled();
    expect(destinationApi.listRegions).not.toHaveBeenCalled();

    // Switch to India -> loads India's State & UT with secondary type labels
    fireEvent.change(countrySelect, { target: { value: 'c-in' } });
    await waitFor(() => {
      expect(screen.getByText('Rajasthan (State)')).toBeInTheDocument();
      expect(screen.getByText('Ladakh (Union Territory)')).toBeInTheDocument();
    });
    expect(destinationApi.listRegions).toHaveBeenCalledWith('c-in');

    // Select Rajasthan
    fireEvent.change(regionSelect, { target: { value: 'reg-rj' } });
    expect(regionSelect.value).toBe('reg-rj');

    // Switch to Thailand -> clears Rajasthan immediately, loads Bangkok (Province), hides inactive region
    fireEvent.change(countrySelect, { target: { value: 'c-th' } });
    expect(regionSelect.value).toBe('');

    await waitFor(() => {
      expect(screen.getByText('Bangkok (Province)')).toBeInTheDocument();
    });
    expect(destinationApi.listRegions).toHaveBeenCalledWith('c-th');
    expect(screen.queryByText(/Rajasthan/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Deprecated Zone/)).not.toBeInTheDocument();
  });

  it('supports Countries without Region subdivisions via countryId and recovers from Region API errors on Retry', async () => {
    const monaco = { ...MOCK_COUNTRY, id: 'c-mc', name: 'Monaco', code: 'MC', slug: 'monaco' };
    const uae = { ...MOCK_COUNTRY, id: 'c-ae', name: 'United Arab Emirates', code: 'AE', slug: 'uae' };
    const dubai = {
      ...MOCK_REGION,
      id: 'reg-dxb',
      name: 'Dubai',
      slug: 'dubai',
      country: 'c-ae',
      type: 'REGION' as const,
      isActive: true,
    };

    vi.mocked(destinationApi.listCountries).mockResolvedValue([monaco, uae]);
    vi.mocked(destinationApi.listRegions)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([dubai]);
    vi.mocked(destinationApi.createDestination).mockResolvedValue({
      ...MOCK_DESTINATION,
      id: 'dest-mc',
      name: 'Monte Carlo',
      slug: 'monte-carlo',
      region: undefined,
      country: 'c-mc',
    });

    render(
      <Provider store={createTestStore(buildUser(UserRole.ADMIN))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
            <Route path="/destinations/:id/edit" element={<div>Edit Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Monaco (MC)')).toBeInTheDocument();
    });

    fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
      target: { value: 'Monte Carlo' },
    });

    // Country lookup failure preserves entered Name and shows Retry Lookup
    fireEvent.change(document.getElementById('dest-country') as HTMLSelectElement, {
      target: { value: 'c-mc' },
    });
    await waitFor(() => {
      expect(screen.getByText('Could not load regions for the selected country.')).toBeInTheDocument();
    });
    expect((document.getElementById('dest-name') as HTMLInputElement).value).toBe('Monte Carlo');

    // Retry resolves 0 subdivisions for Monaco -> submits cleanly with countryId only
    fireEvent.click(screen.getByRole('button', { name: 'Retry Lookup' }));
    await waitFor(() => {
      expect(
        screen.getByText('No regional subdivisions required for this country'),
      ).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    await waitFor(() => {
      expect(destinationApi.createDestination).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Monte Carlo',
          slug: 'monte-carlo',
          countryId: 'c-mc',
          regionId: undefined,
        }),
      );
    });
  });

  it('ignores stale region responses during rapid Country switching (race guard)', async () => {
    const india = { ...MOCK_COUNTRY, id: 'c-in', name: 'India', code: 'IN', slug: 'india' };
    const thailand = { ...MOCK_COUNTRY, id: 'c-th', name: 'Thailand', code: 'TH', slug: 'thailand' };
    const rajasthan = {
      ...MOCK_REGION,
      id: 'reg-rj',
      name: 'Rajasthan',
      slug: 'rajasthan',
      country: 'c-in',
      type: 'STATE' as const,
      isActive: true,
    };
    const bangkok = {
      ...MOCK_REGION,
      id: 'reg-bkk',
      name: 'Bangkok',
      slug: 'bangkok',
      country: 'c-th',
      type: 'PROVINCE' as const,
      isActive: true,
    };

    let resolveIndia!: (value: typeof rajasthan[]) => void;
    const delayedIndiaPromise = new Promise<typeof rajasthan[]>((resolve) => {
      resolveIndia = resolve;
    });

    vi.mocked(destinationApi.listCountries).mockResolvedValue([india, thailand]);
    vi.mocked(destinationApi.listRegions)
      .mockImplementationOnce(() => delayedIndiaPromise)
      .mockResolvedValueOnce([bangkok]);

    render(
      <Provider store={createTestStore(buildUser(UserRole.ADMIN))}>
        <MemoryRouter initialEntries={['/destinations/new']}>
          <Routes>
            <Route path="/destinations/new" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const countrySelect = document.getElementById('dest-country') as HTMLSelectElement;
    const regionSelect = document.getElementById('dest-region') as HTMLSelectElement;

    await waitFor(() => {
      expect(screen.getByText('India (IN)')).toBeInTheDocument();
    });

    // Switch to India (slow), then immediately switch to Thailand (fast)
    fireEvent.change(countrySelect, { target: { value: 'c-in' } });
    fireEvent.change(countrySelect, { target: { value: 'c-th' } });

    await waitFor(() => {
      expect(screen.getByText('Bangkok (Province)')).toBeInTheDocument();
    });

    // Resolve delayed India response — must NOT overwrite Thailand's options
    resolveIndia([rajasthan]);
    await Promise.resolve();

    expect(screen.getByText('Bangkok (Province)')).toBeInTheDocument();
    expect(screen.queryByText(/Rajasthan/)).not.toBeInTheDocument();
    fireEvent.change(regionSelect, { target: { value: 'reg-bkk' } });
    expect(regionSelect.value).toBe('reg-bkk');
  });

  it('flags mismatched saved Country/Region on Edit and blocks submission until corrected', async () => {
    const thailand = { ...MOCK_COUNTRY, id: 'c-th', name: 'Thailand', code: 'TH', slug: 'thailand' };
    const bangkok = {
      ...MOCK_REGION,
      id: 'reg-bkk',
      name: 'Bangkok',
      slug: 'bangkok',
      country: 'c-th',
      type: 'PROVINCE' as const,
      isActive: true,
    };

    vi.mocked(destinationApi.listCountries).mockResolvedValue([MOCK_COUNTRY, thailand]);
    vi.mocked(destinationApi.listRegions).mockResolvedValue([bangkok]);
    vi.mocked(destinationApi.getDestinationByIdAdmin).mockResolvedValue({
      ...MOCK_DESTINATION,
      country: 'c-th',
      region: 'region-1', // Belongs to India, not Thailand
    });

    render(
      <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
        <MemoryRouter initialEntries={['/destinations/dest-1/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Selected region does not belong to the chosen country.')).toBeInTheDocument();
    });

    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    expect(destinationApi.updateDestination).not.toHaveBeenCalled();

    fireEvent.change(document.getElementById('dest-region') as HTMLSelectElement, {
      target: { value: 'reg-bkk' },
    });
    expect(screen.queryByText('Selected region does not belong to the chosen country.')).not.toBeInTheDocument();
  });

  it('resolves legacy Edit destination missing countryId cleanly without marking form dirty', async () => {
    vi.mocked(destinationApi.getDestinationByIdAdmin).mockResolvedValue({
      ...MOCK_DESTINATION,
      country: undefined,
      region: 'region-1',
    });

    render(
      <Provider store={createTestStore(buildUser(UserRole.CONTENT_MANAGER))}>
        <MemoryRouter initialEntries={['/destinations/dest-1/edit']}>
          <Routes>
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />
            <Route path="/destinations" element={<div>Destinations List</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect((document.getElementById('dest-country') as HTMLSelectElement).value).toBe('country-1');
      expect((document.getElementById('dest-region') as HTMLSelectElement).value).toBe('region-1');
    });

    // Clicking Cancel should navigate immediately without unsaved changes dialog
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Destinations List')).toBeInTheDocument();
  });
});
