import { describe, it, expect, vi, beforeEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import { apiClient } from '@/lib/api-client';
import authReducer, {
  clearAuth,
  initAuth,
  loginUser,
  logoutUser,
  refreshAccessToken,
  registerUser,
  retryAuthVerification,
} from '../store/authSlice';
import { authApi } from '../api/auth.api';

function createTestStore(preloaded?: Partial<ReturnType<typeof authReducer>>) {
  return configureStore({
    reducer: { auth: authReducer },
    ...(preloaded
      ? {
          preloadedState: {
            auth: {
              user: null,
              accessToken: null,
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

const sampleCustomer: AuthUser = {
  id: 'cust-101',
  email: 'eleanor@example.com',
  firstName: 'Eleanor',
  lastName: 'Vance',
  role: UserRole.CUSTOMER,
  status: UserStatus.ACTIVE,
  permissions: [],
};

describe('Client Auth API & Redux authSlice — Core Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('unwraps backend { success: true, data: { user, accessToken } } on loginUser (AUTH-C01)', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          user: sampleCustomer,
          accessToken: 'cust-access-jwt',
        },
      },
    } as never);

    const store = createTestStore();
    await store.dispatch(
      loginUser({ email: sampleCustomer.email, password: 'Password123!', rememberMe: true }),
    );

    expect(postSpy).toHaveBeenCalledWith('/auth/client/login', {
      email: sampleCustomer.email,
      password: 'Password123!',
      rememberMe: true,
    });

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.isInitialized).toBe(true);
    expect(state.user).toEqual(sampleCustomer);
    expect(state.accessToken).toBe('cust-access-jwt');
    expect(state.error).toBeNull();
  });

  it('unwraps backend envelope on registerUser and refreshAccessToken (AUTH-C01)', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            user: sampleCustomer,
            accessToken: 'reg-access-jwt',
          },
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            accessToken: 'refreshed-access-jwt',
          },
        },
      } as never);

    const store = createTestStore();
    await store.dispatch(
      registerUser({
        email: sampleCustomer.email,
        password: 'Password123!',
        firstName: 'Eleanor',
        lastName: 'Vance',
        phone: '+919876543210',
      }),
    );

    expect(postSpy).toHaveBeenNthCalledWith(1, '/auth/client/register', {
      email: sampleCustomer.email,
      password: 'Password123!',
      firstName: 'Eleanor',
      lastName: 'Vance',
      phone: '+919876543210',
    });
    expect(store.getState().auth.user).toEqual(sampleCustomer);
    expect(store.getState().auth.accessToken).toBe('reg-access-jwt');

    await store.dispatch(refreshAccessToken());
    expect(postSpy).toHaveBeenNthCalledWith(2, '/auth/client/refresh');
    expect(store.getState().auth.accessToken).toBe('refreshed-access-jwt');
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('rejects malformed auth payloads safely without setting partial authenticated state', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: {} },
    } as never);

    const store = createTestStore();
    await store.dispatch(loginUser({ email: sampleCustomer.email, password: 'Password123!' }));

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.accessToken).toBeNull();
    expect(state.error).toBe('Login failed');
  });

  it('restores customer session via initAuth using /auth/refresh + /auth/me and prevents duplicate init calls (AUTH-H01)', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'restored-access-jwt' } },
    } as never);
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: sampleCustomer },
    } as never);

    const store = createTestStore();
    await Promise.all([store.dispatch(initAuth()), store.dispatch(initAuth())]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith('/auth/client/refresh');
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledWith('/auth/me', {
      headers: { Authorization: 'Bearer restored-access-jwt' },
      _skipAuthRefresh: true,
    });

    const state = store.getState().auth;
    expect(state.isInitialized).toBe(true);
    expect(state.isAuthenticated).toBe(true);
    expect(state.user).toEqual(sampleCustomer);
    expect(state.accessToken).toBe('restored-access-jwt');

    // Subsequent initAuth after initialization is a no-op
    await store.dispatch(initAuth());
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('handles expired or missing refresh cookie on initAuth without marking authenticated (AUTH-H01)', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce({ response: { status: 401 } });

    const store = createTestStore();
    await store.dispatch(initAuth());

    const state = store.getState().auth;
    expect(state.isInitialized).toBe(true);
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.accessToken).toBeNull();
  });

  it('clears local auth state on logoutUser success AND on logoutUser API failure (AUTH-H03)', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { success: true, data: { message: 'Logged out' } } } as never)
      .mockRejectedValueOnce(new Error('Network offline'));

    const store1 = createTestStore({
      user: sampleCustomer,
      accessToken: 'tok-1',
      isAuthenticated: true,
      isInitialized: true,
    });
    await store1.dispatch(logoutUser());
    expect(postSpy).toHaveBeenNthCalledWith(1, '/auth/client/logout');
    expect(store1.getState().auth.isAuthenticated).toBe(false);
    expect(store1.getState().auth.user).toBeNull();
    expect(store1.getState().auth.accessToken).toBeNull();

    const store2 = createTestStore({
      user: sampleCustomer,
      accessToken: 'tok-2',
      isAuthenticated: true,
      isInitialized: true,
    });
    await store2.dispatch(logoutUser());
    expect(store2.getState().auth.isAuthenticated).toBe(false);
    expect(store2.getState().auth.user).toBeNull();
    expect(store2.getState().auth.accessToken).toBeNull();
  });

  it('supports typed forgotPassword (with portal="client") and resetPassword contracts without browser storage side effects', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: { message: 'If an account exists for this email, password reset instructions have been sent.' },
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: { message: 'Password has been reset successfully' },
        },
      } as never);

    const forgotRes = await authApi.forgotPassword({ email: '  GUEST@Example.com ' });
    expect(postSpy).toHaveBeenNthCalledWith(1, '/auth/forgot-password', {
      email: 'guest@example.com',
      portal: 'client',
    });
    expect(forgotRes.message).toMatch(/if an account exists/i);

    const resetRes = await authApi.resetPassword({
      token: '  raw-token-123 ',
      password: 'NewStrongPassword123!',
    });
    expect(postSpy).toHaveBeenNthCalledWith(2, '/auth/reset-password', {
      token: 'raw-token-123',
      password: 'NewStrongPassword123!',
    });
    expect(resetRes.message).toMatch(/reset successfully/i);

    const store = createTestStore({
      user: sampleCustomer,
      accessToken: 'tok-clear',
      isAuthenticated: true,
    });
    store.dispatch(clearAuth());
    expect(store.getState().auth.accessToken).toBeNull();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  describe('Phase 4E — Recoverable vs Hard Auth Failure Classification & Retry', () => {
    it.each([
      ['401', { response: { status: 401 } }],
      ['403', { response: { status: 403 } }],
    ])('transitions to unauthenticated when /auth/client/refresh fails with HTTP %s', async (_label, err) => {
      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(err);
      const store = createTestStore();

      await store.dispatch(initAuth());

      const auth = store.getState().auth;
      expect(auth.status).toBe('unauthenticated');
      expect(auth.isInitialized).toBe(true);
      expect(auth.isAuthenticated).toBe(false);
      expect(auth.accessToken).toBeNull();
      expect(auth.user).toBeNull();
    });

    it.each([
      ['429 rate limit', { response: { status: 429 } }],
      ['503 service unavailable', { response: { status: 503 } }],
      ['network error', { isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }],
      ['timeout', { isAxiosError: true, code: 'ECONNABORTED', message: 'timeout of 5000ms exceeded' }],
    ])(
      'transitions to recovery_error without fabricating a token when refresh fails due to %s',
      async (_label, err) => {
        vi.spyOn(apiClient, 'post').mockRejectedValueOnce(err);
        const store = createTestStore();

        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('recovery_error');
        expect(auth.isInitialized).toBe(true);
        expect(auth.isInitializing).toBe(false);
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.accessToken).toBeNull();
        expect(auth.user).toBeNull();
      },
    );

    it.each([
      ['401', { response: { status: 401 } }],
      ['403', { response: { status: 403 } }],
      ['404', { response: { status: 404 } }],
    ])(
      'clears acquired token and sets unauthenticated when refresh succeeds (200) but /auth/me returns %s',
      async (_label, err) => {
        vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
          data: { success: true, data: { accessToken: 'fresh-client-jwt' } },
        } as never);
        vi.spyOn(apiClient, 'get').mockRejectedValueOnce(err);

        const store = createTestStore();
        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('unauthenticated');
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.accessToken).toBeNull();
        expect(auth.user).toBeNull();
      },
    );

    it.each([
      ['429', { response: { status: 429 } }],
      ['500', { response: { status: 500 } }],
      ['503', { response: { status: 503 } }],
      ['network error', { isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }],
      ['timeout', { isAxiosError: true, code: 'ECONNABORTED', message: 'timeout exceeded' }],
    ])(
      'preserves acquired accessToken in memory and enters recovery_error when refresh succeeds (200) and /auth/me fails with %s',
      async (_label, err) => {
        vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
          data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
        } as never);
        vi.spyOn(apiClient, 'get').mockRejectedValueOnce(err);

        const store = createTestStore();
        await store.dispatch(initAuth());

        const auth = store.getState().auth;
        expect(auth.status).toBe('recovery_error');
        expect(auth.isInitialized).toBe(true);
        expect(auth.isInitializing).toBe(false);
        expect(auth.isAuthenticated).toBe(false);
        expect(auth.user).toBeNull();
        expect(auth.accessToken).toBe('preserved-client-jwt');
      },
    );

    it('retryAuthVerification reuses existing token for /auth/me first without calling refresh, and prevents duplicate retries', async () => {
      const postSpy = vi.spyOn(apiClient, 'post');
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { success: true, data: sampleCustomer },
      } as never);

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
        accessToken: 'preserved-client-jwt',
      });

      await Promise.all([
        store.dispatch(retryAuthVerification()),
        store.dispatch(retryAuthVerification()),
      ]);

      expect(postSpy).not.toHaveBeenCalled();
      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(getSpy).toHaveBeenCalledWith('/auth/me', {
        headers: { Authorization: 'Bearer preserved-client-jwt' },
        _skipAuthRefresh: true,
      });
      const auth = store.getState().auth;
      expect(auth.status).toBe('authenticated');
      expect(auth.isAuthenticated).toBe(true);
      expect(auth.user).toEqual(sampleCustomer);
    });

    it('retryAuthVerification performs one refresh + /auth/me when preserved token returns 401', async () => {
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'new-client-jwt' } },
      } as never);
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce({ response: { status: 401 } })
        .mockResolvedValueOnce({
          data: { success: true, data: sampleCustomer },
        } as never);

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
        accessToken: 'stale-client-jwt',
      });

      await store.dispatch(retryAuthVerification());

      expect(postSpy).toHaveBeenCalledTimes(1);
      expect(postSpy).toHaveBeenCalledWith('/auth/client/refresh');
      expect(getSpy).toHaveBeenCalledTimes(2);
      expect(getSpy).toHaveBeenNthCalledWith(2, '/auth/me', {
        headers: { Authorization: 'Bearer new-client-jwt' },
        _skipAuthRefresh: true,
      });
      expect(store.getState().auth.status).toBe('authenticated');
      expect(store.getState().auth.accessToken).toBe('new-client-jwt');
    });

    it('keeps status in recovery_error with isRetrying=true during pending retry without granting auth state', async () => {
      let resolveMe!: (value: unknown) => void;
      vi.spyOn(apiClient, 'get').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveMe = resolve;
          }) as never,
      );

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
        accessToken: 'preserved-client-jwt',
        recoveryError: 'Temporarily paused',
      });

      const pendingPromise = store.dispatch(retryAuthVerification());

      const midRetry = store.getState().auth;
      expect(midRetry.status).toBe('recovery_error');
      expect(midRetry.isInitializing).toBe(true);
      expect(midRetry.isRetrying).toBe(true);
      expect(midRetry.isAuthenticated).toBe(false);
      expect(midRetry.user).toBeNull();

      resolveMe({ data: { success: true, data: sampleCustomer } });
      await pendingPromise;

      const settled = store.getState().auth;
      expect(settled.status).toBe('authenticated');
      expect(settled.isInitializing).toBe(false);
      expect(settled.isRetrying).toBe(false);
      expect(settled.isAuthenticated).toBe(true);
      expect(settled.user).toEqual(sampleCustomer);
    });

    it('never sets isAuthenticated=true from refreshAccessToken alone when user identity is absent', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token-only-jwt' } },
      } as never);

      const store = createTestStore({
        status: 'recovery_error',
        isInitialized: true,
        isAuthenticated: false,
        user: null,
        accessToken: null,
      });

      await store.dispatch(refreshAccessToken());

      const auth = store.getState().auth;
      expect(auth.accessToken).toBe('token-only-jwt');
      expect(auth.isAuthenticated).toBe(false);
      expect(auth.status).toBe('recovery_error');
      expect(auth.user).toBeNull();
    });
  });
});
