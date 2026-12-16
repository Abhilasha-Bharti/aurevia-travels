// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import tripPlanningReducer from '@/features/trip-planning/store/tripPlanningSlice';
import { Button } from '@/components/ui/Button';
import { FeaturedDestinations } from '../components/FeaturedDestinations';
import { HeroSection } from '../components/HeroSection';
import { FaqSection } from '../components/FaqSection';
import { HomePage } from '../pages/HomePage';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, initial, whileInView, viewport, transition, ...props }: any) => (
      <div {...props}>{children}</div>
    ),
    button: ({ children, whileTap, ...props }: any) => <button {...props}>{children}</button>,
  },
  MotionConfig: ({ children }: any) => <>{children}</>,
}));

vi.mock('@/features/destinations/api/destination.api', () => ({
  listDestinations: vi.fn().mockResolvedValue({ data: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
  listRegions: vi.fn().mockResolvedValue([]),
  listCountries: vi.fn().mockResolvedValue([]),
  getDestinationBySlug: vi.fn(),
  submitTripInquiry: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function createStore(overrides: { destinations?: any[]; regions?: any[]; error?: string | null } = {}) {
  return configureStore({
    reducer: {
      auth: authReducer,
      clientDestinations: destinationReducer,
      tripPlanning: tripPlanningReducer,
    },
    preloadedState: {
      clientDestinations: {
        destinations: overrides.destinations ?? [],
        currentDestination: null,
        countries: [],
        regions: overrides.regions ?? [],
        pagination: null,
        isLoading: false,
        isDetailLoading: false,
        error: overrides.error ?? null,
      },
    },
  });
}

describe('Client Homepage Premium Editorial Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Button asChild renders child Link directly without nested <button> inside <a>', () => {
    const { container } = render(
      <MemoryRouter>
        <Button asChild size="lg">
          <a href="/build-my-trip">Build My Trip</a>
        </Button>
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: /build my trip/i });
    expect(link).toBeDefined();
    expect(container.querySelector('button')).toBeNull();
  });

  it('FeaturedDestinations resolves region names instead of rendering raw ObjectIds', () => {
    const store = createStore({
      regions: [{ id: '6acf07a1b485177abfb7e8a7', name: 'Kashmir Valley', slug: 'kashmir', country: 'c1', isActive: true }],
      destinations: [
        {
          id: 'dest-1',
          name: 'Sonmarg',
          slug: 'sonmarg',
          region: '6acf07a1b485177abfb7e8a7',
          status: 'published',
          isFeatured: true,
          sortOrder: 1,
          shortDescription: 'Meadow of Gold',
          media: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FeaturedDestinations />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Kashmir Valley')).toBeDefined();
    expect(screen.queryByText('6acf07a1b485177abfb7e8a7')).toBeNull();
    expect(screen.getByText('Sonmarg')).toBeDefined();
  });

  it('FeaturedDestinations renders graceful empty state with custom itinerary CTA', () => {
    const store = createStore({ destinations: [], regions: [] });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FeaturedDestinations />
        </MemoryRouter>
      </Provider>,
    );

    const cta = screen.getByRole('link', { name: /request custom itinerary/i });
    expect(cta.getAttribute('href')).toBe('/build-my-trip');
  });

  it('HeroSection preserves destination/budget controls and deep-links to /build-my-trip', () => {
    const store = createStore({
      destinations: [
        {
          id: 'dest-1',
          name: 'Sonmarg',
          slug: 'sonmarg',
          region: 'reg-1',
          status: 'published',
          isFeatured: true,
          sortOrder: 1,
          media: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <HeroSection />
        </MemoryRouter>
      </Provider>,
    );

    const heroImg = screen.getByRole('img', { name: /himalayan mountain landscape/i });
    expect(heroImg.getAttribute('loading')).toBe('eager');

    fireEvent.change(screen.getByLabelText(/destination/i), { target: { value: 'dest-1' } });
    fireEvent.change(screen.getByLabelText(/est\. budget/i), { target: { value: '100000' } });
    fireEvent.click(screen.getByRole('button', { name: /plan my journey/i }));

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/build-my-trip',
      search: '?destination=dest-1&adults=2&budget=100000',
    });
  });

  it('HeroSection blocks past dates with validation message', () => {
    const store = createStore({ destinations: [] });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <HeroSection />
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.change(screen.getByLabelText(/travel dates/i), { target: { value: '2020-01-01' } });
    expect(screen.getByRole('alert').textContent).toMatch(/future travel date/i);

    fireEvent.click(screen.getByRole('button', { name: /plan my journey/i }));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('FaqSection toggles accordion questions cleanly with aria-expanded', () => {
    render(<FaqSection />);

    const firstQuestion = screen.getByRole('button', { name: /what is aurevia travels\?/i });
    const secondQuestion = screen.getByRole('button', { name: /can i build a trip within my own budget\?/i });

    expect(firstQuestion.getAttribute('aria-expanded')).toBe('true');
    expect(secondQuestion.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(secondQuestion);
    expect(firstQuestion.getAttribute('aria-expanded')).toBe('false');
    expect(secondQuestion.getAttribute('aria-expanded')).toBe('true');
  });

  it('HomePage renders editorial headings without broken /hotels or /packages links', () => {
    const store = createStore({
      destinations: [
        {
          id: 'dest-1',
          name: 'Sonmarg',
          slug: 'sonmarg',
          region: 'reg-1',
          status: 'published',
          isFeatured: true,
          sortOrder: 1,
          media: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      regions: [{ id: 'reg-1', name: 'Kashmir', slug: 'kashmir', country: 'c1', isActive: true }],
    });

    const { container } = render(
      <Provider store={store}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/extraordinary journeys/i);
    expect(screen.getByText(/discover places worth remembering/i)).toBeDefined();
    expect(screen.getByText(/your dream trip\. your rules\./i)).toBeDefined();
    expect(screen.getByText(/technology for better journeys/i)).toBeDefined();

    // Ensure no links expose deferred /hotels, /places, or unbuilt /packages routes
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href') || '');
    expect(hrefs.some((h) => h.startsWith('/hotels') || h.startsWith('/places') || h === '/packages')).toBe(false);
  });

  it('destinationSlice normalizes _id to id on fulfilled payloads so keys and region matching work', () => {
    const state = destinationReducer(undefined, {
      type: 'clientDestinations/fetchAll/fulfilled',
      payload: {
        data: [{ _id: '6acf07a1b485177abfb7e8b6', name: 'Sonmarg', slug: 'sonmarg', region: 'reg-kashmir' }],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      },
    });
    const stateWithReg = destinationReducer(state, {
      type: 'clientDestinations/fetchRegions/fulfilled',
      payload: [{ _id: 'reg-kashmir', name: 'Kashmir Valley', slug: 'kashmir', country: 'c1', isActive: true }],
    });

    expect(stateWithReg.destinations[0]?.id).toBe('6acf07a1b485177abfb7e8b6');
    expect(stateWithReg.regions[0]?.id).toBe('reg-kashmir');
  });
});
