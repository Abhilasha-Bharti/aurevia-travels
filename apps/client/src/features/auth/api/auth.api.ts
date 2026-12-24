import { apiClient } from '@/lib/api-client';
import { AuthRejectionError } from '@/features/auth/utils/auth-errors';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from '@aurevia/validation';
import type { AuthUser } from '@aurevia/shared-types';
import type { AxiosRequestConfig } from 'axios';

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface RefreshResponse {
  accessToken: string;
}

export interface MessageResponse {
  message: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

function assertValidAuthResponse(payload: AuthResponse | undefined): AuthResponse {
  if (!payload || !payload.user || typeof payload.accessToken !== 'string' || !payload.accessToken) {
    throw new AuthRejectionError('Invalid authentication response payload');
  }
  return payload;
}

function assertValidRefreshResponse(payload: RefreshResponse | undefined): RefreshResponse {
  if (!payload || typeof payload.accessToken !== 'string' || !payload.accessToken) {
    throw new AuthRejectionError('Invalid token refresh response payload');
  }
  return payload;
}

function assertValidUserResponse(payload: AuthUser | undefined): AuthUser {
  if (!payload || !payload.id || !payload.email || !payload.role) {
    throw new AuthRejectionError('Invalid user profile response payload');
  }
  return payload;
}

/**
 * Customer Auth API methods.
 * Unwraps the server `{ success: true, data: ... }` envelope and validates payloads.
 */
export const authApi = {
  register: async (payload: RegisterInput): Promise<AuthResponse> => {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>('/auth/client/register', payload);
    return assertValidAuthResponse(data?.data);
  },

  login: async (payload: LoginInput): Promise<AuthResponse> => {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>('/auth/client/login', payload);
    return assertValidAuthResponse(data?.data);
  },

  refresh: async (): Promise<RefreshResponse> => {
    const { data } = await apiClient.post<ApiEnvelope<RefreshResponse>>('/auth/client/refresh');
    return assertValidRefreshResponse(data?.data);
  },

  logout: async (): Promise<MessageResponse> => {
    const { data } = await apiClient.post<ApiEnvelope<MessageResponse>>('/auth/client/logout');
    return data?.data ?? { message: 'Logged out successfully' };
  },

  me: async (
    accessTokenOverride?: string,
    options?: { skipAuthRefresh?: boolean },
  ): Promise<AuthUser> => {
    const config: AxiosRequestConfig = {};
    if (accessTokenOverride) {
      config.headers = { Authorization: `Bearer ${accessTokenOverride}` };
    }
    if (options?.skipAuthRefresh) {
      config._skipAuthRefresh = true;
    }
    const { data } = await apiClient.get<ApiEnvelope<AuthUser>>(
      '/auth/me',
      Object.keys(config).length > 0 ? config : undefined,
    );
    return assertValidUserResponse(data?.data);
  },

  forgotPassword: async (payload: Omit<ForgotPasswordInput, 'portal'>): Promise<MessageResponse> => {
    const validated = forgotPasswordSchema.parse({
      email: payload.email,
      portal: 'client',
    });
    const { data } = await apiClient.post<ApiEnvelope<MessageResponse>>(
      '/auth/forgot-password',
      validated,
    );
    return data?.data ?? { message: 'If an account exists for this email, password reset instructions have been sent.' };
  },

  resetPassword: async (payload: ResetPasswordInput): Promise<MessageResponse> => {
    const validated = resetPasswordSchema.parse(payload);
    const { data } = await apiClient.post<ApiEnvelope<MessageResponse>>(
      '/auth/reset-password',
      validated,
    );
    return data?.data ?? { message: 'Password has been reset successfully' };
  },
};
