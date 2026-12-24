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
  getSignedUploadParams: vi.fn(),
  finalizeDestinationMedia: vi.fn(),
  listDestinationMedia: vi.fn(),
  uploadDestinationMedia: vi.fn(),
  uploadMultipleDestinationMedia: vi.fn(),
  addDestinationMedia: vi.fn(),
  updateDestinationMedia: vi.fn(),
  deleteDestinationMedia: vi.fn(),
  reorderDestinationMedia: vi.fn(),
}));

// ── Mock JWT utils (used by authenticate middleware) ────────
vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
  generateAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

let mockDbRole = 'admin';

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
import * as destinationService from '../destination.service.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../core/errors/index.js';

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
  mockDbRole = 'admin';
  return { Authorization: 'Bearer mock-admin-token' };
}

/** Simulates a valid customer JWT token */
function customerAuthHeader() {
  mockDbRole = 'customer';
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
        portal: 'client',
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
        portal: 'admin',
      });
      vi.mocked(destinationService.createDestination).mockResolvedValueOnce(
        mockDestination as never,
      );

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(adminAuthHeader())
        .send({
          name: 'Kashmir Valley',
          countryId: '64a1b2c3d4e5f6a7b8c9d0e2',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        })
        .expect(201);

      expect(response.body.data.slug).toBe('kashmir-valley');
    });

    it('should return 400 VALIDATION_ERROR when countryId is missing', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(adminAuthHeader())
        .send({
          name: 'Kashmir Valley',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(destinationService.createDestination).not.toHaveBeenCalled();
    });

    it('should return 201 when subdivision-free countryId is supplied without regionId', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.createDestination).mockResolvedValueOnce({
        ...mockDestination,
        name: 'Marina Bay',
        slug: 'marina-bay',
      } as never);

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(adminAuthHeader())
        .send({
          name: 'Marina Bay',
          countryId: '64a1b2c3d4e5f6a7b8c9d0e5',
        })
        .expect(201);

      expect(response.body.data.slug).toBe('marina-bay');
    });

    it('should return 400 VALIDATION_ERROR when service rejects mismatched regionId and countryId', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.createDestination).mockRejectedValueOnce(
        new ValidationError('Validation failed', [
          { field: 'regionId', message: 'Selected region does not belong to the chosen country' },
        ]),
      );

      const response = await request(app)
        .post('/api/v1/destinations')
        .set(adminAuthHeader())
        .send({
          name: 'Kashmir Valley',
          countryId: '64a1b2c3d4e5f6a7b8c9d0e2',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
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
        portal: 'client',
      });

      await request(app)
        .patch('/api/v1/destinations/some-id')
        .set(customerAuthHeader())
        .send({ name: 'Updated' })
        .expect(403);
    });

    it('should allow partial updates without resending countryId and reject mismatched country/region on PATCH', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.updateDestination).mockResolvedValueOnce({
        ...mockDestination,
        name: 'Updated Valley',
      } as never);

      const okRes = await request(app)
        .patch('/api/v1/destinations/64a1b2c3d4e5f6a7b8c9d0e1')
        .set(adminAuthHeader())
        .send({ name: 'Updated Valley' })
        .expect(200);
      expect(okRes.body.data.name).toBe('Updated Valley');

      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.updateDestination).mockRejectedValueOnce(
        new ValidationError('Validation failed', [
          { field: 'regionId', message: 'Selected region does not belong to the chosen country' },
        ]),
      );

      const badRes = await request(app)
        .patch('/api/v1/destinations/64a1b2c3d4e5f6a7b8c9d0e1')
        .set(adminAuthHeader())
        .send({
          countryId: '64a1b2c3d4e5f6a7b8c9d0e2',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e9',
        })
        .expect(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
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
        portal: 'client',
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
        portal: 'admin',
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
        portal: 'client',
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
        portal: 'client',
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
        portal: 'admin',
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

  // ── Media Upload Security, Sign-Upload & Finalize Routes ──

  describe('Destination Media Upload Security, Sign-Upload & Finalization', () => {
    const destId = '64a1b2c3d4e5f6a7b8c9d0e1';

    it('enforces 401/403 authorization on sign-upload and finalize endpoints', async () => {
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/sign-upload`)
        .send({ resourceType: 'image' })
        .expect(401);

      await request(app)
        .post(`/api/v1/destinations/${destId}/media/finalize`)
        .send({
          url: `https://res.cloudinary.com/demo/image/upload/v1/aurevia/destinations/${destId}/a.jpg`,
          providerId: `image:aurevia/destinations/${destId}/a`,
          type: 'image',
        })
        .expect(401);

      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
        portal: 'client',
      });
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/sign-upload`)
        .set(customerAuthHeader())
        .send({ resourceType: 'image' })
        .expect(403);

      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-1',
        email: 'customer@test.com',
        role: 'customer',
        portal: 'client',
      });
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/finalize`)
        .set(customerAuthHeader())
        .send({
          url: `https://res.cloudinary.com/demo/image/upload/v1/aurevia/destinations/${destId}/a.jpg`,
          providerId: `image:aurevia/destinations/${destId}/a`,
          type: 'image',
        })
        .expect(403);
    });

    it('rejects arbitrary folder, publicId, URL, or invalid resourceType on POST /media/sign-upload', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });

      const badFolderRes = await request(app)
        .post(`/api/v1/destinations/${destId}/media/sign-upload`)
        .set(adminAuthHeader())
        .send({
          resourceType: 'image',
          folder: 'arbitrary/folder',
          publicId: 'custom-id',
        })
        .expect(400);
      expect(badFolderRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(destinationService.getSignedUploadParams).not.toHaveBeenCalled();

      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });

      await request(app)
        .post(`/api/v1/destinations/${destId}/media/sign-upload`)
        .set(adminAuthHeader())
        .send({ resourceType: 'raw' })
        .expect(400);
    });

    it('returns 200 signed parameters on valid admin POST /media/sign-upload', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.getSignedUploadParams).mockResolvedValueOnce({
        directUploadAvailable: true,
        provider: 'cloudinary',
        cloudName: 'aurevia-cloud',
        uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-cloud/image/upload',
        signature: 'sig-123',
        timestamp: 1734870000,
        apiKey: 'key-123',
        folder: `aurevia/destinations/${destId}`,
        publicId: 'direct-abcd1234',
        resourceType: 'image',
        allowedFormats: 'jpg,jpeg,png,webp,avif',
        maxBytes: 10_485_760,
      });

      const res = await request(app)
        .post(`/api/v1/destinations/${destId}/media/sign-upload`)
        .set(adminAuthHeader())
        .send({ resourceType: 'image' })
        .expect(200);

      expect(res.body.data.folder).toBe(`aurevia/destinations/${destId}`);
      expect(res.body.data.signature).toBe('sig-123');
    });

    it('validates finalize payload schema and handles 201 and 409 responses cleanly', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });

      // Rejected by Zod before hitting service: unscoped providerId & insecure URL
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/finalize`)
        .set(adminAuthHeader())
        .send({
          url: 'http://evil.com/img.jpg',
          providerId: 'image:other/img',
          type: 'image',
        })
        .expect(400);
      expect(destinationService.finalizeDestinationMedia).not.toHaveBeenCalled();

      // Happy path 201
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.finalizeDestinationMedia).mockResolvedValueOnce({
        id: 'media-1',
        url: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${destId}/direct-12.mp4`,
        type: 'video',
        thumbnailUrl: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${destId}/direct-12.jpg`,
        alt: 'Drone tour',
        order: 0,
        isPrimary: true,
      });

      const okRes = await request(app)
        .post(`/api/v1/destinations/${destId}/media/finalize`)
        .set(adminAuthHeader())
        .send({
          url: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${destId}/direct-12.mp4`,
          providerId: `video:aurevia/destinations/${destId}/direct-12`,
          type: 'video',
          alt: 'Drone tour',
          isPrimary: true,
        })
        .expect(201);
      expect(okRes.body.data.thumbnailUrl).toContain('.jpg');

      // Duplicate 409 propagation
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      vi.mocked(destinationService.finalizeDestinationMedia).mockRejectedValueOnce(
        new ConflictError('This media asset has already been finalized for this destination'),
      );

      await request(app)
        .post(`/api/v1/destinations/${destId}/media/finalize`)
        .set(adminAuthHeader())
        .send({
          url: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${destId}/direct-12.mp4`,
          providerId: `video:aurevia/destinations/${destId}/direct-12`,
          type: 'video',
        })
        .expect(409);
    });

    it('rejects spoofed signatures, unsupported formats, and unexpected Multer fields with 400 (never 500)', async () => {
      // Malformed/too-small buffer claiming PNG
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/upload`)
        .set(adminAuthHeader())
        .attach('file', Buffer.from('tiny'), { filename: 'bad.png', contentType: 'image/png' })
        .expect(400);

      // Unsupported MOV extension/MIME
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      await request(app)
        .post(`/api/v1/destinations/${destId}/media/upload`)
        .set(adminAuthHeader())
        .attach('file', Buffer.from('0000ftypqt  '), {
          filename: 'clip.mov',
          contentType: 'video/quicktime',
        })
        .expect(400);

      // Unexpected Multer multipart field name -> 400 (LIMIT_UNEXPECTED_FILE)
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      const unexpectedFieldRes = await request(app)
        .post(`/api/v1/destinations/${destId}/media/upload`)
        .set(adminAuthHeader())
        .attach('wrongField', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), {
          filename: 'valid.jpg',
          contentType: 'image/jpeg',
        })
        .expect(400);
      expect(unexpectedFieldRes.body.error.code).toBe('VALIDATION_ERROR');

      // > 10 files batch -> 400 (LIMIT_FILE_COUNT)
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@test.com',
        role: 'admin',
        portal: 'admin',
      });
      let multiReq = request(app)
        .post(`/api/v1/destinations/${destId}/media/upload-multiple`)
        .set(adminAuthHeader());
      for (let i = 0; i < 11; i++) {
        multiReq = multiReq.attach('files', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), {
          filename: `photo-${i}.jpg`,
          contentType: 'image/jpeg',
        });
      }
      const tooManyRes = await multiReq.expect(400);
      expect(tooManyRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
