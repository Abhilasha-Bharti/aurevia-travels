import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { UserRole, Permission, RolePermissions } from '@aurevia/shared-types';

// Mock dependencies BEFORE importing routes
vi.mock('../dashboard.controller.js', () => {
  return {
    DashboardController: vi.fn().mockImplementation(() => ({
      getOverview: (_req: any, res: any) =>
        res.status(200).json({ success: true, data: { fakeOverview: true } }),
    })),
  };
});

vi.mock('../../../core/middleware/authenticate.js', () => ({
  authenticate: vi.fn((req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    }

    if (authHeader === 'Bearer valid') {
      req.user = { id: 'u1', role: UserRole.ADMIN, portal: 'admin' };
      return next();
    }
    if (authHeader === 'Bearer custom') {
      req.user = { id: 'u1', role: UserRole.CUSTOMER, portal: 'client' };
      return next();
    }
    if (authHeader === 'Bearer norole') {
      req.user = { id: 'u1', portal: 'admin' };
      return next();
    }

    if (authHeader.startsWith('Bearer role:')) {
      const role = authHeader.replace('Bearer role:', '');
      req.user = {
        id: `u-${role}`,
        role,
        portal: role === UserRole.CUSTOMER ? 'client' : 'admin',
      };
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

describe('Dashboard Routes — RBAC Alignment & Overview Access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /dashboard/overview Authorization', () => {
    describe('Executive & Management Roles', () => {
      it('should allow access to SUPER_ADMIN role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.SUPER_ADMIN}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to ADMIN role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.ADMIN}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to MANAGER role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.MANAGER}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe('Operational Staff Roles', () => {
      it('should allow access to SALES_EXECUTIVE role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.SALES_EXECUTIVE}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to TRAVEL_CONSULTANT role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.TRAVEL_CONSULTANT}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to OPERATIONS_EXECUTIVE role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.OPERATIONS_EXECUTIVE}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to CONTENT_MANAGER role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.CONTENT_MANAGER}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to SUPPORT_EXECUTIVE role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.SUPPORT_EXECUTIVE}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe('Reporting & Analytical Roles', () => {
      it('should allow access to FINANCE_MANAGER role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.FINANCE_MANAGER}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to ANALYST role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.ANALYST}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to PARTNER_MANAGER role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.PARTNER_MANAGER}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it('should allow access to VIEWER role', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.VIEWER}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe('Unauthorized Roles & Unauthenticated Access', () => {
      it('should reject unauthenticated requests with 401', async () => {
        const res = await request(app).get('/dashboard/overview');

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      });

      it('should reject CUSTOMER role at requireInternalRole before permission check with 403 Forbidden', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', `Bearer role:${UserRole.CUSTOMER}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.message).toContain('Admin portal access');
      });

      it('should reject authenticated user with no role assigned with 403 Forbidden', async () => {
        const res = await request(app)
          .get('/dashboard/overview')
          .set('Authorization', 'Bearer norole');

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.message).toContain('Admin portal access');
      });
    });
  });

  describe('RBAC Authorization Policy Consistency Checks', () => {
    it('confirms operational roles have DASHBOARD_READ but NOT REPORTS_READ or PAYMENTS_READ', () => {
      const operationalRoles = [
        UserRole.SALES_EXECUTIVE,
        UserRole.TRAVEL_CONSULTANT,
        UserRole.OPERATIONS_EXECUTIVE,
        UserRole.CONTENT_MANAGER,
        UserRole.SUPPORT_EXECUTIVE,
      ];

      for (const role of operationalRoles) {
        const perms = RolePermissions[role];
        expect(perms).toContain(Permission.DASHBOARD_READ);
        expect(perms).not.toContain(Permission.REPORTS_READ);
        expect(perms).not.toContain(Permission.REPORTS_EXPORT);
        expect(perms).not.toContain(Permission.PAYMENTS_READ);
      }
    });

    it('confirms executive and analytics roles possess REPORTS_READ permission', () => {
      const reportRoles = [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.MANAGER,
        UserRole.FINANCE_MANAGER,
        UserRole.ANALYST,
      ];

      for (const role of reportRoles) {
        const perms = RolePermissions[role];
        expect(perms).toContain(Permission.REPORTS_READ);
        expect(perms).toContain(Permission.DASHBOARD_READ);
      }
    });

    it('confirms CUSTOMER role possesses neither DASHBOARD_READ nor REPORTS_READ', () => {
      const customerPerms = RolePermissions[UserRole.CUSTOMER];
      expect(customerPerms).not.toContain(Permission.DASHBOARD_READ);
      expect(customerPerms).not.toContain(Permission.REPORTS_READ);
    });
  });
});
