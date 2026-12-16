// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { DestinationStep } from '../DestinationStep';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import tripPlanningReducer from '../../../store/tripPlanningSlice';
import * as destinationApi from '@/features/destinations/api/destination.api';
import type { IDestination } from '@aurevia/shared-types';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, whileInView, viewport, transition, initial, animate, ...props }: any) => (
      <div {...props}>{children}</div>
    ),
    button: ({ children, whileTap, whileHover, ...props }: any) => (
      <button {...props}>{children}</button>
    ),
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

vi.mock('@/features/destinations/api/destination.api', () => ({
  listDestinations: vi.fn(),
  getDestinationBySlug: vi.fn(),
  listCountries: vi.fn(),
  listRegions: vi.fn(),
}));

const rootReducer = combineReducers({
  clientDestinations: destinationReducer,
  tripPlanning: tripPlanningReducer,
});

type TestRootState = ReturnType<typeof rootReducer>;

function renderDestinationStep(preloadedState?: Partial<TestRootState>) {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
  });

  return {
    ...render(
      <Provider store={store}>
        <DestinationStep />
      </Provider>,
    ),
    store,
  };
}

describe('DestinationStep — Redux Lifecycle, Media Fallbacks & Selection', () => {
  const destinationWithGalleryOnly: IDestination = {
    id: 'dest-gallery-only',
    name: 'Kashmir Valley',
    slug: 'kashmir-valley',
    region: 'North India',
    status: 'published',
    isFeatured: true,
    sortOrder: 1,
    coverImage: undefined, // No legacy coverImage
    media: [
      {
        id: 'med-1',
        url: 'https://images.unsplash.com/kashmir-primary.jpg',
        alt: 'Dal Lake Shikara at Sunrise',
        type: 'image',
        isPrimary: true,
        order: 1,
      },
      {
        id: 'med-2',
        url: 'https://images.unsplash.com/kashmir-secondary.jpg',
        alt: 'Gulmarg Meadows',
        type: 'image',
        isPrimary: false,
        order: 2,
      },
    ],
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  };

  const destinationWithLegacyCover: IDestination = {
    id: 'dest-legacy-only',
    name: 'Jaipur Palace',
    slug: 'jaipur-palace',
    region: 'Rajasthan',
    status: 'published',
    isFeatured: true,
    sortOrder: 2,
    coverImage: 'https://images.unsplash.com/jaipur-legacy.jpg',
    media: [],
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  };

  const destinationWithoutAnyMedia: IDestination = {
    id: 'dest-no-media',
    name: 'Spiti Valley',
    slug: 'spiti-valley',
    region: 'Himachal',
    status: 'published',
    isFeatured: false,
    sortOrder: 3,
    coverImage: undefined,
    media: [],
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading, Error, and Empty States', () => {
    it('renders loading spinner while destinations are being fetched', () => {
      // Pending promise that does not resolve immediately
      vi.mocked(destinationApi.listDestinations).mockReturnValue(new Promise(() => {}));

      renderDestinationStep();

      expect(screen.getByText('Loading destinations...')).toBeDefined();
      expect(screen.queryByText('Where to?')).toBeNull();
    });

    it('renders error state when destination fetch fails', async () => {
      vi.mocked(destinationApi.listDestinations).mockRejectedValue(
        new Error('Network error: unable to reach catalog server'),
      );

      renderDestinationStep();

      expect(await screen.findByText('Unable to load destinations')).toBeDefined();
      expect(screen.getByText('Please try again later.')).toBeDefined();
    });

    it('renders empty catalog view without crashing when no destinations are returned', async () => {
      vi.mocked(destinationApi.listDestinations).mockResolvedValue({
        success: true,
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1, hasNext: false, hasPrev: false },
      });

      renderDestinationStep();

      expect(await screen.findByText('Where to?')).toBeDefined();
      expect(screen.getByText('Select your primary destination')).toBeDefined();
      expect(screen.queryByRole('img')).toBeNull();
    });
  });

  describe('Media Resolution & Fallback Logic', () => {
    it('renders primary gallery image for a destination lacking legacy coverImage', async () => {
      vi.mocked(destinationApi.listDestinations).mockResolvedValue({
        success: true,
        data: [destinationWithGalleryOnly],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      });

      renderDestinationStep();

      const img = (await screen.findByRole('img', {
        name: 'Dal Lake Shikara at Sunrise',
      })) as HTMLImageElement;

      expect(img).toBeDefined();
      expect(img.src).toBe('https://images.unsplash.com/kashmir-primary.jpg');
      expect(screen.getByText('Kashmir Valley')).toBeDefined();
      expect(screen.getByText('North India')).toBeDefined();
    });

    it('renders legacy coverImage when media array is empty', async () => {
      vi.mocked(destinationApi.listDestinations).mockResolvedValue({
        success: true,
        data: [destinationWithLegacyCover],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      });

      renderDestinationStep();

      const img = (await screen.findByRole('img', {
        name: 'Jaipur Palace',
      })) as HTMLImageElement;

      expect(img).toBeDefined();
      expect(img.src).toBe('https://images.unsplash.com/jaipur-legacy.jpg');
      expect(screen.getByText('Jaipur Palace')).toBeDefined();
      expect(screen.getByText('Rajasthan')).toBeDefined();
    });

    it('preserves placeholder layout and renders card without img when no media exists', async () => {
      vi.mocked(destinationApi.listDestinations).mockResolvedValue({
        success: true,
        data: [destinationWithoutAnyMedia],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      });

      renderDestinationStep();

      await screen.findByText('Spiti Valley');
      expect(screen.queryByRole('img')).toBeNull();
      expect(screen.getByText('Himachal')).toBeDefined();
    });
  });

  describe('Interactive Destination Selection & Navigation', () => {
    it('updates selection state and activates the Next Step button upon clicking a card', async () => {
      vi.mocked(destinationApi.listDestinations).mockResolvedValue({
        success: true,
        data: [destinationWithGalleryOnly],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      });

      const { store } = renderDestinationStep();

      // Before selection: Next Step button is disabled
      const nextButton = (await screen.findByRole('button', {
        name: 'Next Step',
      })) as HTMLButtonElement;
      expect(nextButton.disabled).toBe(true);

      // Select Kashmir Valley
      const destinationTitle = await screen.findByText('Kashmir Valley');
      const destinationCard = destinationTitle.closest('button');
      expect(destinationCard).toBeDefined();

      fireEvent.click(destinationCard!);

      // Selection indicator rendered
      expect(await screen.findByText('Selected')).toBeDefined();

      // Next Step button becomes enabled
      expect(nextButton.disabled).toBe(false);

      // Store draft is updated with the selected destination ID
      expect(store.getState().tripPlanning.draft.destinationId).toBe('dest-gallery-only');
    });
  });
});
