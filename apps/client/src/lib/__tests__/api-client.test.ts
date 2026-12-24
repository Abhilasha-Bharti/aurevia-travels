// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient, isAuthNoRetryRequest, resetUnauthorizedNotification } from '../api-client';
import { store } from '@/store';

describe('Client API Client Configuration & 401 Interceptors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetUnauthorizedNotification();
  });

  it('configures X-Requested-With header as XMLHttpRequest by default', () => {
    expect(apiClient.defaults.headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('configures Content-Type and withCredentials', () => {
    expect(apiClient.defaults.headers['Content-Type']).toBe('application/json');
    expect(apiClient.defaults.withCredentials).toBe(true);
  });

  it('1. Anonymous public API request: rejects 401 without dispatching token refresh or redirecting to login', async () => {
    // Ensure store has no auth credentials
    const getStateSpy = vi.spyOn(store, 'getState').mockReturnValue({
      auth: { accessToken: null, isAuthenticated: false, user: null, isLoading: false, error: null },
    } as any);

    const dispatchSpy = vi.spyOn(store, 'dispatch');

    const error401 = {
      config: {
        url: '/destinations',
        headers: {},
      },
      response: { status: 401, data: { message: 'Unauthorized' } },
    };

    // Grab the response error handler from apiClient interceptors
    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;

    await expect(handler(error401)).rejects.toEqual(error401);
    expect(dispatchSpy).not.toHaveBeenCalled();

    getStateSpy.mockRestore();
    dispatchSpy.mockRestore();
  });

  it('2. Prevention of redirect loops: rejects if request has already been retried once (_retry = true)', async () => {
    const errorAlreadyRetried = {
      config: {
        url: '/users/profile',
        headers: { Authorization: 'Bearer old-token' },
        _retry: true,
      },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(errorAlreadyRetried)).rejects.toEqual(errorAlreadyRetried);
  });

  it('3. Auth endpoint: never retries requests to /auth/ endpoints on 401', async () => {
    const authError = {
      config: {
        url: '/auth/login',
        headers: {},
      },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(authError)).rejects.toEqual(authError);
  });

  it('4. Successful refresh: attempts token refresh on protected 401 and updates Authorization header', async () => {
    const getStateSpy = vi.spyOn(store, 'getState').mockReturnValue({
      auth: { accessToken: 'expired-token', isAuthenticated: true, user: null, isLoading: false, error: null },
    } as any);

    const mockUnwrap = vi.fn().mockResolvedValue({ accessToken: 'new-valid-token' });
    const dispatchSpy = vi.spyOn(store, 'dispatch').mockReturnValue({ unwrap: mockUnwrap } as any);

    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({ data: { success: true } } as any);

    const protectedError = {
      config: {
        url: '/users/profile',
        headers: { Authorization: 'Bearer expired-token' },
      },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await handler(protectedError);

    expect(dispatchSpy).toHaveBeenCalled();
    expect(protectedError.config.headers.Authorization).toBe('Bearer new-valid-token');

    getStateSpy.mockRestore();
    dispatchSpy.mockRestore();
    requestSpy.mockRestore();
  });

  it('5. Failed refresh: handles refresh failure cleanly and rejects error', async () => {
    const getStateSpy = vi.spyOn(store, 'getState').mockReturnValue({
      auth: { accessToken: 'expired-token', isAuthenticated: true, user: null, isLoading: false, error: null },
    } as any);

    const mockUnwrap = vi.fn().mockRejectedValue(new Error('Refresh expired'));
    const dispatchSpy = vi.spyOn(store, 'dispatch').mockReturnValue({ unwrap: mockUnwrap } as any);

    const protectedError = {
      config: {
        url: '/users/profile',
        headers: { Authorization: 'Bearer expired-token' },
      },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(protectedError)).rejects.toEqual(protectedError);

    getStateSpy.mockRestore();
    dispatchSpy.mockRestore();
  });

  it('6. Non-401 error (e.g. 500 internal server error): passes error through without token operations', async () => {
    const error500 = {
      config: { url: '/destinations', headers: {} },
      response: { status: 500, data: { message: 'Server Error' } },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(error500)).rejects.toEqual(error500);
  });

  it('7. 403 Forbidden permission error: passes through without refresh or auth:unauthorized event (AUTH-L01)', async () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const error403 = {
      config: { url: '/users', headers: { Authorization: 'Bearer valid-token' } },
      response: { status: 403, data: { error: { code: 'AUTHORIZATION_ERROR' } } },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(error403)).rejects.toEqual(error403);
    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(eventSpy).not.toHaveBeenCalled();

    dispatchSpy.mockRestore();
    eventSpy.mockRestore();
  });

  it('8. Protected /auth/me IS eligible for 401 refresh retry while client/legacy auth routes remain excluded (AUTH-L01)', () => {
    expect(isAuthNoRetryRequest('/auth/me')).toBe(false);
    expect(isAuthNoRetryRequest('/auth/login')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/client/login')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/register')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/client/register')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/refresh')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/client/refresh')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/logout')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/client/logout')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/forgot-password')).toBe(true);
    expect(isAuthNoRetryRequest('/auth/reset-password?token=abc')).toBe(true);
  });

  it('9. Failed refresh emits auth:unauthorized event once without spamming duplicate events (AUTH-L01)', async () => {
    const getStateSpy = vi.spyOn(store, 'getState').mockReturnValue({
      auth: { accessToken: 'expired-token', isAuthenticated: true, user: null, isLoading: false, error: null },
    } as any);
    const mockUnwrap = vi.fn().mockRejectedValue(new Error('Refresh expired'));
    const dispatchSpy = vi.spyOn(store, 'dispatch').mockReturnValue({ unwrap: mockUnwrap } as any);
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const protectedError1 = {
      config: { url: '/auth/me', headers: { Authorization: 'Bearer expired-token' } },
      response: { status: 401 },
    };
    const protectedError2 = {
      config: { url: '/auth/me', headers: { Authorization: 'Bearer expired-token' } },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(protectedError1)).rejects.toEqual(protectedError1);
    await expect(handler(protectedError2)).rejects.toEqual(protectedError2);

    const unauthorizedCalls = eventSpy.mock.calls.filter(
      ([evt]) => evt instanceof Event && evt.type === 'auth:unauthorized',
    );
    expect(unauthorizedCalls).toHaveLength(1);

    getStateSpy.mockRestore();
    dispatchSpy.mockRestore();
    eventSpy.mockRestore();
  });

  it('10. Skips automatic refresh & auth:unauthorized when _skipAuthRefresh is set on /auth/me (Phase 4E)', async () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const initMeError = {
      config: {
        url: '/auth/me',
        headers: { Authorization: 'Bearer refreshed-jwt' },
        _skipAuthRefresh: true,
      },
      response: { status: 401 },
    };

    const handler = (apiClient.interceptors.response as any).handlers[0].rejected;
    await expect(handler(initMeError)).rejects.toEqual(initMeError);

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(eventSpy).not.toHaveBeenCalled();

    dispatchSpy.mockRestore();
    eventSpy.mockRestore();
  });
});
