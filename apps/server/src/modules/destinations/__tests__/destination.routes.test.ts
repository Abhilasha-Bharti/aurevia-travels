/**
 * Destination Routes — Integration Tests
 *
 * Tests the HTTP layer using supertest.
 * DB calls are mocked via vi.mock — no real MongoDB connection needed.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// ── Set env before importing app ────────────────────────────
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173';

// ── Mock the destination service ────────────────────────────
vi.mock('../destination.service.js', () => ({
  listDestinations: vi.fn(),
  listDestinationsAdmin: vi.fn(),
  getDestinationBySlug: vi.fn(),
  getDestinationById: vi.fn(),
  createDestination: vi.fn(),
  updateDestination: vi.fn(),
  archiveDestination: vi.fn(),
  listCountries: vi.fn(),
  createCountry: vi.fn(),
  listRegions: vi.fn(),
  createRegion: vi.fn(),
}));

// ── Mock JWT utils (used by authenticate middleware) ────────
vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
  generateAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

import app from '../../../app.js';
import * as destinationService from '../destination.service.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { NotFoundError } from '../../../core/errors/index.js';

// ── Test helpers ─────────────────────────────────────────────

const mockDestination = {
  id: 'dest-id-1',
  name: 'Kashmir Valley',
  slug: 'kashmir-valley',
  region: 'region-id-1',
  status: 'published',
  isFeatured: false,
  sortOrder: 0,
};

const mockPaginatedResult = {
  data: [mockDestination],
  pagination: {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
};

/** Simulates a valid admin JWT token in the Authorization header */
function adminAuthHeader() {
  return { Authorization: 'Bearer mock-admin-token' };
}

/** Simulates a valid customer JWT token */
function customerAuthHeader() {
  return { Authorization: 'Bearer mock-customer-token' };
}

// ── Test suite ────────────────────────────────────────────────

describe('Destination Routes — Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── Public: GET /destinations ─────────────────────────────

  describe('GET /api/v1/destinations', () => {
    it('should return 200 with paginated published destinations', async () => {
      vi.mocked(destinationService.listDestinations).mockResolvedValueOnce(
        mockPaginatedResult as never,
      );

      const response = await request(app)
        .get('/api/v1/destinations')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination).toBeDefined();
    });

    it('should pass query params to service', async () => {
      vi.mocked(destinationService.listDestinations).mockResolvedValueOnce(
        mockPaginatedResult as never,
      );

      await request(app)
        .get('/api/v1/destinations?page=2&limit=10&search=gulmarg')
        .expect(200);

      expect(destinationService.listDestinations).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, limit: 10, search: 'gulmarg' }),
      );
    });
  });

  // ── Public: GET /destinations/countries ──────────────────

  describe('GET /api/v1/destinations/countries', () => {
    it('should return 200 with country list', async () => {
      vi.mocked(destinationService.listCountries).mockResolvedValueOnce([
        { name: 'India', code: 'IN', slug: 'india' } as never,
      ]);

      const response = await request(app)
        .get('/api/v1/destinations/countries')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });
  });

  // ── Public: GET /destinations/regions ────────────────────

  describe('GET /api/v1/destinations/regions', () => {
    it('should return 200 with region list', async () => {
      vi.mocked(destinationService.listRegions).mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/api/v1/destinations/regions')
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  // ── Public: GET /destinations/:slug ──────────────────────

  describe('GET /api/v1/destinations/:slug', () => {
    it('should return 200 with destination detail', async () => {
      vi.mocked(destinationService.getDestinationBySlug).mockResolvedValueOnce(
        mockDestination as never,
      );

      const response = await request(app)
        .get('/api/v1/destinations/kashmir-valley')
        .expect(200);

      expect(response.body.data.slug).toBe('kashmir-valley');
    });

    it('should return 404 for unknown slug', async () => {
      vi.mocked(destinationService.getDestinationBySlug).mockRejectedValueOnce(
        new NotFoundError('Destination'),
      );

      const response = await request(app)
        .get('/api/v1/destinations/does-not-exist')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ── Auth guard: POST /destinations ────────────────────────

  describe('POST /api/v1/destinations — authorization', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .post('/api/v1/destinations')
        .set('Connection', 'close')
        .send({ name: 'Gulmarg', regionId: 'region-id' })
        .expect(401);

      expect(response.body.error.code).toBe('AUTHENTICATION_ERROR');
    });

    it('should return 403 when customer token is used (insufficient permission)', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
      });

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(customerAuthHeader())
        .send({ name: 'Gulmarg', regionId: 'region-id' })
        .expect(403);

      expect(response.body.error.code).toBe('AUTHORIZATION_ERROR');
    });

    it('should return 201 when admin token is used', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
      });
      vi.mocked(destinationService.createDestination).mockResolvedValueOnce(
        mockDestination as never,
      );

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(adminAuthHeader())
        .send({
          name: 'Kashmir Valley',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        })
        .expect(201);

      expect(response.body.data.slug).toBe('kashmir-valley');
    });
  });

  // ── Auth guard: PATCH /destinations/:id ──────────────────

  describe('PATCH /api/v1/destinations/:id — authorization', () => {
    it('should return 401 when no token is provided', async () => {
      await request(app)
        .patch('/api/v1/destinations/some-id')
        .send({ name: 'Updated' })
        .expect(401);
    });

    it('should return 403 when customer token is used', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
      });

      await request(app)
        .patch('/api/v1/destinations/some-id')
        .set(customerAuthHeader())
        .send({ name: 'Updated' })
        .expect(403);
    });
  });

  // ── Auth guard: DELETE /destinations/:id ──────────────────

  describe('DELETE /api/v1/destinations/:id — authorization', () => {
    it('should return 401 when no token is provided', async () => {
      await request(app).delete('/api/v1/destinations/some-id').expect(401);
    });

    it('should return 403 when customer token is used', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
      });

      await request(app)
        .delete('/api/v1/destinations/some-id')
        .set(customerAuthHeader())
        .expect(403);
    });

    it('should return 204 (no content) when admin archives destination', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
      });
      vi.mocked(destinationService.archiveDestination).mockResolvedValueOnce(undefined);

      await request(app)
        .delete('/api/v1/destinations/64a1b2c3d4e5f6a7b8c9d0e1')
        .set(adminAuthHeader())
        .expect(204);
    });
  });

  // ── Admin GET /destinations/admin ─────────────────────────

  describe('GET /api/v1/destinations/admin — authorization', () => {
    it('should return 401 when not authenticated', async () => {
      await request(app).get('/api/v1/destinations/admin').expect(401);
    });

    it('should return 403 when customer token is used', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
      });

      await request(app)
        .get('/api/v1/destinations/admin')
        .set(customerAuthHeader())
        .expect(403);
    });

    it('should return 403 when customer token requests destination media', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
      });

      await request(app)
        .get('/api/v1/destinations/64a1b2c3d4e5f6a7b8c9d0e1/media')
        .set(customerAuthHeader())
        .expect(403);
    });

    it('should return 200 with all destinations for admin', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
      });
      vi.mocked(destinationService.listDestinationsAdmin).mockResolvedValueOnce(
        mockPaginatedResult as never,
      );

      const response = await request(app)
        .get('/api/v1/destinations/admin')
        .set(adminAuthHeader())
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });
});
