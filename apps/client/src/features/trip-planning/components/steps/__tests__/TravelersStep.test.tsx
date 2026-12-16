// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { TravelersStep } from '../TravelersStep';
import tripPlanningReducer from '../../../store/tripPlanningSlice';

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

function renderTravelersStep(initialTravelers = { adults: 2, children: 0 }) {
  const store = configureStore({
    reducer: {
      tripPlanning: tripPlanningReducer,
    },
    preloadedState: {
      tripPlanning: {
        draft: {
          destinationId: 'dest-1',
          startDate: null,
          endDate: null,
          flexibleDates: false,
          travelers: initialTravelers,
          budget: { amount: null, currency: 'INR' as const, type: 'total' as const },
          travelStyles: [] as string[],
        },
        currentStep: 3,
        completedSteps: [1, 2],
        isSubmitted: false,
        submissionResult: null,
      },
    },
  });

  return {
    ...render(
      <Provider store={store}>
        <TravelersStep />
      </Provider>,
    ),
    store,
  };
}

describe('TravelersStep — Counter Accessibility & Controls', () => {
  it('renders increment and decrement buttons with meaningful aria-labels', () => {
    renderTravelersStep({ adults: 2, children: 1 });

    const decAdults = screen.getByRole('button', { name: 'Decrease adult count' });
    const incAdults = screen.getByRole('button', { name: 'Increase adult count' });
    const decChildren = screen.getByRole('button', { name: 'Decrease children count' });
    const incChildren = screen.getByRole('button', { name: 'Increase children count' });

    expect(decAdults).toBeDefined();
    expect(incAdults).toBeDefined();
    expect(decChildren).toBeDefined();
    expect(incChildren).toBeDefined();

    expect(decAdults.getAttribute('type')).toBe('button');
    expect(incAdults.getAttribute('type')).toBe('button');
    expect(decChildren.getAttribute('type')).toBe('button');
    expect(incChildren.getAttribute('type')).toBe('button');
  });

  it('provides polite live announcement for screen readers', () => {
    renderTravelersStep({ adults: 2, children: 0 });

    const liveAnnouncement = screen.getByText('2 adults, 0 children');
    expect(liveAnnouncement).toBeDefined();
    expect(liveAnnouncement.getAttribute('aria-live')).toBe('polite');
    expect(liveAnnouncement.className).toContain('sr-only');
  });

  it('increments adult count and updates announcement region', () => {
    const { store } = renderTravelersStep({ adults: 2, children: 0 });

    const incAdults = screen.getByRole('button', { name: 'Increase adult count' });
    fireEvent.click(incAdults);

    expect(store.getState().tripPlanning.draft.travelers.adults).toBe(3);
    expect(screen.getByText('3 adults, 0 children')).toBeDefined();
  });

  it('increments children count and updates announcement region with pluralization', () => {
    const { store } = renderTravelersStep({ adults: 1, children: 0 });

    const incChildren = screen.getByRole('button', { name: 'Increase children count' });
    fireEvent.click(incChildren);

    expect(store.getState().tripPlanning.draft.travelers.children).toBe(1);
    expect(screen.getByText('1 adult, 1 child')).toBeDefined();
  });

  it('disables decrease adult count when adults <= 1', () => {
    renderTravelersStep({ adults: 1, children: 0 });

    const decAdults = screen.getByRole('button', { name: 'Decrease adult count' }) as HTMLButtonElement;
    expect(decAdults.disabled).toBe(true);
  });

  it('disables decrease children count when children <= 0', () => {
    renderTravelersStep({ adults: 2, children: 0 });

    const decChildren = screen.getByRole('button', { name: 'Decrease children count' }) as HTMLButtonElement;
    expect(decChildren.disabled).toBe(true);
  });
});
