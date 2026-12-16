// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/store/authSlice';
import { Header } from '../Header';
import { Footer } from '../Footer';
import type { AuthUser } from '@aurevia/shared-types';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({ children, whileTap, whileHover, ...props }: any) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

vi.mock('@/features/auth/api/auth.api', () => ({
  authApi: {
    logout: vi.fn().mockResolvedValue({ success: true }),
  },
}));

function renderWithAuth(ui: React.ReactElement, authStatePartial: any = {}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
        ...authStatePartial,
      },
    },
  });

  return {
    ...render(
      <Provider store={store}>
        <MemoryRouter>{ui}</MemoryRouter>
      </Provider>,
    ),
    store,
  };
}

describe('Customer Account Navigation — Header & Footer', () => {
  const sampleUser: AuthUser = {
    id: 'user-123',
    email: 'eleanor@example.com',
    firstName: 'Eleanor',
    lastName: 'Vance',
    role: 'customer' as any,
    status: 'active' as any,
    permissions: [],
  };

  describe('Logged-Out State', () => {
    it('renders clear Sign In and Create Account links pointing to canonical auth routes', () => {
      renderWithAuth(<Header />);

      // Links should exist in desktop nav
      const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
      expect(signInLinks.length).toBeGreaterThanOrEqual(1);
      expect(signInLinks[0].getAttribute('href')).toBe('/auth/login');

      const registerLinks = screen.getAllByRole('link', { name: /create account/i });
      expect(registerLinks.length).toBeGreaterThanOrEqual(1);
      expect(registerLinks[0].getAttribute('href')).toBe('/auth/register');

      // Build My Trip button still accessible
      const buildTripLinks = screen.getAllByRole('link', { name: /build my trip/i });
      expect(buildTripLinks.length).toBeGreaterThanOrEqual(1);
      expect(buildTripLinks[0].getAttribute('href')).toBe('/build-my-trip');
    });

    it('renders Sign In and Create Account links in Footer under Services', () => {
      render(
        <MemoryRouter>
          <Footer />
        </MemoryRouter>,
      );

      const signInLink = screen.getByRole('link', { name: /^sign in$/i });
      expect(signInLink.getAttribute('href')).toBe('/auth/login');

      const createAccountLink = screen.getByRole('link', { name: /^create account$/i });
      expect(createAccountLink.getAttribute('href')).toBe('/auth/register');
    });
  });

  describe('Logged-In State', () => {
    it('displays user name and avatar button, hiding guest login/register links in desktop header', () => {
      renderWithAuth(<Header />, {
        isAuthenticated: true,
        user: sampleUser,
      });

      // User account button is visible
      const accountButton = screen.getByRole('button', { name: /user account menu/i });
      expect(accountButton).toBeDefined();
      expect(screen.getByText('Eleanor')).toBeDefined();

      // Guest links should not be in desktop actions
      expect(screen.queryByRole('link', { name: /^sign in$/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /^create account$/i })).toBeNull();
    });

    it('opens account dropdown on click and displays user profile and Sign Out button', async () => {
      const { store } = renderWithAuth(<Header />, {
        isAuthenticated: true,
        user: sampleUser,
      });

      const accountButton = screen.getByRole('button', { name: /user account menu/i });
      expect(accountButton.getAttribute('aria-expanded')).toBe('false');

      // Click to open dropdown
      fireEvent.click(accountButton);
      expect(accountButton.getAttribute('aria-expanded')).toBe('true');

      // Check dropdown content
      expect(screen.getByText('Eleanor Vance')).toBeDefined();
      expect(screen.getByText('eleanor@example.com')).toBeDefined();

      const signOutButton = screen.getByRole('menuitem', { name: /sign out/i });
      expect(signOutButton).toBeDefined();

      // Click Sign Out
      await act(async () => {
        fireEvent.click(signOutButton);
      });

      await vi.waitFor(() => {
        expect(store.getState().auth.isAuthenticated).toBe(false);
      });
      expect(store.getState().auth.user).toBeNull();
    });

    it('closes account dropdown when Escape key is pressed', () => {
      renderWithAuth(<Header />, {
        isAuthenticated: true,
        user: sampleUser,
      });

      const accountButton = screen.getByRole('button', { name: /user account menu/i });
      fireEvent.click(accountButton);
      expect(accountButton.getAttribute('aria-expanded')).toBe('true');

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(accountButton.getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('Mobile Navigation Layout & Accessibility', () => {
    it('opens mobile drawer on hamburger toggle with aria attributes and renders auth links for guests', () => {
      renderWithAuth(<Header />);

      const menuToggle = screen.getByRole('button', { name: /open main menu/i });
      expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
      expect(menuToggle.getAttribute('aria-controls')).toBe('mobile-navigation');

      fireEvent.click(menuToggle);

      const dialog = screen.getByRole('dialog', { name: /navigation menu/i });
      expect(dialog).toBeDefined();

      const closeButton = screen.getByRole('button', { name: /close menu/i });
      expect(closeButton).toBeDefined();

      // Check mobile drawer auth links
      const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
      expect(signInLinks.some((l) => l.getAttribute('href')?.startsWith('/auth/login'))).toBe(true);

      const registerLinks = screen.getAllByRole('link', { name: /create account/i });
      expect(registerLinks.some((l) => l.getAttribute('href')?.startsWith('/auth/register'))).toBe(true);
    });

    it('displays user profile and handles sign out inside mobile navigation drawer', async () => {
      const { store } = renderWithAuth(<Header />, {
        isAuthenticated: true,
        user: sampleUser,
      });

      const menuToggle = screen.getByRole('button', { name: /open main menu/i });
      fireEvent.click(menuToggle);

      // Verify user details inside mobile drawer
      expect(screen.getByText('Eleanor Vance')).toBeDefined();
      expect(screen.getByText('eleanor@example.com')).toBeDefined();

      const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
      expect(signOutButtons.length).toBeGreaterThanOrEqual(1);

      await act(async () => {
        fireEvent.click(signOutButtons[0]);
      });

      await vi.waitFor(() => {
        expect(store.getState().auth.isAuthenticated).toBe(false);
      });
      expect(store.getState().auth.user).toBeNull();
    });

    it('closes mobile drawer when Escape key is pressed', () => {
      renderWithAuth(<Header />);

      const menuToggle = screen.getByRole('button', { name: /open main menu/i });
      fireEvent.click(menuToggle);
      expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeDefined();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: /navigation menu/i })).toBeNull();
    });
  });
});
