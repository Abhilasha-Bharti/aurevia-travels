import { adminApiClient } from '@/lib/api-client';
import type { DashboardOverview } from '@aurevia/shared-types';

export const dashboardApi = {
  getOverview: async (): Promise<DashboardOverview> => {
    const { data } = await adminApiClient.get<{ data: DashboardOverview }>('/dashboard/overview');
    return data.data;
  },
};
