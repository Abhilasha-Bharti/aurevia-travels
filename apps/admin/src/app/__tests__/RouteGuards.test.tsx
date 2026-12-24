// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  Permission,
  RolePermissions,
  UserRole,
  UserStatus,
  type AuthUser,
} from '@aurevia/shared-types';
import authReducer, { type AuthSessionStatus } from '@/features/auth/store/authSlice';
import { authApi } from '@/features/auth/api/auth.api';
import { PermissionRoute, ProtectedRoute } from '../RouteGuards';

const { adminTokenRef } = vi.hoisted(() => ({
  adminTokenRef: { value: null as string | null },
}));

vi.mock('@/features/auth/api/auth.api', () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    changePassword: vi.fn(),
  },
}));

vi.mock('@/lib/api-client', () => ({
  setAccessToken: vi.fn((tok: string | null) => {
    adminTokenRef.value = tok;
  }),
  hasAccessToken: vi.fn(() => Boolean(adminTokenRef.value)),
  adminApiClient: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
  adminTokenRef.value = null;
});

function createStore(overrides: {
  isAuthenticated?: boolean;
  isInitialized?: boolean;
  isInitializing?: boolean;
  status?: AuthSessionStatus;
  recoveryError?: string | null;
  user?: AuthUser | null;
}) {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: overrides.user ?? null,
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

describe('Admin RouteGuards — ProtectedRoute & PermissionRoute', () => {
  it('shows session verification loader while auth is uninitialized', () => {
    const store = createStore({ isInitialized: false, isAuthenticated: false, user: null });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Private Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('status', { name: 'Restoring workspace session' })).toBeInTheDocument();
    expect(screen.queryByText('Private Dashboard')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated or customer accounts to /login', () => {
    const customerUser: AuthUser = {
      id: 'cust-1',
      email: 'guest@example.com',
      firstName: 'Guest',
      lastName: 'User',
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
      permissions: [],
    };
    const store = createStore({ isInitialized: true, isAuthenticated: true, user: customerUser });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Private Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Private Dashboard')).not.toBeInTheDocument();
  });

  it('blocks direct URL access with UnauthorizedPage when user lacks required permission', () => {
    const viewerUser: AuthUser = {
      id: 'viewer-1',
      email: 'viewer@aurevia.com',
      firstName: 'Riya',
      lastName: 'Sen',
      role: UserRole.VIEWER,
      status: UserStatus.ACTIVE,
      permissions: RolePermissions[UserRole.VIEWER],
    };
    const store = createStore({ isInitialized: true, isAuthenticated: true, user: viewerUser });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/employees']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route element={<PermissionRoute requiredPermission={Permission.USERS_READ} />}>
                <Route path="/employees" element={<div>Employees Table</div>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByText('Employees Table')).not.toBeInTheDocument();
    expect(screen.getByText('Insufficient Role Permissions')).toBeInTheDocument();
    expect(screen.getByText(Permission.USERS_READ)).toBeInTheDocument();

    const fallbackLink = screen.getByRole('link', { name: /Return to/ });
    expect(fallbackLink).toHaveAttribute('href', '/dashboard');
    expect(fallbackLink.querySelector('button')).toBeNull();
  });

  it('allows route rendering when user holds required permission', () => {
    const salesUser: AuthUser = {
      id: 'sales-1',
      email: 'sales@aurevia.com',
      firstName: 'Karan',
      lastName: 'Verma',
      role: UserRole.SALES_EXECUTIVE,
      status: UserStatus.ACTIVE,
      permissions: RolePermissions[UserRole.SALES_EXECUTIVE],
    };
    const store = createStore({ isInitialized: true, isAuthenticated: true, user: salesUser });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/inquiries']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route element={<PermissionRoute requiredPermission={Permission.LEADS_READ} />}>
                <Route path="/inquiries" element={<div>Inquiries Module</div>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Inquiries Module')).toBeInTheDocument();
  });

  it('renders Session Verification Paused on recovery_error without exposing protected Admin dashboard or redirecting to /login', async () => {
    const adminUser: AuthUser = {
      id: 'admin-1',
      email: 'admin@aurevia.com',
      firstName: 'Asha',
      lastName: 'Rao',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      permissions: RolePermissions[UserRole.ADMIN],
    };
    adminTokenRef.value = 'preserved-admin-jwt';
    vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(adminUser);

    const store = createStore({
      status: 'recovery_error',
      isInitialized: true,
      isAuthenticated: false,
      recoveryError: 'Temporarily paused',
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Admin Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Private Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Session Verification Paused')).toBeInTheDocument();
    expect(screen.queryByText('Private Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin Login Screen')).not.toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /Retry Verification/i });
    fireEvent.click(retryBtn);
    fireEvent.click(retryBtn);

    expect(await screen.findByText('Private Dashboard')).toBeInTheDocument();
    expect(authApi.refresh).not.toHaveBeenCalled();
    expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.status).toBe('authenticated');
  });

  it('clears Admin recovery state and navigates to /login on Sign In Manually without touching Client endpoints', () => {
    adminTokenRef.value = 'preserved-admin-jwt';
    const store = createStore({
      status: 'recovery_error',
      isInitialized: true,
      isAuthenticated: false,
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Admin Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Private Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Sign In Manually/i }));

    expect(screen.getByText('Admin Login Screen')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('unauthenticated');
    expect(adminTokenRef.value).toBeNull();
    expect(authApi.logout).not.toHaveBeenCalled();
  });
});
