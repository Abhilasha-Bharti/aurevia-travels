import { apiClient } from '@/lib/api-client';
import type { IDestination, ICountry, IRegion } from '@aurevia/shared-types';
import type { DestinationQueryInput } from '@aurevia/validation';

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface SingleResponse<T> {
  success: boolean;
  data: T;
}

/**
 * Public destination listing (published only).
 */
export async function listDestinations(
  params: Partial<DestinationQueryInput> = {},
): Promise<PaginatedResponse<IDestination>> {
  const response = await apiClient.get<PaginatedResponse<IDestination>>(
    '/destinations',
    { params },
  );
  return response.data;
}

/**
 * Get a single published destination by slug.
 */
export async function getDestinationBySlug(slug: string): Promise<IDestination> {
  const response = await apiClient.get<SingleResponse<IDestination>>(
    `/destinations/${slug}`,
  );
  return response.data.data;
}

/**
 * Public country list.
 */
export async function listCountries(): Promise<ICountry[]> {
  const response = await apiClient.get<SingleResponse<ICountry[]>>('/destinations/countries');
  return response.data.data;
}

/**
 * Public region list.
 */
export async function listRegions(countryId?: string): Promise<IRegion[]> {
  const response = await apiClient.get<SingleResponse<IRegion[]>>(
    '/destinations/regions',
    { params: countryId ? { countryId } : {} },
  );
  return response.data.data;
}

import type { CreateInquiryInput } from '@aurevia/validation';

/**
 * Submit customer trip inquiry for a destination.
 */
export async function submitTripInquiry(
  data: CreateInquiryInput,
): Promise<{ id: string; message: string }> {
  const response = await apiClient.post<SingleResponse<{ id: string; message: string }>>(
    '/inquiries',
    data,
  );
  return response.data.data;
}

