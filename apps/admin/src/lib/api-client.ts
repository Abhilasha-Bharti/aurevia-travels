import axios, { InternalAxiosRequestConfig } from 'axios';

declare module 'axios' {
  export interface AxiosRequestConfig {
    _retry?: boolean;
    _skipAuthRefresh?: boolean;
  }
}

function resolveApiBaseUrl(raw?: string): string {
  if (!raw || !raw.trim()) return '/api/v1';
  let clean = raw.trim().replace(/\/+$/, '');
  if (!clean.endsWith('/api/v1')) {
    clean = `${clean}/api/v1`;
  }
  return clean;
}

export const adminApiClient = axios.create({
  baseURL: resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  withCredentials: true,
});

let currentToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setAccessToken = (token: string | null) => {
  currentToken = token;
};

export const hasAccessToken = (): boolean => Boolean(currentToken);

/**
 * Safely extract an API error message from Axios-shaped error responses without exposing stack traces.
 */
export function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: unknown }).response;
    if (typeof response === 'object' && response !== null && 'data' in response) {
      const data = (response as { data?: unknown }).data;
      if (typeof data === 'object' && data !== null && 'error' in data) {
        const apiError = (data as { error?: unknown }).error;
        if (typeof apiError === 'object' && apiError !== null && 'message' in apiError) {
          const message = (apiError as { message?: unknown }).message;
          if (typeof message === 'string' && message.trim().length > 0) {
            return message;
          }
        }
      }
    }
  }
  return fallback;
}

const AUTH_PUBLIC_NO_RETRY_PATHS = new Set([
  '/auth/refresh',
  '/auth/logout',
  '/auth/admin/refresh',
  '/auth/admin/logout',
  '/auth/login',
  '/auth/admin/login',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

// Exclude auth login, refresh, logout, and public recovery endpoints from Bearer injection and retry loops
export const isRefreshRequest = (config: InternalAxiosRequestConfig) => {
  const path = config.url?.split('?')[0] ?? '';
  return AUTH_PUBLIC_NO_RETRY_PATHS.has(path);
};

adminApiClient.interceptors.request.use((config) => {
  if (currentToken && !isRefreshRequest(config)) {
    config.headers.Authorization = `Bearer ${currentToken}`;
  }
  return config;
});

adminApiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Only attempt refresh if:
    // - status is 401
    // - not explicitly opted out by recovery/init verification
    // - it's not an excluded auth endpoint
    // - it hasn't been retried already
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._skipAuthRefresh &&
      !isRefreshRequest(originalRequest) &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;

      if (!refreshPromise) {
        // Single-flight refresh using standard axios so interceptors never recurse
        refreshPromise = (async () => {
          try {
            const refreshUrl = `${resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL)}/auth/admin/refresh`;
            const response = await axios.post<{ data: { accessToken: string } }>(
              refreshUrl,
              {},
              {
                withCredentials: true,
                headers: {
                  'X-Requested-With': 'XMLHttpRequest',
                },
              },
            );

            const newToken = response.data.data.accessToken;
            setAccessToken(newToken);
            return newToken;
          } catch {
            setAccessToken(null);
            window.dispatchEvent(new Event('auth:unauthorized'));
            return null;
          } finally {
            refreshPromise = null;
          }
        })();
      }

      const newToken = await refreshPromise;

      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return adminApiClient(originalRequest);
      }
    }

    return Promise.reject(error);
  },
);
