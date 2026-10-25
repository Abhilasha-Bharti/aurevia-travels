import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../destinations/destination.model.js', () => ({
  Destination: {
    aggregate: vi.fn(),
    find: vi.fn(),
  },
}));

import { Destination } from '../../destinations/destination.model.js';
import { DashboardService } from '../dashboard.service.js';

describe('Dashboard Service', () => {
  let service: DashboardService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DashboardService();
  });

  describe('getOverview', () => {
    it('should aggregate destination status counts correctly', async () => {
      vi.mocked(Destination.aggregate).mockResolvedValueOnce([
        { _id: 'published', count: 10 },
        { _id: 'draft', count: 5 },
        { _id: 'archived', count: 2 },
      ]);

      const findMock = {
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);

      const overview = await service.getOverview();

      expect(overview.destinations).toEqual({
        total: 17,
        published: 10,
        draft: 5,
        archived: 2,
      });

      expect(Destination.aggregate).toHaveBeenCalledWith([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]);
    });

    it('should handle empty database behavior', async () => {
      vi.mocked(Destination.aggregate).mockResolvedValueOnce([]);

      const findMock = {
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);

      const overview = await service.getOverview();

      expect(overview.destinations).toEqual({
        total: 0,
        published: 0,
        draft: 0,
        archived: 0,
      });
    });

    it('should format recent activity correctly', async () => {
      vi.mocked(Destination.aggregate).mockResolvedValueOnce([]);

      const recentDate = new Date();
      
      const findMock = {
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValueOnce([
          {
            _id: 'dest-id-1',
            name: 'Kashmir Valley',
            slug: 'kashmir-valley',
            status: 'published',
            updatedAt: recentDate,
            createdAt: recentDate,
          }
        ]),
      };
      vi.mocked(Destination.find).mockReturnValue(findMock as never);

      const overview = await service.getOverview();

      expect(overview.recentActivity.destinations).toHaveLength(1);
      expect(overview.recentActivity.destinations[0]).toEqual({
        id: 'dest-id-1',
        name: 'Kashmir Valley',
        slug: 'kashmir-valley',
        status: 'published',
        updatedAt: recentDate.toISOString(),
        createdAt: recentDate.toISOString(),
      });
    });
  });
});
