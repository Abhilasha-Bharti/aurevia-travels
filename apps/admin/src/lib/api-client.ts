import axios, { InternalAxiosRequestConfig } from 'axios';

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

// Exclude auth login/refresh endpoints from automatic retry to prevent loops
const isRefreshRequest = (config: InternalAxiosRequestConfig) => {
  return (
    config.url === '/auth/refresh' ||
    config.url === '/auth/login' ||
    config.url === '/auth/admin/login'
  );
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
    // - it's not the refresh endpoint itself
    // - it hasn't been retried already
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !isRefreshRequest(originalRequest) &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;

      if (!refreshPromise) {
        // Single-flight refresh
        refreshPromise = (async () => {
          try {
            // Note: we use axios directly to bypass interceptors if needed, 
            // but since we exclude /auth/refresh above, using adminApiClient is fine too.
            // Using standard axios to be completely isolated from interceptors.
            const refreshUrl = `${resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL)}/auth/refresh`;
            const response = await axios.post<{ data: { accessToken: string } }>(
              refreshUrl,
              {},
              {
                withCredentials: true,
                headers: {
                  'X-Requested-With': 'XMLHttpRequest',
                },
              }
            );
            
            const newToken = response.data.data.accessToken;
            setAccessToken(newToken);
            return newToken;
          } catch (refreshError) {
            setAccessToken(null);
            // Dispatch unauthorized event to trigger logout in UI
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
  }
);
