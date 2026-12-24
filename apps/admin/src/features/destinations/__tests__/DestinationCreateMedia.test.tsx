// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  type IMedia,
} from '@aurevia/shared-types';
import {
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  BYTES_PER_MIB,
} from '@aurevia/validation';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '../store/destinationSlice';
import * as destinationApi from '../api/destination.api';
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
  name: 'Uttarakhand',
  slug: 'uttarakhand',
  country: 'country-1',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function makeAdminUser(role: AuthUser['role'] = UserRole.ADMIN): AuthUser {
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

function createStore(user: AuthUser = makeAdminUser()) {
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
        countries: [MOCK_COUNTRY],
        regions: [],
        pagination: null,
        isLoading: false,
        isDetailLoading: false,
        isSubmitting: false,
        error: null,
        detailError: null,
        detailErrorStatus: null,
      },
    },
  });
}

function sizedFile(name: string, type: string, size: number, lastModified = 1000): File {
  const file = new File(['x'], name, { type, lastModified });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function makeDraftDestination(id: string): IDestination {
  return {
    id,
    name: 'Auli Alpine',
    slug: 'auli-alpine',
    country: 'country-1',
    region: 'region-1',
    media: [],
    status: 'draft',
    isFeatured: false,
    sortOrder: 0,
    tags: [],
    bestTimeToVisit: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function renderCreateDestinationForm(user: AuthUser = makeAdminUser()) {
  return render(
    <Provider store={createStore(user)}>
      <MemoryRouter initialEntries={['/destinations/new']}>
        <Routes>
          <Route path="/destinations/new" element={<DestinationFormPage />} />
          <Route path="/destinations/:id/edit" element={<div>Edit Route Reached</div>} />
          <Route path="/destinations" element={<div>Destinations List</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

async function fillRequiredDestinationFields() {
  fireEvent.change(document.getElementById('dest-name') as HTMLInputElement, {
    target: { value: 'Auli Alpine' },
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
}

describe('Destination Create & Edit Media Upload Lifecycle', () => {
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  let createUrlMock: ReturnType<typeof vi.fn>;
  let revokeUrlMock: ReturnType<typeof vi.fn>;
  let blobCounter = 0;

  beforeEach(() => {
    vi.resetAllMocks();
    blobCounter = 0;
    createUrlMock = vi.fn(() => {
      blobCounter += 1;
      return `blob:mock-preview-${blobCounter}`;
    });
    revokeUrlMock = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createUrlMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeUrlMock,
    });

    vi.mocked(destinationApi.listCountries).mockResolvedValue([MOCK_COUNTRY]);
    vi.mocked(destinationApi.listRegions).mockResolvedValue([MOCK_REGION]);
    vi.mocked(destinationApi.listDestinationMedia).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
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
  });

  it('validates photo/video selection, size caps, max files, aggregate 120 MB limit, duplicates, primary cover rules, and object URL cleanup on Create', () => {
    render(
      <Provider store={createStore()}>
        <MediaManager destinationId={null} mode="create" />
      </Provider>,
    );

    const photosInput = document.getElementById('upload-photos-input') as HTMLInputElement;
    const videosInput = document.getElementById('upload-videos-input') as HTMLInputElement;
    const mixedInput = document.getElementById('multi-media-upload-input') as HTMLInputElement;

    // 1. Unsupported format (.mov) and oversized image (> 10 MiB) rejected cleanly
    const movFile = sizedFile('unsupported.mov', 'video/quicktime', 1024);
    const bigPhoto = sizedFile('huge.jpg', 'image/jpeg', DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1);
    fireEvent.change(mixedInput, { target: { files: [movFile, bigPhoto] } });
    expect(screen.getByText(/Unsupported format/i)).toBeInTheDocument();
    expect(screen.getByText(/Exceeds image limit/i)).toBeInTheDocument();

    // 2. Oversized video (> 100 MiB) rejected
    const bigVideo = sizedFile('giant.mp4', 'video/mp4', DESTINATION_MEDIA_MAX_VIDEO_BYTES + 1);
    fireEvent.change(videosInput, { target: { files: [bigVideo] } });
    expect(screen.getByText(/Exceeds video limit/i)).toBeInTheDocument();

    // 3. Valid photo & video selection + primary cover assignment + video primary rejection
    const p1 = sizedFile('snow-1.jpg', 'image/jpeg', 2 * BYTES_PER_MIB, 111);
    const p2 = sizedFile('snow-2.webp', 'image/webp', 3 * BYTES_PER_MIB, 222);
    const v1 = sizedFile('reel.mp4', 'video/mp4', 15 * BYTES_PER_MIB, 333);

    fireEvent.change(photosInput, { target: { files: [p1, p2] } });
    fireEvent.change(videosInput, { target: { files: [v1] } });

    expect(screen.getByText('snow-1.jpg')).toBeInTheDocument();
    expect(screen.getByText('snow-2.webp')).toBeInTheDocument();
    expect(screen.getByText('reel.mp4')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('queue-item-reel.mp4')).getByText('Videos cannot be primary cover'),
    ).toBeInTheDocument();

    // Switch primary cover from p1 to p2 (scoped to item card)
    const p2Card = screen.getByTestId('queue-item-snow-2.webp');
    fireEvent.click(within(p2Card).getByRole('button', { name: 'Set as Cover' }));
    expect(within(p2Card).getByRole('button', { name: 'Primary Cover' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Removing selected primary image promotes remaining image p1 automatically & revokes p2 URL
    fireEvent.click(within(p2Card).getByLabelText('Remove snow-2.webp from queue'));
    expect(revokeUrlMock).toHaveBeenCalledWith('blob:mock-preview-2');
    const p1Card = screen.getByTestId('queue-item-snow-1.jpg');
    expect(within(p1Card).getByRole('button', { name: 'Primary Cover' })).toBeInTheDocument();

    // 4. Duplicate file (same name, size, lastModified) skipped cleanly
    fireEvent.change(photosInput, { target: { files: [p1] } });
    expect(screen.getByText(/Duplicate file already in upload queue/)).toBeInTheDocument();

    // 5. Aggregate batch limit (> 120 MiB) rejected without leaking blob URLs
    const countBefore = createUrlMock.mock.calls.length;
    const heavyVideo = sizedFile('second.webm', 'video/webm', 100 * BYTES_PER_MIB, 444);
    const thirdVideo = sizedFile('third.webm', 'video/webm', 25 * BYTES_PER_MIB, 555);
    fireEvent.change(videosInput, { target: { files: [heavyVideo, thirdVideo] } });
    expect(screen.getByText(/exceeds the 120 MB batch limit/i)).toBeInTheDocument();
    expect(createUrlMock.mock.calls.length).toBe(countBefore + 1); // only heavyVideo fitted

    // 6. Maximum 10 files cap enforced
    const extraPhotos = Array.from({ length: 10 }, (_, idx) =>
      sizedFile(`batch-${idx}.png`, 'image/png', 1024, 600 + idx),
    );
    fireEvent.change(photosInput, { target: { files: extraPhotos } });
    expect(screen.getByText(/Maximum 10 files can be queued/)).toBeInTheDocument();
  });

  it('creates destination once and uploads mixed photos & videos sequentially with progress, alt text, and primary cover', async () => {
    const createdDest = makeDraftDestination('dest-created-99');
    vi.mocked(destinationApi.createDestination).mockResolvedValueOnce(createdDest);

    const callOrder: string[] = [];
    const mPhoto1: IMedia = {
      id: 'm-1',
      url: 'https://res.cloudinary.com/demo/image/upload/p1.jpg',
      type: 'image',
      alt: 'Ridge sunrise',
      order: 0,
      isPrimary: false,
    };
    const mPhoto2: IMedia = {
      id: 'm-2',
      url: 'https://res.cloudinary.com/demo/image/upload/p2.jpg',
      type: 'image',
      alt: 'Main slopes cover',
      order: 1,
      isPrimary: true,
    };
    const mVideo1: IMedia = {
      id: 'm-3',
      url: 'https://res.cloudinary.com/demo/video/upload/v1.mp4',
      thumbnailUrl: 'https://res.cloudinary.com/demo/video/upload/v1.jpg',
      type: 'video',
      alt: '',
      order: 2,
      isPrimary: false,
    };

    const releaseFirstUpload: { resolve: (() => void) | null } = { resolve: null };
    vi.mocked(destinationApi.uploadDestinationMediaDirect).mockImplementation(
      async ({ destinationId, file, alt, isPrimary, onProgress }) => {
        callOrder.push(`${destinationId}:${file.name}:${String(isPrimary)}:${alt ?? ''}`);
        onProgress?.({ stage: 'cloudinary', loadedBytes: 50, totalBytes: 100, percentage: 50 });

        if (file.name === 'photo-1.jpg') {
          await new Promise<void>((resolve) => {
            releaseFirstUpload.resolve = resolve;
          });
          return { status: 'uploaded', media: mPhoto1 };
        }
        if (file.name === 'photo-2.jpg') return { status: 'uploaded', media: mPhoto2 };
        return { status: 'uploaded', media: mVideo1 };
      },
    );

    renderCreateDestinationForm();
    await fillRequiredDestinationFields();

    const p1 = sizedFile('photo-1.jpg', 'image/jpeg', 1024 * 100, 1);
    const p2 = sizedFile('photo-2.jpg', 'image/jpeg', 1024 * 200, 2);
    const v1 = sizedFile('video-1.mp4', 'video/mp4', 1024 * 400, 3);

    fireEvent.change(document.getElementById('upload-photos-input') as HTMLInputElement, {
      target: { files: [p1, p2] },
    });
    fireEvent.change(document.getElementById('upload-videos-input') as HTMLInputElement, {
      target: { files: [v1] },
    });

    const p1Card = screen.getByTestId('queue-item-photo-1.jpg');
    const p2Card = screen.getByTestId('queue-item-photo-2.jpg');
    fireEvent.change(within(p1Card).getByPlaceholderText(/Describe this/), {
      target: { value: 'Ridge sunrise' },
    });
    fireEvent.change(within(p2Card).getByPlaceholderText(/Describe this/), {
      target: { value: 'Main slopes cover' },
    });
    fireEvent.click(within(p2Card).getByRole('button', { name: 'Set as Cover' }));

    // Double click submit -> only ONE createDestination call
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    // Progress updates rendered cleanly while first file is in flight
    await waitFor(() => {
      const card = screen.getByTestId('queue-item-photo-1.jpg');
      expect(within(card).getByText('Uploading… 50%')).toBeInTheDocument();
      const bar = card.querySelector('[role="progressbar"]');
      expect(bar).toHaveAttribute('aria-valuenow', '50');
    });

    releaseFirstUpload.resolve?.();

    await waitFor(() => {
      expect(
        within(screen.getByTestId('queue-item-photo-1.jpg')).getByText('Saved to destination gallery'),
      ).toBeInTheDocument();
      expect(
        within(screen.getByTestId('queue-item-photo-2.jpg')).getByText('Saved to destination gallery'),
      ).toBeInTheDocument();
      expect(
        within(screen.getByTestId('queue-item-video-1.mp4')).getByText('Saved to destination gallery'),
      ).toBeInTheDocument();
    });

    expect(destinationApi.createDestination).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual([
      'dest-created-99:photo-1.jpg:false:Ridge sunrise',
      'dest-created-99:photo-2.jpg:true:Main slopes cover',
      'dest-created-99:video-1.mp4:false:',
    ]);
    expect(revokeUrlMock).toHaveBeenCalledTimes(3);
  });

  it('handles partial upload failure across mixed media and retries only failed file without recreating destination', async () => {
    const createdDest = makeDraftDestination('dest-partial-99');
    vi.mocked(destinationApi.createDestination).mockResolvedValueOnce(createdDest);

    const callOrder: string[] = [];
    const mPhoto1: IMedia = {
      id: 'm-p1',
      url: 'https://res.cloudinary.com/demo/image/upload/p1.jpg',
      type: 'image',
      alt: '',
      order: 0,
      isPrimary: true,
    };
    const mVideo1: IMedia = {
      id: 'm-v1',
      url: 'https://res.cloudinary.com/demo/video/upload/v1.mp4',
      thumbnailUrl: 'https://res.cloudinary.com/demo/video/upload/v1.jpg',
      type: 'video',
      alt: '',
      order: 1,
      isPrimary: false,
    };
    const mVideo2: IMedia = {
      id: 'm-v2',
      url: 'https://res.cloudinary.com/demo/video/upload/v2.mp4',
      thumbnailUrl: 'https://res.cloudinary.com/demo/video/upload/v2.jpg',
      type: 'video',
      alt: '',
      order: 2,
      isPrimary: false,
    };

    vi.mocked(destinationApi.uploadDestinationMediaDirect).mockImplementation(
      async ({ destinationId, file, isPrimary }) => {
        callOrder.push(`${destinationId}:${file.name}:${String(isPrimary)}`);
        if (file.name === 'video-1.mp4' && !callOrder.some((c) => c === 'RETRY_DONE')) {
          callOrder.push('RETRY_DONE');
          throw new Error('Cloudinary chunk timeout');
        }
        if (file.name === 'photo-1.jpg') return { status: 'uploaded', media: mPhoto1 };
        if (file.name === 'video-2.mp4') return { status: 'uploaded', media: mVideo2 };
        return { status: 'uploaded', media: mVideo1 };
      },
    );

    renderCreateDestinationForm();
    await fillRequiredDestinationFields();

    const p1 = sizedFile('photo-1.jpg', 'image/jpeg', 1024 * 100, 1);
    const v1 = sizedFile('video-1.mp4', 'video/mp4', 1024 * 400, 3);
    const v2 = sizedFile('video-2.mp4', 'video/mp4', 1024 * 500, 4);

    fireEvent.change(document.getElementById('multi-media-upload-input') as HTMLInputElement, {
      target: { files: [p1, v1, v2] },
    });

    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(screen.getByText('Destination saved — media upload recovery needed')).toBeInTheDocument();
    });

    // Sequential queue continued to video-2 even after video-1 failed
    expect(callOrder).toEqual([
      'dest-partial-99:photo-1.jpg:true',
      'dest-partial-99:video-1.mp4:false',
      'RETRY_DONE',
      'dest-partial-99:video-2.mp4:false',
    ]);
    expect(screen.getAllByText('Saved to destination gallery')).toHaveLength(2);
    expect(screen.getAllByText('Cloudinary chunk timeout').length).toBeGreaterThan(0);
    expect(revokeUrlMock).toHaveBeenCalledTimes(2);

    // Retry ONLY failed file -> never calls createDestination again and never re-uploads completed files!
    const v1Card = screen.getByTestId('queue-item-video-1.mp4');
    fireEvent.click(within(v1Card).getByRole('button', { name: 'Retry video-1.mp4' }));

    await waitFor(() => {
      expect(
        within(screen.getByTestId('queue-item-video-1.mp4')).getByText('Saved to destination gallery'),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText('Saved to destination gallery')).toHaveLength(3);
    expect(destinationApi.createDestination).toHaveBeenCalledTimes(1);
    expect(destinationApi.uploadDestinationMediaDirect).toHaveBeenCalledTimes(4); // 3 initial + 1 retry
    expect(revokeUrlMock).toHaveBeenCalledTimes(3);
  });

  it('uses existing local upload fallback when directUploadAvailable=false', async () => {
    const createdDest = makeDraftDestination('dest-local-1');
    vi.mocked(destinationApi.createDestination).mockResolvedValueOnce(createdDest);
    vi.mocked(destinationApi.uploadDestinationMediaDirect).mockResolvedValueOnce({
      status: 'fallback_required',
      reason: 'Local dev mode',
    });
    vi.mocked(destinationApi.uploadDestinationMedia).mockResolvedValueOnce({
      id: 'local-m1',
      url: '/uploads/aurevia/destinations/dest-local-1/photo.jpg',
      type: 'image',
      alt: '',
      order: 0,
      isPrimary: true,
    });
    vi.mocked(destinationApi.updateDestinationMedia).mockResolvedValueOnce({
      id: 'local-m1',
      url: '/uploads/aurevia/destinations/dest-local-1/photo.jpg',
      type: 'image',
      alt: 'Local alpine shot',
      order: 0,
      isPrimary: true,
    });

    renderCreateDestinationForm();

    await fillRequiredDestinationFields();
    const p1 = sizedFile('photo.jpg', 'image/jpeg', 1024 * 50, 1);
    fireEvent.change(document.getElementById('upload-photos-input') as HTMLInputElement, {
      target: { files: [p1] },
    });
    const photoCard = screen.getByTestId('queue-item-photo.jpg');
    fireEvent.change(within(photoCard).getByPlaceholderText('Describe this photograph…'), {
      target: { value: 'Local alpine shot' },
    });

    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(destinationApi.uploadDestinationMedia).toHaveBeenCalledWith(
        'dest-local-1',
        expect.any(FormData),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });
    expect(destinationApi.createDestination).toHaveBeenCalledTimes(1);
    expect(destinationApi.updateDestinationMedia).toHaveBeenCalledWith('dest-local-1', 'local-m1', {
      alt: 'Local alpine shot',
      isPrimary: true,
    });
  });

  it('does not fall back to local upload on production error', async () => {
    const createdDest = makeDraftDestination('dest-prod-fail');
    vi.mocked(destinationApi.createDestination).mockResolvedValueOnce(createdDest);
    vi.mocked(destinationApi.uploadDestinationMediaDirect).mockRejectedValueOnce(
      new Error('Direct Cloudinary upload requires valid Cloudinary credentials in production.'),
    );

    renderCreateDestinationForm();

    await fillRequiredDestinationFields();
    fireEvent.change(document.getElementById('upload-photos-input') as HTMLInputElement, {
      target: { files: [sizedFile('prod.jpg', 'image/jpeg', 1024, 9)] },
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(
        within(screen.getByTestId('queue-item-prod.jpg')).getByText(
          /requires valid Cloudinary credentials in production/i,
        ),
      ).toBeInTheDocument();
    });
    expect(destinationApi.createDestination).toHaveBeenCalledTimes(1);
    expect(destinationApi.uploadDestinationMedia).not.toHaveBeenCalled();
  });

  it('supports cancellation during upload and guards navigation while uploading', async () => {
    const createdDest = makeDraftDestination('dest-cancel-1');
    vi.mocked(destinationApi.createDestination).mockResolvedValueOnce(createdDest);

    vi.mocked(destinationApi.uploadDestinationMediaDirect).mockImplementationOnce(
      ({ signal }) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { code: 'ERR_CANCELED', name: 'CanceledError' }));
          });
        }),
    );

    renderCreateDestinationForm();

    await fillRequiredDestinationFields();
    fireEvent.change(document.getElementById('upload-photos-input') as HTMLInputElement, {
      target: { files: [sizedFile('slow.jpg', 'image/jpeg', 1024, 21)] },
    });
    fireEvent.click(document.getElementById('destination-form-submit') as HTMLElement);

    await waitFor(() => {
      expect(document.getElementById('cancel-media-uploads-btn')).toBeInTheDocument();
    });

    // Clicking Cancel while uploading shows active upload confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Cancel active media uploads?')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }));

    // Explicit Cancel Uploads aborts cleanly
    fireEvent.click(document.getElementById('cancel-media-uploads-btn') as HTMLElement);
    await waitFor(() => {
      expect(within(screen.getByTestId('queue-item-slow.jpg')).getByText('Cancelled')).toBeInTheDocument();
    });
  });

  it('respects Viewer RBAC read-only access on MediaManager', () => {
    render(
      <Provider store={createStore(makeAdminUser(UserRole.VIEWER))}>
        <MediaManager destinationId="dest-1" mode="edit" />
      </Provider>,
    );
    expect(screen.getByText('Read-only gallery access')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Upload Photos/ })).not.toBeInTheDocument();
  });
});
