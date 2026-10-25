import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { UserRole } from '@aurevia/shared-types';

// Mock dependencies BEFORE importing routes
vi.mock('../dashboard.controller.js', () => {
  return {
    DashboardController: vi.fn().mockImplementation(() => ({
      getOverview: (_req: any, res: any) => res.status(200).json({ success: true, data: { fakeOverview: true } }),
    })),
  };
});

vi.mock('../../../core/middleware/authenticate.js', () => ({
  authenticate: vi.fn((req, res, next) => {
    if (req.headers.authorization === 'Bearer valid') {
      req.user = { id: 'u1', role: UserRole.ADMIN };
      return next();
    }
    if (req.headers.authorization === 'Bearer norole') {
      req.user = { id: 'u1' };
      return next();
    }
    if (req.headers.authorization === 'Bearer custom') {
      req.user = { id: 'u1', role: UserRole.CUSTOMER };
      return next();
    }
    return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
  }),
}));

import dashboardRoutes from '../dashboard.routes.js';

const app = express();
app.use(express.json());
app.use('/dashboard', dashboardRoutes);
// Error handler to catch authorization errors
app.use((err: any, _req: any, res: any, _next: any) => {
  res.status(403).json({ success: false, error: { message: err.message } });
});

describe('Dashboard Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /dashboard/overview', () => {
    it('should allow access to ADMIN role', async () => {
      const res = await request(app)
        .get('/dashboard/overview')
        .set('Authorization', 'Bearer valid');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject unauthenticated requests', async () => {
      const res = await request(app)
        .get('/dashboard/overview');
      
      expect(res.status).toBe(401);
    });

    it('should reject authenticated requests lacking REPORTS_READ permission', async () => {
      const res = await request(app)
        .get('/dashboard/overview')
        .set('Authorization', 'Bearer custom');
      
      expect(res.status).toBe(403);
    });
  });
});
