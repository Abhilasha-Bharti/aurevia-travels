import type { IDestination } from './destination.js';

export interface DashboardOverview {
  destinations: {
    total: number;
    published: number;
    draft: number;
    archived: number;
  };
  recentActivity: {
    destinations: Array<
      Pick<IDestination, 'id' | 'name' | 'slug' | 'status' | 'updatedAt' | 'createdAt'>
    >;
  };
}
