import { adminApiClient } from '@/lib/api-client';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  ResetPasswordInput,
} from '@aurevia/validation';
import type { AuthUser } from '@aurevia/shared-types';

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface RefreshResponse {
  accessToken: string;
}

export interface ChangePasswordResponse {
  message: string;
  requiresReauth?: boolean;
}

export const authApi = {
  login: async (credentials: LoginInput) => {
    const { data } = await adminApiClient.post<{ data: AuthResponse }>('/auth/admin/login', credentials);
    return data.data;
  },

  refresh: async () => {
    const { data } = await adminApiClient.post<{ data: RefreshResponse }>('/auth/admin/refresh');
    return data.data;
  },

  logout: async () => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>('/auth/admin/logout');
    return data.data;
  },

  getCurrentUser: async (options?: { skipAuthRefresh?: boolean }) => {
    const { data } = await adminApiClient.get<{ data: AuthUser }>(
      '/auth/admin/me',
      options?.skipAuthRefresh ? { _skipAuthRefresh: true } : undefined,
    );
    return data.data;
  },

  forgotPassword: async (payload: ForgotPasswordInput) => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>(
      '/auth/forgot-password',
      payload,
    );
    return data.data;
  },

  resetPassword: async (payload: ResetPasswordInput) => {
    const { data } = await adminApiClient.post<{ data: { message: string } }>(
      '/auth/reset-password',
      payload,
    );
    return data.data;
  },

  changePassword: async (payload: ChangePasswordInput) => {
    const { data } = await adminApiClient.post<{ data: ChangePasswordResponse }>(
      '/auth/admin/change-password',
      payload,
    );
    return data.data;
  },
};
