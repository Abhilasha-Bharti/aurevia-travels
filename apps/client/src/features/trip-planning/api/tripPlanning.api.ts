import { apiClient } from '@/lib/api-client';
import type { CreateInquiryInput } from '@aurevia/validation';

export interface SingleResponse<T> {
  success: boolean;
  data: T;
}

export interface InquirySubmissionResponse {
  id: string;
  destinationName?: string;
  message: string;
  createdAt: string;
}

/**
 * Submit completed customer trip planning inquiry for persistence.
 * Reuses the existing backend inquiry lead API.
 */
export async function submitTripPlanningInquiry(
  data: CreateInquiryInput,
): Promise<InquirySubmissionResponse> {
  const response = await apiClient.post<SingleResponse<InquirySubmissionResponse>>(
    '/inquiries',
    data,
  );
  return response.data.data;
}
