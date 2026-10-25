import { Destination } from '../destinations/destination.model.js';
import type { DashboardOverview } from '@aurevia/shared-types';

export class DashboardService {
  async getOverview(): Promise<DashboardOverview> {
    const counts = await Destination.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    let total = 0;
    let published = 0;
    let draft = 0;
    let archived = 0;

    for (const group of counts) {
      total += group.count;
      switch (group._id) {
        case 'published':
          published = group.count;
          break;
        case 'draft':
          draft = group.count;
          break;
        case 'archived':
          archived = group.count;
          break;
      }
    }

    const recentActivity = await Destination.find()
      .select('name slug status updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean();

    return {
      destinations: {
        total,
        published,
        draft,
        archived,
      },
      recentActivity: {
        destinations: recentActivity.map((doc: any) => ({
          id: doc._id.toString(),
          name: doc.name,
          slug: doc.slug,
          status: doc.status,
          updatedAt: doc.updatedAt.toISOString(),
          createdAt: doc.createdAt.toISOString(),
        })),
      },
    };
  }
}
