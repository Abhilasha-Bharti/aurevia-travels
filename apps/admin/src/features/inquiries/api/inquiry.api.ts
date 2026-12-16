import { adminApiClient } from '@/lib/api-client';
import type { InquiryQueryInput, UpdateInquiryStatusInput } from '@aurevia/validation';
import type { IInquiry, PaginatedResponse, ApiResponse } from '@aurevia/shared-types';

export const inquiryApi = {
  getInquiries: async (params?: Partial<InquiryQueryInput>) => {
    const { data } = await adminApiClient.get<PaginatedResponse<IInquiry>>('/inquiries', {
      params,
    });
    return data;
  },

  getInquiry: async (id: string) => {
    const { data } = await adminApiClient.get<ApiResponse<IInquiry>>(`/inquiries/${id}`);
    return data.data;
  },

  updateInquiryStatus: async (id: string, input: UpdateInquiryStatusInput) => {
    const { data } = await adminApiClient.patch<ApiResponse<IInquiry>>(
      `/inquiries/${id}/status`,
      input,
    );
    return data.data;
  },
};
