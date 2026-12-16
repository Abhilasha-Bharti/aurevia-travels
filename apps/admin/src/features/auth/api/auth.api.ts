import { adminApiClient } from '@/lib/api-client';
import type { LoginInput } from '@aurevia/validation';
import type { AuthUser } from '@aurevia/shared-types';

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface RefreshResponse {
  accessToken: string;
}

export const authApi = {
  login: async (credentials: LoginInput) => {
    const { data } = await adminApiClient.post<{ data: AuthResponse }>('/auth/admin/login', credentials);
    return data.data;
  },

  refresh: async () => {
    const { data } = await adminApiClient.post<{ data: RefreshResponse }>('/auth/refresh');
    return data.data;
  },

  logout: async () => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>('/auth/logout');
    return data.data;
  },

  getCurrentUser: async () => {
    const { data } = await adminApiClient.get<{ data: AuthUser }>('/auth/admin/me');
    return data.data;
  },

  forgotPassword: async (payload: { email: string }) => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>('/auth/forgot-password', payload);
    return data.data;
  },

  resetPassword: async (payload: any) => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>('/auth/reset-password', payload);
    return data.data;
  },
};
