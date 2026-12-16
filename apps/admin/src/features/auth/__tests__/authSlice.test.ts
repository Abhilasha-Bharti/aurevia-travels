import { describe, it, expect, vi, beforeEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import authReducer, { loginUser, initAuth } from '../store/authSlice';
import { authApi } from '../api/auth.api';
import { setAccessToken } from '@/lib/api-client';

vi.mock('../api/auth.api', () => ({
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
    post: vi.fn(),
    get: vi.fn(),
  },
}));

function createTestStore() {
  return configureStore({
    reducer: { auth: authReducer },
  });
}

const customerUser: AuthUser = {
  id: 'cust-1',
  email: 'customer@test.com',
  firstName: 'Customer',
  lastName: 'User',
  role: UserRole.CUSTOMER,
  status: UserStatus.ACTIVE,
  permissions: [],
};

const staffUser: AuthUser = {
  id: 'admin-1',
  email: 'admin@aurevia.com',
  firstName: 'Admin',
  lastName: 'User',
  role: UserRole.ADMIN,
  status: UserStatus.ACTIVE,
  permissions: [],
};

describe('Admin authSlice RBAC enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects customer accounts on loginUser and clears token', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      user: customerUser,
      accessToken: 'customer-token',
    });

    const store = createTestStore();
    await store.dispatch(
      loginUser({ email: customerUser.email, password: 'Password123', rememberMe: false }),
    );

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.error).toBe('Admin portal access is restricted to authorized staff');
    expect(setAccessToken).toHaveBeenCalledWith(null);
  });

  it('accepts internal staff accounts on loginUser and sets access token', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      user: staffUser,
      accessToken: 'staff-token',
    });

    const store = createTestStore();
    await store.dispatch(
      loginUser({ email: staffUser.email, password: 'Password123', rememberMe: false }),
    );

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.user).toEqual(staffUser);
    expect(state.error).toBeNull();
    expect(setAccessToken).toHaveBeenCalledWith('staff-token');
  });

  it('rejects customer session during initAuth and clears token', async () => {
    vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'customer-token' });
    vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(customerUser);

    const store = createTestStore();
    await store.dispatch(initAuth());

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.isInitialized).toBe(true);
    expect(state.user).toBeNull();
    expect(setAccessToken).toHaveBeenLastCalledWith(null);
  });

  it('initializes authenticated session for internal staff during initAuth', async () => {
    vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'staff-token' });
    vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(staffUser);

    const store = createTestStore();
    await store.dispatch(initAuth());

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.isInitialized).toBe(true);
    expect(state.user).toEqual(staffUser);
  });
});
