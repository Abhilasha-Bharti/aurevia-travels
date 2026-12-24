// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { type InternalAxiosRequestConfig } from 'axios';
import { adminApiClient, isRefreshRequest, setAccessToken } from '../api-client';

function reqConfig(url: string): InternalAxiosRequestConfig {
  return { url } as InternalAxiosRequestConfig;
}

describe('Admin API Client Configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('configures X-Requested-With header as XMLHttpRequest by default', () => {
    expect(adminApiClient.defaults.headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('configures Content-Type and withCredentials', () => {
    expect(adminApiClient.defaults.headers['Content-Type']).toBe('application/json');
    expect(adminApiClient.defaults.withCredentials).toBe(true);
  });

  it('excludes login, portal-scoped refresh/logout, legacy refresh/logout, and recovery routes from retries', () => {
    expect(isRefreshRequest(reqConfig('/auth/refresh'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/logout'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/admin/refresh'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/admin/logout'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/login'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/admin/login'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/forgot-password'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/reset-password'))).toBe(true);
    expect(isRefreshRequest(reqConfig('/auth/reset-password?token=abc'))).toBe(true);
  });

  it('keeps authenticated endpoints including admin change-password inside auth interceptor handling', () => {
    expect(isRefreshRequest(reqConfig('/auth/admin/change-password'))).toBe(false);
    expect(isRefreshRequest(reqConfig('/auth/admin/me'))).toBe(false);
    expect(isRefreshRequest(reqConfig('/destinations'))).toBe(false);
  });

  it('uses /auth/admin/refresh for single-flight 401 refresh failure and dispatches auth:unauthorized cleanly', async () => {
    const postSpy = vi.spyOn(axios, 'post').mockRejectedValueOnce({ response: { status: 401 } });
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const handlers = (
      adminApiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers;
    const rejected = handlers[0].rejected;

    const failedErr = {
      config: { url: '/auth/admin/me', headers: {} },
      response: { status: 401 },
    };

    await expect(rejected(failedErr)).rejects.toEqual(failedErr);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/auth/admin/refresh',
      {},
      expect.objectContaining({
        withCredentials: true,
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      }),
    );
    expect(
      eventSpy.mock.calls.some(([e]) => e instanceof Event && e.type === 'auth:unauthorized'),
    ).toBe(true);
  });

  it('skips automatic refresh and auth:unauthorized when _skipAuthRefresh is set on /auth/admin/me (Phase 4E)', async () => {
    const postSpy = vi.spyOn(axios, 'post');
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const handlers = (
      adminApiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers;
    const rejected = handlers[0].rejected;

    const failedErr = {
      config: { url: '/auth/admin/me', headers: {}, _skipAuthRefresh: true },
      response: { status: 401 },
    };

    await expect(rejected(failedErr)).rejects.toEqual(failedErr);
    expect(postSpy).not.toHaveBeenCalled();
    expect(eventSpy).not.toHaveBeenCalled();
  });

  it('passes through 403 authorization rejections without refreshing or marking recoverable', async () => {
    const postSpy = vi.spyOn(axios, 'post');
    const eventSpy = vi.spyOn(window, 'dispatchEvent');

    const handlers = (
      adminApiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers;
    const rejected = handlers[0].rejected;

    const forbiddenErr = {
      config: { url: '/auth/admin/me', headers: {} },
      response: { status: 403 },
    };

    await expect(rejected(forbiddenErr)).rejects.toEqual(forbiddenErr);
    expect(postSpy).not.toHaveBeenCalled();
    expect(eventSpy).not.toHaveBeenCalled();
  });
});
