import { adminApiClient } from '@/lib/api-client';
import type { CreateEmployeeInput, UpdateEmployeeInput, UpdateEmployeeStatusInput, EmployeeQueryInput } from '@aurevia/validation';
import type { IEmployee, PaginatedResponse, ApiResponse } from '@aurevia/shared-types';

export const employeeApi = {
  getEmployees: async (params: EmployeeQueryInput) => {
    const { data } = await adminApiClient.get<PaginatedResponse<IEmployee>>('/users', { params });
    return data;
  },

  getEmployee: async (id: string) => {
    const { data } = await adminApiClient.get<ApiResponse<IEmployee>>(`/users/${id}`);
    return data.data;
  },

  createEmployee: async (payload: CreateEmployeeInput) => {
    const { data } = await adminApiClient.post<ApiResponse<IEmployee>>('/users', payload);
    return data.data;
  },

  updateEmployee: async (id: string, payload: UpdateEmployeeInput) => {
    const { data } = await adminApiClient.patch<ApiResponse<IEmployee>>(`/users/${id}`, payload);
    return data.data;
  },

  updateEmployeeStatus: async (id: string, payload: UpdateEmployeeStatusInput) => {
    const { data } = await adminApiClient.patch<ApiResponse<IEmployee>>(`/users/${id}/status`, payload);
    return data.data;
  },
};
