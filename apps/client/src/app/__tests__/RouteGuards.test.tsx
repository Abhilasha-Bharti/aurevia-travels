// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import { apiClient } from '@/lib/api-client';
import authReducer, { type AuthSessionStatus } from '@/features/auth/store/authSlice';
import { ClientProtectedRoute, ClientPublicAuthRoute } from '../RouteGuards';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.clearAllMocks();
});

const customerUser: AuthUser = {
  id: 'cust-1',
  email: 'guest@example.com',
  firstName: 'Eleanor',
  lastName: 'Vance',
  role: UserRole.CUSTOMER,
  status: UserStatus.ACTIVE,
  permissions: [],
};

function createStore(overrides: {
  isAuthenticated?: boolean;
  isInitialized?: boolean;
  isInitializing?: boolean;
  status?: AuthSessionStatus;
  accessToken?: string | null;
  recoveryError?: string | null;
  user?: AuthUser | null;
}) {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: overrides.user ?? null,
        accessToken:
          overrides.accessToken !== undefined
            ? overrides.accessToken
            : overrides.isAuthenticated
              ? 'mem-jwt'
              : null,
        status: overrides.status,
        recoveryError: overrides.recoveryError ?? null,
        isAuthenticated: overrides.isAuthenticated ?? false,
        isInitialized: overrides.isInitialized ?? true,
        isInitializing: overrides.isInitializing ?? false,
        isLoading: false,
        error: null,
      },
    },
  });
}

function renderClientRouteTree(
  initialEntry: string,
  storeOverrides: {
    isAuthenticated?: boolean;
    isInitialized?: boolean;
    isInitializing?: boolean;
    status?: AuthSessionStatus;
    accessToken?: string | null;
    recoveryError?: string | null;
    user?: AuthUser | null;
  },
) {
  const store = createStore(storeOverrides);
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<ClientPublicAuthRoute />}>
            <Route path="/auth/login" element={<div>Login Screen</div>} />
            <Route path="/auth/register" element={<div>Register Screen</div>} />
            <Route path="/auth/forgot-password" element={<div>Forgot Password Screen</div>} />
          </Route>
          <Route path="/auth/reset-password" element={<div>Reset Password Screen</div>} />
          <Route element={<ClientProtectedRoute />}>
            <Route path="/account" element={<div>Customer Account</div>} />
          </Route>
          <Route element={<Outlet />}>
            <Route path="/destinations" element={<div>Public Destinations</div>} />
            <Route path="/" element={<div>Home Showcase</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return { ...view, store };
}

describe('Client RouteGuards — ClientProtectedRoute & ClientPublicAuthRoute', () => {
  it('waits with PageLoader while initAuth is in progress instead of prematurely redirecting', () => {
    renderClientRouteTree('/account', { isInitialized: false, isAuthenticated: false });

    expect(screen.getByText(/preparing your experience/i)).toBeInTheDocument();
    expect(screen.queryByText('Login Screen')).not.toBeInTheDocument();
    expect(screen.queryByText('Customer Account')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /auth/login once initialization finishes', () => {
    renderClientRouteTree('/account', { isInitialized: true, isAuthenticated: false });

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Customer Account')).not.toBeInTheDocument();
  });

  it('renders protected customer outlet when initialized and authenticated', () => {
    renderClientRouteTree('/account', {
      isInitialized: true,
      isAuthenticated: true,
      user: customerUser,
    });

    expect(screen.getByText('Customer Account')).toBeInTheDocument();
  });

  it.each([
    ['/auth/login', 'Login Screen'],
    ['/auth/register', 'Register Screen'],
    ['/auth/forgot-password', 'Forgot Password Screen'],
  ])(
    'redirects signed-in customers away from guest-only %s route to / without loops',
    (route, screenLabel) => {
      renderClientRouteTree(route, {
        isInitialized: true,
        isAuthenticated: true,
        user: customerUser,
      });

      expect(screen.getByText('Home Showcase')).toBeInTheDocument();
      expect(screen.queryByText(screenLabel)).not.toBeInTheDocument();
    },
  );

  it.each([
    ['/', 'Home Showcase'],
    ['/destinations', 'Public Destinations'],
    ['/auth/login', 'Login Screen'],
    ['/auth/register', 'Register Screen'],
    ['/auth/forgot-password', 'Forgot Password Screen'],
    ['/auth/reset-password?token=abc', 'Reset Password Screen'],
  ])('allows guest access to %s without redirect loops', (route, expectedText) => {
    renderClientRouteTree(route, {
      isInitialized: true,
      isAuthenticated: false,
    });

    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });

  it('keeps public pages and /auth/reset-password accessible for signed-in users', () => {
    renderClientRouteTree('/destinations', {
      isInitialized: true,
      isAuthenticated: true,
      user: customerUser,
    });
    expect(screen.getByText('Public Destinations')).toBeInTheDocument();
    cleanup();

    renderClientRouteTree('/auth/reset-password?token=valid-tok', {
      isInitialized: true,
      isAuthenticated: true,
      user: customerUser,
    });
    expect(screen.getByText('Reset Password Screen')).toBeInTheDocument();
  });

  it('renders Session Verification Paused card on recovery_error without rendering protected content or redirecting to login', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: customerUser },
    } as never);
    const postSpy = vi.spyOn(apiClient, 'post');

    renderClientRouteTree('/account', {
      status: 'recovery_error',
      isInitialized: true,
      isAuthenticated: false,
      accessToken: 'preserved-client-jwt',
      recoveryError: 'Temporarily paused',
    });

    expect(screen.getByText('Session Verification Paused')).toBeInTheDocument();
    expect(screen.queryByText('Customer Account')).not.toBeInTheDocument();
    expect(screen.queryByText('Login Screen')).not.toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /Retry Verification/i });
    // Duplicate clicks while initializing trigger only one recovery verification
    fireEvent.click(retryBtn);
    fireEvent.click(retryBtn);

    expect(await screen.findByText('Customer Account')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledWith(
      '/auth/me',
      expect.objectContaining({
        headers: { Authorization: 'Bearer preserved-client-jwt' },
        _skipAuthRefresh: true,
      }),
    );
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('clears recovery state and navigates to /auth/login on Sign In Manually without touching Admin endpoints', () => {
    const postSpy = vi.spyOn(apiClient, 'post');
    const { store } = renderClientRouteTree('/account', {
      status: 'recovery_error',
      isInitialized: true,
      isAuthenticated: false,
      accessToken: 'preserved-client-jwt',
    });

    fireEvent.click(screen.getByRole('button', { name: /Sign In Manually/i }));

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('unauthenticated');
    expect(store.getState().auth.accessToken).toBeNull();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('keeps Session Verification Paused screen mounted without PageLoader flash while retry is pending', async () => {
    let resolveMe!: (value: unknown) => void;
    vi.spyOn(apiClient, 'get').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveMe = resolve;
        }) as never,
    );

    renderClientRouteTree('/account', {
      status: 'recovery_error',
      isInitialized: true,
      isAuthenticated: false,
      accessToken: 'preserved-client-jwt',
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry Verification/i }));

    expect(screen.getByText('Session Verification Paused')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verifying Session\.\.\./i })).toBeDisabled();
    expect(screen.queryByText(/preparing your experience/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Customer Account')).not.toBeInTheDocument();

    resolveMe({ data: { success: true, data: customerUser } });

    expect(await screen.findByText('Customer Account')).toBeInTheDocument();
  });
});
