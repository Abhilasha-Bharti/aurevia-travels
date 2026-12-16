import axios from 'axios';
import { store } from '@/store';
import { refreshAccessToken } from '@/features/auth/store/authSlice';

/**
 * Axios instance configured for the Aurevia API.
 *
 * Features:
 * - Auto-attaches Authorization header from Redux store
 * - Auto-refreshes access token on 401 responses
 * - Sends credentials (cookies) for refresh token
 */
function resolveApiBaseUrl(raw?: string): string {
  if (!raw || !raw.trim()) return '/api/v1';
  let clean = raw.trim().replace(/\/+$/, '');
  if (!clean.endsWith('/api/v1')) {
    clean = `${clean}/api/v1`;
  }
  return clean;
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
  const { accessToken } = store.getState().auth;
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// ── Response interceptor: handle 401 + auto-refresh ────────

interface RefreshSubscriber {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

let isRefreshing = false;
let refreshSubscribers: RefreshSubscriber[] = [];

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

    // 1. Don't retry non-401s, already-retried requests, or auth endpoints
    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      originalRequest.url?.includes('/auth/')
    ) {
      return Promise.reject(error);
    }

    // 2. Identify anonymous public requests.
    // If the request never had an Authorization header and no user is authenticated in state,
    // this is an anonymous visitor call. Never attempt token refresh or force a login redirect.
    const hadAuthHeader = Boolean(
      originalRequest.headers?.Authorization ||
      originalRequest.headers?.authorization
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
          }
        );
      });
    }

    isRefreshing = true;

    try {
      const result = await store.dispatch(refreshAccessToken()).unwrap();
      isRefreshing = false;
      onTokenRefreshed(result.accessToken);
      originalRequest.headers.Authorization = `Bearer ${result.accessToken}`;
      return apiClient.request(originalRequest);
    } catch (refreshErr) {
      isRefreshing = false;
      onTokenRefreshFailed(refreshErr);

      // Safe navigation: only redirect to login if not already on a public or auth page
      if (typeof window !== 'undefined' && window.location) {
        const currentPath = window.location.pathname || '';
        const isPublicOrAuthPage =
          currentPath.startsWith('/auth') ||
          currentPath === '/' ||
          currentPath.startsWith('/destinations') ||
          currentPath.startsWith('/build-my-trip');

        if (!isPublicOrAuthPage) {
          window.location.href = '/auth/login';
        }
      }

      return Promise.reject(error);
    }
  },
);
