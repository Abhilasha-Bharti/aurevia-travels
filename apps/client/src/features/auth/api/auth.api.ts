import { apiClient } from '@/lib/api-client';
import type { LoginInput, RegisterInput } from '@aurevia/validation';

/**
 * Auth API methods.
 * All auth calls go through the centralized apiClient.
 */
export const authApi = {
  register: (data: RegisterInput) => apiClient.post('/auth/register', data),

  login: (data: LoginInput) => apiClient.post('/auth/login', data),

  refresh: () => apiClient.post('/auth/refresh'),

  logout: () => apiClient.post('/auth/logout'),

  me: () => apiClient.get('/auth/me'),
};
