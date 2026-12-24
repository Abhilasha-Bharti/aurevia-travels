import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import express, { type Request } from 'express';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { UserRole, UserStatus } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173,http://localhost:5174';

const { mockUserFindById } = vi.hoisted(() => ({
  mockUserFindById: vi.fn(),
}));

vi.mock('../modules/users/user.model.js', () => ({
  User: {
    findById: mockUserFindById,
  },
}));

vi.mock('../modules/auth/auth.service.js', () => ({
  register: vi.fn((_req, res) => res.status(201).json({ success: true })),
  clientRegister: vi.fn((_req, res) => res.status(201).json({ success: true })),
  login: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'client-tok' } }),
  ),
  clientLogin: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'client-tok' } }),
  ),
  adminLogin: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'admin-tok' } }),
  ),
  refresh: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'legacy-tok' } }),
  ),
  adminRefresh: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'admin-refreshed-tok' } }),
  ),
  clientRefresh: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'client-refreshed-tok' } }),
  ),
  logout: vi.fn((_req, res) => res.status(200).json({ success: true })),
  adminLogout: vi.fn((_req, res) => res.status(200).json({ success: true })),
  clientLogout: vi.fn((_req, res) => res.status(200).json({ success: true })),
  me: vi.fn((_req, res) => res.status(200).json({ success: true })),
  forgotPassword: vi.fn((_req, res) => res.status(200).json({ success: true })),
  resetPassword: vi.fn((_req, res) => res.status(200).json({ success: true })),
  changePassword: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { requiresReauth: true } }),
  ),
}));

vi.mock('../modules/destinations/destination.controller.js', () => ({
  listCountries: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  listRegions: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  listDestinationsAdmin: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  getDestinationById: vi.fn((_req, res) => res.status(200).json({ success: true, data: {} })),
  createDestination: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  createCountry: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  createRegion: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  updateDestination: vi.fn((_req, res) => res.status(200).json({ success: true, data: {} })),
  archiveDestination: vi.fn((_req, res) => res.status(200).json({ success: true })),
  listDestinationMedia: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  uploadDestinationMedia: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  uploadMultipleDestinationMedia: vi.fn((_req, res) =>
    res.status(201).json({ success: true, data: [] }),
  ),
  signDestinationMediaUpload: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: {} }),
  ),
  finalizeDestinationMedia: vi.fn((_req, res) =>
    res.status(201).json({ success: true, data: {} }),
  ),
  addDestinationMedia: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  reorderDestinationMedia: vi.fn((_req, res) => res.status(200).json({ success: true })),
  updateDestinationMedia: vi.fn((_req, res) => res.status(200).json({ success: true })),
  deleteDestinationMedia: vi.fn((_req, res) => res.status(200).json({ success: true })),
  listDestinations: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  getDestinationBySlug: vi.fn((_req, res) => res.status(200).json({ success: true, data: {} })),
}));

vi.mock('../modules/inquiries/inquiry.controller.js', () => ({
  createInquiry: vi.fn((_req, res) => res.status(201).json({ success: true, data: {} })),
  listInquiries: vi.fn((_req, res) => res.status(200).json({ success: true, data: [] })),
  getInquiryById: vi.fn((_req, res) => res.status(200).json({ success: true, data: {} })),
  updateInquiryStatus: vi.fn((_req, res) => res.status(200).json({ success: true, data: {} })),
}));

import { createApp } from '../app.js';
import { generateAccessToken } from '../shared/utils/jwt.js';
import {
  classifyRateLimitScope,
  createIpRateLimitKeyGenerator,
  DEFAULT_IPV6_SUBNET_PREFIX,
  INVALID_IP_BUCKET_KEY,
} from '../core/middleware/rateLimiters.js';

function mockUserQueryResult(user: { status: string; role: string; tokenVersion: number } | null) {
  mockUserFindById.mockReturnValue({
    select: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(user),
    }),
  });
}

describe('Phase 4D Final Security Remediation — Rate Limiter Isolation & IPv4/IPv6 Safety', () => {
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  const testSubDir = path.join(uploadsDir, 'rl-test-assets');
  const testFilePath = path.join(testSubDir, 'sample.txt');

  beforeAll(async () => {
    await fs.promises.mkdir(testSubDir, { recursive: true });
    await fs.promises.writeFile(testFilePath, 'ok', 'utf-8');
  });

  afterAll(async () => {
    try {
      if (fs.existsSync(testFilePath)) await fs.promises.unlink(testFilePath);
      if (fs.existsSync(testSubDir)) await fs.promises.rmdir(testSubDir);
    } catch {
      // Ignore cleanup errors
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockUserQueryResult(null);
  });

  describe('Route Classification Coverage Audit', () => {
    it('classifies all Client, Admin, Public, Health, Uploads, and malformed/fallback routes deterministically', () => {
      // Health
      expect(classifyRateLimitScope({ method: 'GET', path: '/health', originalUrl: '/health' })).toBe('health');
      expect(classifyRateLimitScope({ method: 'HEAD', path: '/health', originalUrl: '/health' })).toBe('health');
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/api/v1/health', originalUrl: '/api/v1/health?probe=1' }),
      ).toBe('health');
      expect(classifyRateLimitScope({ method: 'POST', path: '/health', originalUrl: '/health' })).toBe('public');
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/health/extra', originalUrl: '/health/extra' }),
      ).toBe('public');

      // Uploads
      expect(
        classifyRateLimitScope({
          method: 'GET',
          path: '/uploads/destinations/photo.jpg',
          originalUrl: '/uploads/destinations/photo.jpg?w=800',
        }),
      ).toBe('uploads');
      expect(
        classifyRateLimitScope({
          method: 'HEAD',
          path: '/uploads/destinations/photo.jpg',
          originalUrl: '/uploads/destinations/photo.jpg',
        }),
      ).toBe('uploads');
      expect(
        classifyRateLimitScope({
          method: 'POST',
          path: '/uploads/destinations/photo.jpg',
          originalUrl: '/uploads/destinations/photo.jpg',
        }),
      ).toBe('public');
      expect(
        classifyRateLimitScope({
          method: 'GET',
          path: '/uploads/..%2fpackage.json',
          originalUrl: '/uploads/..%2fpackage.json',
        }),
      ).toBe('public');

      // Client Auth/Session
      for (const p of [
        '/api/v1/auth/client/register',
        '/api/v1/auth/register',
        '/api/v1/auth/client/login',
        '/api/v1/auth/login',
        '/api/v1/auth/client/refresh',
        '/api/v1/auth/client/logout',
      ]) {
        expect(classifyRateLimitScope({ method: 'POST', path: p, originalUrl: p })).toBe('client');
      }
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/api/v1/auth/me', originalUrl: '/api/v1/auth/me?portal=admin' }),
      ).toBe('client');

      // Admin Auth/Session & Protected Modules
      for (const p of [
        '/api/v1/auth/admin/login',
        '/api/v1/auth/admin/refresh',
        '/api/v1/auth/admin/logout',
        '/api/v1/auth/admin/change-password',
      ]) {
        expect(classifyRateLimitScope({ method: 'POST', path: p, originalUrl: p })).toBe('admin');
      }
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/api/v1/auth/admin/me', originalUrl: '/api/v1/auth/admin/me' }),
      ).toBe('admin');
      expect(
        classifyRateLimitScope({
          method: 'GET',
          path: '/api/v1/dashboard/overview',
          originalUrl: '/api/v1/dashboard/overview',
        }),
      ).toBe('admin');
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/api/v1/users', originalUrl: '/api/v1/users' }),
      ).toBe('admin');
      expect(
        classifyRateLimitScope({ method: 'PATCH', path: '/api/v1/users/u-1/status', originalUrl: '/api/v1/users/u-1/status' }),
      ).toBe('admin');
      expect(
        classifyRateLimitScope({ method: 'GET', path: '/api/v1/inquiries', originalUrl: '/api/v1/inquiries' }),
      ).toBe('admin');
      expect(
        classifyRateLimitScope({
          method: 'PATCH',
          path: '/api/v1/inquiries/inq-1/status',
          originalUrl: '/api/v1/inquiries/inq-1/status',
        }),
      ).toBe('admin');

      // Admin Shared Catalog Endpoints vs Public Reads
      for (const [method, p] of [
        ['GET', '/api/v1/destinations/admin'],
        ['GET', '/api/v1/destinations/admin/id-1'],
        ['POST', '/api/v1/destinations'],
        ['POST', '/api/v1/destinations/countries'],
        ['POST', '/api/v1/destinations/regions'],
        ['PATCH', '/api/v1/destinations/id-1'],
        ['DELETE', '/api/v1/destinations/id-1'],
        ['GET', '/api/v1/destinations/id-1/media'],
        ['POST', '/api/v1/destinations/id-1/media/sign-upload'],
        ['GET', '/api/v1/places/admin'],
        ['POST', '/api/v1/places'],
        ['GET', '/api/v1/hotels/admin/h-1/rooms'],
        ['POST', '/api/v1/hotels/h-1/rooms'],
        ['GET', '/api/v1/rooms/admin/r-1'],
        ['PATCH', '/api/v1/rooms/r-1'],
      ] as const) {
        expect(classifyRateLimitScope({ method, path: p, originalUrl: p })).toBe('admin');
      }

      // Public Catalog, Lead Inquiry, Shared Recovery, Legacy Auth & Unclassified Fallbacks
      for (const [method, p] of [
        ['GET', '/api/v1/destinations'],
        ['GET', '/api/v1/destinations/countries'],
        ['GET', '/api/v1/destinations/regions'],
        ['GET', '/api/v1/destinations/goa?portal=admin'],
        ['GET', '/api/v1/places'],
        ['GET', '/api/v1/places/baga-beach'],
        ['GET', '/api/v1/hotels'],
        ['GET', '/api/v1/hotels/taj-fort-aguada'],
        ['GET', '/api/v1/hotels/h-1/rooms'],
        ['GET', '/api/v1/rooms/r-1'],
        ['POST', '/api/v1/inquiries'],
        ['POST', '/api/v1/auth/forgot-password'],
        ['POST', '/api/v1/auth/reset-password'],
        ['POST', '/api/v1/auth/refresh'],
        ['POST', '/api/v1/auth/logout'],
        ['GET', '/api/v1/auth/admin/nonexistent'],
        ['GET', '/api/v1/destinations/unknown/extra/deep'],
        ['GET', '/api/v1/unknown-route'],
      ] as const) {
        expect(classifyRateLimitScope({ method, path: p, originalUrl: p })).toBe('public');
      }
    });
  });

  describe('Key Generator Verification (Default & Official ipKeyGenerator /56)', () => {
    it('uses express-rate-limit v8 official /56 IPv6 subnet aggregation in both default and custom key generators and collapses malformed IPs', async () => {
      expect(DEFAULT_IPV6_SUBNET_PREFIX).toBe(56);
      const customKeyGen = createIpRateLimitKeyGenerator(56);

      // Verify custom generator matches official ipKeyGenerator for IPv4, IPv4-mapped IPv6, and /56 IPv6
      expect(customKeyGen({ ip: '198.51.100.42' } as Request)).toBe('198.51.100.42');
      expect(customKeyGen({ ip: '::ffff:198.51.100.42' } as Request)).toBe('198.51.100.42');
      expect(customKeyGen({ ip: '2001:db8:85a3:0:1::1' } as Request)).toBe(
        ipKeyGenerator('2001:db8:85a3:0:ffff::99', 56),
      );
      expect(customKeyGen({ ip: '2001:db8:85a3:0:1::1' } as Request)).not.toBe(
        customKeyGen({ ip: '2001:db8:85ff::1' } as Request),
      );

      // Invalid/malformed/missing IPs never bypass via varying unvalidated strings
      expect(customKeyGen({ ip: undefined } as Request)).toBe(INVALID_IP_BUCKET_KEY);
      expect(customKeyGen({ ip: 'garbage-1' } as Request)).toBe(INVALID_IP_BUCKET_KEY);
      expect(customKeyGen({ ip: '198.51.100.1:8080' } as Request)).toBe(INVALID_IP_BUCKET_KEY);

      // Verify express-rate-limit v8 default keyGenerator (with ipv6Subnet: 56) exhibits identical /56 subnet behavior
      const defaultApp = express();
      defaultApp.set('trust proxy', 1);
      defaultApp.use(
        rateLimit({
          windowMs: 60_000,
          limit: 1,
          ipv6Subnet: 56,
          standardHeaders: true,
          legacyHeaders: false,
        }),
      );
      defaultApp.get('/ping', (_req, res) => res.status(200).json({ ok: true }));

      await request(defaultApp).get('/ping').set('X-Forwarded-For', '2001:db8:aa11:0:1::1').expect(200);
      await request(defaultApp).get('/ping').set('X-Forwarded-For', '2001:db8:aa11:0:ffff::9').expect(429);
      await request(defaultApp).get('/ping').set('X-Forwarded-For', '2001:db8:aa22::1').expect(200);
    });
  });

  describe('Section A — Portal & Refresh Isolation (Full App Stack)', () => {
    it('1–5. Isolates Client, Admin, and Public global quotas including /refresh and /logout', async () => {
      const app = createApp({
        rateLimit: { clientMax: 2, adminMax: 2, publicMax: 2, uploadsMax: 2, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 10, rateLimitWindowMs: 60_000 },
      });

      // Exhaust Client quota (refresh + logout)
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/client/logout')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(429);

      // Admin refresh & /admin/me remain untouched; exhaust Admin independently
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/logout')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(429);

      // Public API remains untouched; exhaust Public independently
      await request(app).get('/api/v1/destinations').expect(200);
      await request(app).get('/api/v1/destinations/countries').expect(200);
      await request(app).get('/api/v1/destinations').expect(429);
    });

    it('2 & 4. Exhausting Admin quota in isolation leaves Client refresh and /me fully available', async () => {
      const app = createApp({
        rateLimit: { clientMax: 2, adminMax: 1, publicMax: 2, uploadsMax: 2, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 10, rateLimitWindowMs: 60_000 },
      });

      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(429);

      // Client quota completely unaffected
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      await request(app).get('/api/v1/auth/me').expect(401);
    });
  });

  describe('Section B & C — IPv4 Safety, IPv6 /56 Subnet Aggregation & Malformed IP Handling', () => {
    it('6–8. Handles IPv4 separation, shared IPv4 quota, and respects trustProxy=0 vs trustProxy=1', async () => {
      const appProxied = createApp({
        trustProxy: 1,
        rateLimit: { clientMax: 1, adminMax: 1, publicMax: 1, uploadsMax: 1, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 5, rateLimitWindowMs: 60_000 },
      });

      await request(appProxied)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', '198.51.100.10')
        .expect(200);
      await request(appProxied)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', '198.51.100.10')
        .expect(429);
      await request(appProxied)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', '198.51.100.11')
        .expect(200);

      // Direct non-proxied app (trustProxy: 0) uses socket IP and cannot be spoofed via X-Forwarded-For
      const appDirect = createApp({
        trustProxy: 0,
        rateLimit: { clientMax: 1, adminMax: 1, publicMax: 1, uploadsMax: 1, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 5, rateLimitWindowMs: 60_000 },
      });
      await request(appDirect).get('/api/v1/destinations').expect(200);
      await request(appDirect).get('/api/v1/destinations').expect(429);
    });

    it('9–13. Aggregates IPv6 /56 subnets across Client, Admin, Public, and Uploads, isolates outside /56, and prevents malformed-IP bypass', async () => {
      const app = createApp({
        trustProxy: 1,
        rateLimit: { clientMax: 1, adminMax: 1, publicMax: 1, uploadsMax: 1, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 5, rateLimitWindowMs: 60_000 },
      });

      const v6SameSubnetA = '2001:db8:85a3:0:1::1';
      const v6SameSubnetB = '2001:db8:85a3:0:ffff::99';
      const v6OtherSubnet = '2001:db8:85ff::1';

      // Client: A exhausts /56 quota -> B in same /56 blocked -> other /56 succeeds
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', v6SameSubnetA)
        .expect(200);
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', v6SameSubnetB)
        .expect(429);
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', v6OtherSubnet)
        .expect(200);

      // Admin stays independent for the SAME /56 IPv6 subnet
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', v6SameSubnetA)
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', v6SameSubnetB)
        .expect(429);

      // Public scope shares /56 subnet & keeps other /56 separate
      await request(app).get('/api/v1/destinations').set('X-Forwarded-For', v6SameSubnetA).expect(200);
      await request(app).get('/api/v1/destinations').set('X-Forwarded-For', v6SameSubnetB).expect(429);
      await request(app).get('/api/v1/destinations').set('X-Forwarded-For', v6OtherSubnet).expect(200);

      // Uploads scope shares /56 subnet & keeps other /56 separate
      await request(app)
        .get('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', v6SameSubnetA)
        .expect(200);
      await request(app)
        .get('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', v6SameSubnetB)
        .expect(429);
      await request(app)
        .get('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', v6OtherSubnet)
        .expect(200);

      // Malformed IP strings collapse into INVALID_IP_BUCKET_KEY and cannot bypass
      await request(app)
        .get('/api/v1/destinations')
        .set('X-Forwarded-For', 'garbage-ip-1')
        .expect(200);
      await request(app)
        .get('/api/v1/destinations')
        .set('X-Forwarded-For', 'garbage-ip-2')
        .expect(429);
      await request(app)
        .get('/api/v1/destinations')
        .set('X-Forwarded-For', '198.51.100.1:9999')
        .expect(429);
    });
  });

  describe('Section D — Health & Uploads Placement and Security', () => {
    it('15–19. Exempts approved GET/HEAD health probes, isolates GET/HEAD uploads, and catches bad methods or traversal in public quota', async () => {
      const app = createApp({
        trustProxy: 1,
        rateLimit: { clientMax: 1, adminMax: 1, publicMax: 1, uploadsMax: 2, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 5, rateLimitWindowMs: 60_000 },
      });

      // Exact GET/HEAD health probes never exhaust Client/Admin/Public quotas
      for (let i = 0; i < 6; i++) {
        await request(app).get('/health').set('X-Forwarded-For', '192.0.2.10').expect(200);
        await request(app).head('/api/v1/health').set('X-Forwarded-For', '192.0.2.10').expect(200);
      }

      // Valid GET/HEAD upload fetches use uploads quota (2) without consuming Public/Client/Admin
      await request(app)
        .get('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(200);
      await request(app)
        .head('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(200);
      await request(app)
        .get('/uploads/rl-test-assets/sample.txt')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(429);

      // Non-approved health method (POST /health) and traversal attempt hit conservative public limiter
      await request(app)
        .post('/health')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(404);
      const traversalBlocked = await request(app)
        .get('/uploads/%2e%2e/package.json')
        .set('X-Forwarded-For', '192.0.2.10');
      expect(traversalBlocked.status).toBe(429);
      expect(traversalBlocked.text).not.toContain('"name": "@aurevia/server"');

      // Client and Admin quotas on 192.0.2.10 remain completely intact
      await request(app)
        .post('/api/v1/auth/client/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/refresh')
        .set('Origin', 'http://localhost:5174')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('X-Forwarded-For', '192.0.2.10')
        .expect(200);
    });
  });

  describe('Section E, F & G — Auth/Inquiry Protections, 429 Headers, and Untrusted Inputs', () => {
    it('20–27 & 32. Preserves all auth limiters (including change-password & inquiry) and IPv6 /56 keying on auth routes', async () => {
      const app = createApp({
        trustProxy: 1,
        rateLimit: { clientMax: 20, adminMax: 20, publicMax: 20, uploadsMax: 20, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 1, rateLimitWindowMs: 60_000 },
      });

      const v6A = '2001:db8:cc00:0:1::1';
      const v6B = '2001:db8:cc00:0:2::2';

      // Client login limiter + 429 contract
      await request(app)
        .post('/api/v1/auth/client/login')
        .set('X-Forwarded-For', v6A)
        .send({ email: 'guest@example.com', password: 'Password123!' })
        .expect(200);
      const clientLogin429 = await request(app)
        .post('/api/v1/auth/client/login')
        .set('X-Forwarded-For', v6B)
        .send({ email: 'guest@example.com', password: 'Password123!' });
      expect(clientLogin429.status).toBe(429);
      expect(clientLogin429.headers['retry-after']).toBeDefined();
      expect(clientLogin429.headers['x-request-id']).toBeDefined();
      expect(clientLogin429.body).toMatchObject({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          requestId: clientLogin429.headers['x-request-id'],
        },
      });

      // Admin login remains independent even for the same /56 IPv6
      await request(app)
        .post('/api/v1/auth/admin/login')
        .set('X-Forwarded-For', v6A)
        .send({ email: 'admin@aurevia.com', password: 'Password123!' })
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/login')
        .set('X-Forwarded-For', v6B)
        .send({ email: 'admin@aurevia.com', password: 'Password123!' })
        .expect(429);

      // Register, Forgot, Reset limiters active
      await request(app)
        .post('/api/v1/auth/client/register')
        .set('X-Forwarded-For', v6A)
        .send({ email: 'u1@example.com', password: 'Password123!', firstName: 'A', lastName: 'B' })
        .expect(201);
      await request(app)
        .post('/api/v1/auth/client/register')
        .set('X-Forwarded-For', v6B)
        .send({ email: 'u2@example.com', password: 'Password123!', firstName: 'A', lastName: 'B' })
        .expect(429);

      // Change password limiter (requires valid Admin JWT)
      mockUserQueryResult({
        status: UserStatus.ACTIVE,
        role: UserRole.SUPER_ADMIN,
        tokenVersion: 0,
      });
      const adminJwt = generateAccessToken({
        userId: 'sa-1',
        email: 'sa@aurevia.com',
        role: UserRole.SUPER_ADMIN,
        portal: 'admin',
        tokenVersion: 0,
      });
      await request(app)
        .post('/api/v1/auth/admin/change-password')
        .set('Authorization', `Bearer ${adminJwt}`)
        .set('X-Forwarded-For', v6A)
        .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' })
        .expect(200);
      await request(app)
        .post('/api/v1/auth/admin/change-password')
        .set('Authorization', `Bearer ${adminJwt}`)
        .set('X-Forwarded-For', v6B)
        .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' })
        .expect(429);

      // Forgot password & reset password limiters
      await request(app)
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', v6A)
        .send({ email: 'guest@example.com', portal: 'client' })
        .expect(200);
      await request(app)
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', v6B)
        .send({ email: 'guest@example.com', portal: 'admin' })
        .expect(429);

      // Reset password limiter
      await request(app)
        .post('/api/v1/auth/reset-password')
        .set('X-Forwarded-For', v6A)
        .send({ token: 'tok-abc', password: 'NewPassword123!' })
        .expect(200);
      await request(app)
        .post('/api/v1/auth/reset-password')
        .set('X-Forwarded-For', v6B)
        .send({ token: 'tok-abc', password: 'NewPassword123!' })
        .expect(429);

      // Inquiry limiter (10 per 15m) also enforces /56 IPv6 keying
      const inquiryPayload = {
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        phone: '+919876543210',
        travelDates: { flexible: true },
        travelers: { adults: 2, children: 0 },
        budgetRange: { min: 1000, max: 3000, currency: 'USD' },
      };
      for (let i = 0; i < 10; i++) {
        await request(app)
          .post('/api/v1/inquiries')
          .set('X-Forwarded-For', i % 2 === 0 ? v6A : v6B)
          .send(inquiryPayload)
          .expect(201);
      }
      const inquiryBlocked = await request(app)
        .post('/api/v1/inquiries')
        .set('X-Forwarded-For', v6A)
        .send(inquiryPayload);
      expect(inquiryBlocked.status).toBe(429);
      expect(inquiryBlocked.headers['retry-after']).toBeDefined();
      expect(inquiryBlocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    it('28–37. Emits standard 429 headers and ignores untrusted Origin, Referer, custom headers, and body.portal values', async () => {
      const app = createApp({
        trustProxy: 1,
        rateLimit: { clientMax: 1, adminMax: 1, publicMax: 1, uploadsMax: 1, windowMs: 60_000 },
        authRateLimit: { rateLimitMax: 1, rateLimitWindowMs: 60_000 },
      });

      // Body portal field on /auth/forgot-password cannot switch auth or public quota buckets
      await request(app)
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', '198.51.100.88')
        .send({ email: 'user@example.com', portal: 'client' })
        .expect(200);
      const forgotBlocked = await request(app)
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', '198.51.100.88')
        .send({ email: 'user@example.com', portal: 'admin' });
      expect(forgotBlocked.status).toBe(429);

      // Untrusted Origin, Referer, and custom headers cannot switch away from conservative public quota
      await request(app)
        .get('/api/v1/unknown-endpoint?portal=admin')
        .set('X-Forwarded-For', '198.51.100.99')
        .set('Origin', 'http://localhost:5174')
        .set('Referer', 'http://localhost:5174/dashboard')
        .set('X-Portal', 'admin')
        .expect(404);

      const secondUnknown = await request(app)
        .get('/arbitrary-malformed-path')
        .set('X-Forwarded-For', '198.51.100.99')
        .set('Origin', 'http://localhost:5173')
        .set('Referer', 'http://localhost:5173/')
        .set('X-Portal', 'client');
      expect(secondUnknown.status).toBe(429);
      expect(secondUnknown.headers['ratelimit-limit']).toBe('1');
      expect(secondUnknown.headers['ratelimit-remaining']).toBe('0');
      expect(secondUnknown.headers['ratelimit-policy']).toBeDefined();
      expect(secondUnknown.headers['retry-after']).toBeDefined();
      expect(secondUnknown.headers['x-request-id']).toBeDefined();
      expect(secondUnknown.body).toMatchObject({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          requestId: secondUnknown.headers['x-request-id'],
        },
      });
    });
  });
});
