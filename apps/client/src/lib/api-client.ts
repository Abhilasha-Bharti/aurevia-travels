import axios from 'axios';
import { store } from '@/store';
import { refreshAccessToken } from '@/features/auth/store/authSlice';

declare module 'axios' {
  export interface AxiosRequestConfig {
    _retry?: boolean;
    _skipAuthRefresh?: boolean;
  }
}

/**
 * Axios instance configured for the Aurevia API.
 *
 * Features:
 * - Auto-attaches Authorization header from Redux store (in memory only)
 * - Auto-refreshes expired access tokens on 401 responses (single-flight queue)
 * - Sends HttpOnly refresh cookies via withCredentials and anti-CSRF header
 * - Dispatches a deduplicated `auth:unauthorized` event when session recovery fails
 */
function resolveApiBaseUrl(raw?: string): string {
  if (!raw || !raw.trim()) return '/api/v1';
  let clean = raw.trim().replace(/\/+$/, '');
  if (!clean.endsWith('/api/v1')) {
    clean = `${clean}/api/v1`;
  }
  return clean;
}

const PUBLIC_AUTH_NO_RETRY_PATHS = new Set([
  '/auth/login',
  '/auth/client/login',
  '/auth/admin/login',
  '/auth/register',
  '/auth/client/register',
  '/auth/refresh',
  '/auth/client/refresh',
  '/auth/admin/refresh',
  '/auth/logout',
  '/auth/client/logout',
  '/auth/admin/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

export function isAuthNoRetryRequest(url?: string): boolean {
  const path = url?.split('?')[0] ?? '';
  return PUBLIC_AUTH_NO_RETRY_PATHS.has(path);
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  withCredentials: true, // Send cookies (refresh token)
});

// ── Request interceptor: attach access token ───────────────

apiClient.interceptors.request.use((config) => {
  if (isAuthNoRetryRequest(config.url)) {
    return config;
  }

  const existingAuthHeader = config.headers?.Authorization || config.headers?.authorization;
  if (!existingAuthHeader) {
    const { accessToken } = store.getState().auth;
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  }
  return config;
});

// ── Response interceptor: handle 401 + single-flight refresh ─

interface RefreshSubscriber {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

let isRefreshing = false;
let refreshSubscribers: RefreshSubscriber[] = [];
let hasDispatchedUnauthorized = false;

export function resetUnauthorizedNotification(): void {
  hasDispatchedUnauthorized = false;
}

function dispatchUnauthorizedOnce(): void {
  if (hasDispatchedUnauthorized) return;
  hasDispatchedUnauthorized = true;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event('auth:unauthorized'));
  }
}

function subscribeTokenRefresh(resolve: (token: string) => void, reject: (error: unknown) => void) {
  refreshSubscribers.push({ resolve, reject });
}

function onTokenRefreshed(token: string) {
  refreshSubscribers.forEach((sub) => sub.resolve(token));
  refreshSubscribers = [];
}

function onTokenRefreshFailed(error: unknown) {
  refreshSubscribers.forEach((sub) => sub.reject(error));
  refreshSubscribers = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!originalRequest) {
      return Promise.reject(error);
    }

    // 1. Pass through non-401s (including 403 permissions), retried calls, explicit opt-outs, and public auth endpoints
    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      originalRequest._skipAuthRefresh ||
      isAuthNoRetryRequest(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    // 2. Identify anonymous public requests.
    // If the request never had an Authorization header and no user is authenticated in state,
    // never attempt token refresh or emit an unauthorized event.
    const hadAuthHeader = Boolean(
      originalRequest.headers?.Authorization ||
      originalRequest.headers?.authorization,
    );
    const { accessToken, isAuthenticated } = store.getState().auth;

    if (!hadAuthHeader && !accessToken && !isAuthenticated) {
      return Promise.reject(error);
    }

    // 3. Prevent redirect and refresh loops
    originalRequest._retry = true;

    // 4. Queue concurrent requests while token is actively refreshing
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        subscribeTokenRefresh(
          (token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient.request(originalRequest));
          },
          (err: unknown) => {
            reject(err);
          },
        );
      });
    }

    isRefreshing = true;

    try {
      const result = await store.dispatch(refreshAccessToken()).unwrap();
      if (!result?.accessToken) {
        throw new Error('Missing refreshed access token');
      }
      isRefreshing = false;
      hasDispatchedUnauthorized = false;
      onTokenRefreshed(result.accessToken);
      originalRequest.headers.Authorization = `Bearer ${result.accessToken}`;
      return apiClient.request(originalRequest);
    } catch (refreshErr) {
      isRefreshing = false;
      onTokenRefreshFailed(refreshErr);
      dispatchUnauthorizedOnce();

      // Safe navigation: only redirect to login if not already on a public or auth page
      if (typeof window !== 'undefined' && window.location) {
        const currentPath = window.location.pathname || '';
        const isPublicOrAuthPage =
          currentPath.startsWith('/auth') ||
          currentPath === '/' ||
          currentPath.startsWith('/destinations') ||
          currentPath.startsWith('/hotels') ||
          currentPath.startsWith('/places') ||
          currentPath.startsWith('/build-my-trip');

        if (!isPublicOrAuthPage) {
          window.location.href = '/auth/login';
        }
      }

      return Promise.reject(error);
    }
  },
);
