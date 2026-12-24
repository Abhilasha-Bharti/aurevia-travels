import { describe, it, expect, vi, beforeEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import authReducer, {
  initAuth,
  loginUser,
  retryAuthVerification,
} from '../store/authSlice';
import { authApi } from '../api/auth.api';
import { hasAccessToken, setAccessToken } from '@/lib/api-client';

const { tokenRef } = vi.hoisted(() => ({
  tokenRef: { value: null as string | null },
}));

vi.mock('../api/auth.api', () => ({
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
    tokenRef.value = tok;
  }),
  hasAccessToken: vi.fn(() => Boolean(tokenRef.value)),
  adminApiClient: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

function createTestStore(preloaded?: Partial<ReturnType<typeof authReducer>>) {
  return configureStore({
    reducer: { auth: authReducer },
    ...(preloaded
      ? {
          preloadedState: {
            auth: {
              user: null,
              status: 'initializing' as const,
              recoveryError: null,
              isAuthenticated: false,
              isInitialized: false,
              isInitializing: false,
              isLoading: false,
              error: null,
              ...preloaded,
            },
          },
        }
      : {}),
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
    tokenRef.value = null;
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
    expect(state.status).toBe('authenticated');
    expect(state.user).toEqual(staffUser);
    expect(hasAccessToken()).toBe(true);
  });

  describe('Phase 4E — Admin Recoverable vs Hard Auth Failure Classification & Retry', () => {
    it.each([
      ['401', { response: { status: 401 } }],
      ['403', { response: { status: 403 } }],
    ])('transitions to unauthenticated when Admin refresh fails with HTTP %s', async (_label, err) => {
      vi.mocked(authApi.refresh).mockRejectedValueOnce(err);
      const store = createTestStore();

      await store.dispatch(initAuth());

      const auth = store.getState().auth;
      expect(auth.status).toBe('unauthenticated');
      expect(auth.isAuthenticated).toBe(false);
      expect(auth.isInitialized).toBe(true);
      expect(auth.user).toBeNull();
      expect(hasAccessToken()).toBe(false);
    });

    it.each([
      ['429', { response: { status: 429 } }],
      ['503', { response: { status: 503 } }],
      ['network error', { isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }],
      ['timeout', { isAxiosError: true, code: 'ECONNABORTED', message: 'timeout exceeded' }],
    ])(
      'transitions to recovery_error without fabricating token when Admin refresh fails with %s',
      async (_label, err) => {
        vi.mocked(authApi.refresh).mockRejectedValueOnce(err);
        const store = createTestStore();

        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('recovery_error');
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.isInitialized).toBe(true);
        expect(auth.isInitializing).toBe(false);
        expect(auth.user).toBeNull();
        expect(hasAccessToken()).toBe(false);
      },
    );

    it.each([
      ['401', { response: { status: 401 } }],
      ['403', { response: { status: 403 } }],
      ['404', { response: { status: 404 } }],
    ])(
      'clears Admin token and sets unauthenticated when refresh succeeds (200) but /auth/admin/me fails with %s',
      async (_label, err) => {
        vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'fresh-admin-jwt' });
        vi.mocked(authApi.getCurrentUser).mockRejectedValueOnce(err);

        const store = createTestStore();
        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('unauthenticated');
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.user).toBeNull();
        expect(hasAccessToken()).toBe(false);
      },
    );

    it('rejects malformed or missing role payloads from /auth/admin/me as unauthenticated', async () => {
      vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'fresh-admin-jwt' });
      vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce({
        id: 'u-bad',
        email: 'bad@aurevia.com',
      } as AuthUser);

      const store = createTestStore();
      await store.dispatch(initAuth());

      expect(store.getState().auth.status).toBe('unauthenticated');
      expect(hasAccessToken()).toBe(false);
    });

    it.each([
      ['429', { response: { status: 429 } }],
      ['500', { response: { status: 500 } }],
      ['503', { response: { status: 503 } }],
      ['network error', { isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }],
      ['timeout', { isAxiosError: true, code: 'ECONNABORTED', message: 'timeout exceeded' }],
    ])(
      'preserves acquired Admin token in memory and enters recovery_error when /auth/admin/me fails with %s',
      async (_label, err) => {
        vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'preserved-admin-jwt' });
        vi.mocked(authApi.getCurrentUser).mockRejectedValueOnce(err);

        const store = createTestStore();
        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('recovery_error');
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.isInitialized).toBe(true);
        expect(auth.isInitializing).toBe(false);
        expect(auth.user).toBeNull();
        expect(hasAccessToken()).toBe(true);
        expect(tokenRef.value).toBe('preserved-admin-jwt');
        expect(authApi.getCurrentUser).toHaveBeenCalledWith({ skipAuthRefresh: true });
      },
    );

    it('deduplicates concurrent initAuth calls to prevent concurrent Admin refresh rotation', async () => {
      vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'staff-token' });
      vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(staffUser);

      const store = createTestStore();
      await Promise.all([store.dispatch(initAuth()), store.dispatch(initAuth())]);

      expect(authApi.refresh).toHaveBeenCalledTimes(1);
      expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1);
      expect(store.getState().auth.status).toBe('authenticated');
    });

    it('retryAuthVerification reuses existing Admin token first without rotating cookie and deduplicates concurrent retries', async () => {
      tokenRef.value = 'preserved-admin-jwt';
      vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(staffUser);

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
      });

      await Promise.all([
        store.dispatch(retryAuthVerification()),
        store.dispatch(retryAuthVerification()),
      ]);

      expect(authApi.refresh).not.toHaveBeenCalled();
      expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1);
      expect(authApi.getCurrentUser).toHaveBeenCalledWith({ skipAuthRefresh: true });
      expect(store.getState().auth.status).toBe('authenticated');
      expect(store.getState().auth.user).toEqual(staffUser);
    });

    it('retryAuthVerification performs one refresh + /admin/me when preserved token returns 401', async () => {
      tokenRef.value = 'expired-admin-jwt';
      vi.mocked(authApi.getCurrentUser)
        .mockRejectedValueOnce({ response: { status: 401 } })
        .mockResolvedValueOnce(staffUser);
      vi.mocked(authApi.refresh).mockResolvedValueOnce({ accessToken: 'new-admin-jwt' });

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
      });

      await store.dispatch(retryAuthVerification());

      expect(authApi.refresh).toHaveBeenCalledTimes(1);
      expect(authApi.getCurrentUser).toHaveBeenCalledTimes(2);
      expect(tokenRef.value).toBe('new-admin-jwt');
      expect(store.getState().auth.status).toBe('authenticated');
    });
  });
});
