// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  RolePermissions,
  UserRole,
  UserStatus,
  type AuthUser,
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import { authApi } from '@/features/auth/api/auth.api';
import { AdminShell } from '../AdminShell';

vi.mock('@/features/auth/api/auth.api', () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

vi.mock('@/lib/api-client', () => ({
  setAccessToken: vi.fn(),
  adminApiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

function buildUser(role: AuthUser['role']): AuthUser {
  return {
    id: `${role}-1`,
    email: `${role}@aurevia.com`,
    firstName: 'Aarav',
    lastName: 'Mehta',
    role,
    status: UserStatus.ACTIVE,
    department: 'Operations',
    permissions: RolePermissions[role],
  };
}

function renderShell(user: AuthUser, initialPath = '/dashboard') {
  const store = configureStore({
    reducer: { auth: authReducer },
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

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route element={<AdminShell />}>
              <Route path="/dashboard" element={<div>Dashboard Content</div>} />
              <Route path="/inquiries" element={<div>Inquiries Content</div>} />
              <Route path="/destinations" element={<div>Destinations Content</div>} />
              <Route path="/destinations/new" element={<div>New Destination Content</div>} />
              <Route path="/roles" element={<div>Roles Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    ),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('AdminShell — Navigation, Accessibility, Drawer & Logout', () => {
  it('renders role-filtered navigation links, breadcrumbs, and active state', () => {
    renderShell(buildUser(UserRole.CONTENT_MANAGER), '/destinations/new');

    expect(screen.getByRole('heading', { name: 'Destinations' })).toBeInTheDocument();
    expect(screen.getByLabelText('Breadcrumb')).toHaveTextContent('New Destination');

    const primaryNav = screen.getByRole('navigation', { name: 'Primary workspace navigation' });
    const activeLink = within(primaryNav).getByRole('link', { name: 'Destinations' });
    expect(activeLink).toHaveAttribute('aria-current', 'page');
    // MED-01: verify contrasting accent focus-visible ring class on dark sidebar links
    expect(activeLink.className).toContain('focus-visible:ring-accent');

    // Content manager does not have LEADS_READ or USERS_READ
    expect(screen.queryByRole('link', { name: 'Trip Inquiries' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Employees' })).not.toBeInTheDocument();
  });

  it('toggles collapsed sidebar state and displays tooltip when collapsed without resetting on navigation', () => {
    renderShell(buildUser(UserRole.SUPER_ADMIN), '/dashboard');

    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar navigation' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapseBtn);

    const expandBtn = screen.getByRole('button', { name: 'Expand sidebar navigation' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');

    const inquiriesLink = screen.getByRole('link', { name: 'Trip Inquiries' });
    fireEvent.mouseEnter(inquiriesLink);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Trip Inquiries');

    fireEvent.click(inquiriesLink);
    expect(screen.getByText('Inquiries Content')).toBeInTheDocument();
    // Sidebar stays collapsed after navigation
    expect(screen.getByRole('button', { name: 'Expand sidebar navigation' })).toBeInTheDocument();
  });

  it('opens mobile drawer, blocks background interaction, and closes on Escape restoring focus', () => {
    renderShell(buildUser(UserRole.ADMIN), '/dashboard');

    const menuTrigger = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuTrigger);
    expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const closeBtn = screen.getByRole('button', { name: 'Close navigation menu' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(menuTrigger);
  });

  it('closes mobile drawer, restores inert/aria-hidden, moves focus, and cleans up matchMedia listener on desktop resize (>= 1024px)', () => {
    let changeHandler: ((event: { matches: boolean }) => void) | null = null;
    const addEventListenerSpy = vi.fn((event: string, cb: (e: { matches: boolean }) => void) => {
      if (event === 'change') changeHandler = cb;
    });
    const removeEventListenerSpy = vi.fn();

    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: addEventListenerSpy,
        removeEventListener: removeEventListenerSpy,
      })),
    });

    try {
      const { unmount } = renderShell(buildUser(UserRole.ADMIN), '/dashboard');

      const mainEl = screen.getByRole('main');
      const mainWrapper = mainEl.parentElement as HTMLDivElement & { inert: boolean };
      const menuTrigger = screen.getByRole('button', { name: 'Open navigation menu' });
      fireEvent.click(menuTrigger);
      expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

      expect(mainWrapper).toHaveAttribute('aria-hidden', 'true');
      expect(mainWrapper.inert).toBe(true);
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Close navigation menu' }),
      );

      act(() => {
        changeHandler?.({ matches: true });
      });

      expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
      expect(mainWrapper).not.toHaveAttribute('aria-hidden');
      expect(mainWrapper.inert).toBe(false);
      expect(screen.getByRole('main')).toBe(mainEl);
      expect(document.activeElement).toBe(mainEl);

      unmount();
      expect(removeEventListenerSpy).toHaveBeenCalledWith('change', expect.any(Function));
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('opens profile menu, hides Roles link for non-admin users, and executes Sign Out via existing auth flow', async () => {
    vi.mocked(authApi.logout).mockResolvedValueOnce({ message: 'Logged out successfully' });
    const { store } = renderShell(buildUser(UserRole.SALES_EXECUTIVE), '/dashboard');

    const profileTrigger = screen.getByRole('button', { name: /Account menu for Aarav Mehta/ });
    fireEvent.click(profileTrigger);

    const menu = screen.getByRole('menu', { name: 'User profile menu' });
    expect(menu).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Roles & Permissions' })).not.toBeInTheDocument();

    const signOutItem = screen.getByRole('menuitem', { name: 'Sign Out' });
    fireEvent.click(signOutItem);

    await waitFor(() => {
      expect(authApi.logout).toHaveBeenCalledTimes(1);
      expect(store.getState().auth.isAuthenticated).toBe(false);
      expect(store.getState().auth.user).toBeNull();
    });
  });
});
