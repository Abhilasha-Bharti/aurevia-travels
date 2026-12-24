/**
 * Inquiry Routes — Integration Tests
 *
 * Tests the HTTP layer for public lead submission and protected lead triage.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { UserRole } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';

// ── Mock inquiry service ────────────────────────────────────
vi.mock('../inquiry.service.js', () => ({
  createInquiry: vi.fn(),
  listInquiries: vi.fn(),
  getInquiryById: vi.fn(),
  updateInquiryStatus: vi.fn(),
}));

// ── Mock JWT utils ──────────────────────────────────────────
vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
  generateAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

let mockDbRole: string = UserRole.SALES_EXECUTIVE;

// ── Mock User lookup used by authenticate revocation checks ──
vi.mock('../../users/user.model.js', () => ({
  User: {
    findById: vi.fn(() => ({
      select: vi.fn(() => ({
        lean: vi.fn().mockImplementation(async () => ({
          status: 'active',
          role: mockDbRole,
          tokenVersion: 0,
        })),
      })),
    })),
  },
}));

import app from '../../../app.js';
import * as inquiryService from '../inquiry.service.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { NotFoundError, AppError, ConflictError } from '../../../core/errors/index.js';

const mockInquiry = {
  id: 'inq-123',
  destinationName: 'Kashmir',
  name: 'Eleanor Vance',
  email: 'eleanor@example.com',
  travelersCount: 2,
  status: 'new',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockPaginatedInquiries = {
  data: [mockInquiry],
  pagination: {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
};

function salesAuthHeader() {
  mockDbRole = UserRole.SALES_EXECUTIVE;
  (verifyAccessToken as any).mockReturnValue({
    userId: 'sales-user-1',
    role: UserRole.SALES_EXECUTIVE,
    portal: 'admin',
    email: 'sales@aurevia.com',
  });
  return 'Bearer valid.sales.token';
}

function adminAuthHeader() {
  mockDbRole = UserRole.ADMIN;
  (verifyAccessToken as any).mockReturnValue({
    userId: 'admin-user-1',
    role: UserRole.ADMIN,
    portal: 'admin',
    email: 'admin@aurevia.com',
  });
  return 'Bearer valid.admin.token';
}

function managerAuthHeader() {
  mockDbRole = UserRole.MANAGER;
  (verifyAccessToken as any).mockReturnValue({
    userId: 'manager-user-1',
    role: UserRole.MANAGER,
    portal: 'admin',
    email: 'manager@aurevia.com',
  });
  return 'Bearer valid.manager.token';
}

function unauthorizedViewerAuthHeader() {
  mockDbRole = UserRole.VIEWER;
  (verifyAccessToken as any).mockReturnValue({
    userId: 'viewer-user-1',
    role: UserRole.VIEWER,
    portal: 'admin',
    email: 'viewer@aurevia.com',
  });
  return 'Bearer valid.viewer.token';
}

function customerAuthHeader() {
  mockDbRole = UserRole.CUSTOMER;
  (verifyAccessToken as any).mockReturnValue({
    userId: 'customer-user-1',
    role: UserRole.CUSTOMER,
    portal: 'client',
    email: 'customer@example.com',
  });
  return 'Bearer valid.customer.token';
}

describe('Inquiry Routes — Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/v1/inquiries (Public Lead Creation)', () => {
    it('creates an inquiry lead with valid payload', async () => {
      (inquiryService.createInquiry as any).mockResolvedValue({
        id: 'inq-123',
        destinationName: 'Kashmir',
        message: 'Your journey inquiry has been received.',
        createdAt: new Date(),
      });

      const res = await request(app)
        .post('/api/v1/inquiries')
        .send({
          name: 'Eleanor Vance',
          email: 'eleanor@example.com',
          travelersCount: 2,
          notes: 'Prefer boutique heritage stays',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('inq-123');
    });

    it('returns 400 if required contact info is missing or invalid', async () => {
      const res = await request(app)
        .post('/api/v1/inquiries')
        .send({
          name: '',
          email: 'not-an-email',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/inquiries (Protected Lead Triage)', () => {
    it('returns 401 when no authorization header is provided', async () => {
      const res = await request(app).get('/api/v1/inquiries');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 when user lacks LEADS_READ permission', async () => {
      const res = await request(app)
        .get('/api/v1/inquiries')
        .set('Authorization', unauthorizedViewerAuthHeader());

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
    });

    it('returns 200 with paginated inquiries when user is authorized', async () => {
      (inquiryService.listInquiries as any).mockResolvedValue(mockPaginatedInquiries);

      const res = await request(app)
        .get('/api/v1/inquiries?page=1&limit=20&status=new')
        .set('Authorization', salesAuthHeader());

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].id).toBe('inq-123');
      expect(res.body.pagination.total).toBe(1);
    });

    it('returns 400 when invalid query parameters are supplied', async () => {
      const res = await request(app)
        .get('/api/v1/inquiries?page=-5')
        .set('Authorization', salesAuthHeader());

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/inquiries/:id (Protected Lead Detail)', () => {
    it('returns 401 when no token is present', async () => {
      const res = await request(app).get('/api/v1/inquiries/inq-123');
      expect(res.status).toBe(401);
    });

    it('returns 200 with inquiry details for authorized user', async () => {
      (inquiryService.getInquiryById as any).mockResolvedValue(mockInquiry);

      const res = await request(app)
        .get('/api/v1/inquiries/inq-123')
        .set('Authorization', salesAuthHeader());

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('inq-123');
      expect(res.body.data.name).toBe('Eleanor Vance');
    });

    it('returns 404 when inquiry is not found', async () => {
      (inquiryService.getInquiryById as any).mockRejectedValue(new NotFoundError('Inquiry'));

      const res = await request(app)
        .get('/api/v1/inquiries/nonexistent-id')
        .set('Authorization', salesAuthHeader());

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/inquiries/:id/status (Protected Lifecycle Mutation & Concurrency)', () => {
    it('updates status and returns 200 for authorized sales executive', async () => {
      const mockResult = {
        ...mockInquiry,
        status: 'contacted',
        statusHistory: [
          {
            fromStatus: 'new',
            toStatus: 'contacted',
            changedBy: { id: 'sales-user-1', email: 'sales@aurevia.com', role: 'sales_executive' },
            changedAt: new Date().toISOString(),
            note: 'Outreach completed',
          },
        ],
      };

      (inquiryService.updateInquiryStatus as any).mockResolvedValue(mockResult);

      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
          note: 'Outreach completed',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('contacted');
      expect(res.body.data.statusHistory).toHaveLength(1);
      expect(inquiryService.updateInquiryStatus).toHaveBeenCalledWith(
        'inq-123',
        {
          status: 'contacted',
          expectedStatus: 'new',
          note: 'Outreach completed',
        },
        expect.objectContaining({
          id: 'sales-user-1',
          role: UserRole.SALES_EXECUTIVE,
        }),
      );
    });

    it('updates status and returns 200 for admin user', async () => {
      (inquiryService.updateInquiryStatus as any).mockResolvedValue({
        ...mockInquiry,
        status: 'contacted',
      });

      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', adminAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('returns 401 when no token is present', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 when user is manager (MANAGER lacks LEADS_UPDATE in initial release)', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', managerAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
    });

    it('returns 403 when user lacks LEADS_UPDATE permission (viewer)', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', unauthorizedViewerAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
    });

    it('returns 400 when expectedStatus is missing (concurrency validation)', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'contacted',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when note exceeds 500 characters', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
          note: 'a'.repeat(501),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when service rejects transition as invalid', async () => {
      (inquiryService.updateInquiryStatus as any).mockRejectedValue(
        new AppError('Cannot transition inquiry from new to converted', 400, 'INVALID_STATUS_TRANSITION'),
      );

      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'converted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });

    it('returns 404 when inquiry is not found', async () => {
      (inquiryService.updateInquiryStatus as any).mockRejectedValue(new NotFoundError('Inquiry'));

      const res = await request(app)
        .patch('/api/v1/inquiries/nonexistent-id/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('returns 409 CONFLICT when concurrent update causes status mismatch', async () => {
      (inquiryService.updateInquiryStatus as any).mockRejectedValue(
        new ConflictError('Inquiry status was modified concurrently by another user'),
      );

      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', salesAuthHeader())
        .send({
          status: 'contacted',
          expectedStatus: 'new',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects CUSTOMER role from protected inquiry read and status routes with 403', async () => {
      const customerHeader = customerAuthHeader();

      const listRes = await request(app)
        .get('/api/v1/inquiries')
        .set('Authorization', customerHeader);
      const getRes = await request(app)
        .get('/api/v1/inquiries/inq-123')
        .set('Authorization', customerHeader);
      const patchRes = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', customerHeader)
        .send({ status: 'contacted', expectedStatus: 'new' });

      expect(listRes.status).toBe(403);
      expect(getRes.status).toBe(403);
      expect(patchRes.status).toBe(403);
    });

    it('rejects MANAGER role (read-only leads permission) on PATCH /:id/status with 403', async () => {
      const res = await request(app)
        .patch('/api/v1/inquiries/inq-123/status')
        .set('Authorization', managerAuthHeader())
        .send({ status: 'contacted', expectedStatus: 'new' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(inquiryService.updateInquiryStatus).not.toHaveBeenCalled();
    });
  });
});
