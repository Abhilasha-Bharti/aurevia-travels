import { describe, it, expect } from 'vitest';
import request from 'supertest';

// Ensure test environment variables are set before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173,http://localhost:5174';

import app from '../../../app.js';

describe('Auth CSRF & Origin Protection Integration Tests', () => {
  const trustedOrigin = 'http://localhost:5173';
  const untrustedOrigin = 'https://attacker.evil.com';

  describe('POST /api/v1/auth/refresh', () => {
    it('rejects request with HTTP 403 when X-Requested-With header is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        success: false,
        error: expect.objectContaining({
          code: 'FORBIDDEN',
          message: expect.stringMatching(/X-Requested-With/i),
        }),
      });
    });

    it('rejects request with HTTP 403 when X-Requested-With is not XMLHttpRequest', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'Fetch');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects request with HTTP 403 when Origin header is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toMatch(/Missing required Origin header/);
    });

    it('rejects request with HTTP 403 when Origin is "null"', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', 'null')
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toMatch(/null or empty origin is rejected/);
    });

    it('rejects request with HTTP 403 when Origin is untrusted', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', untrustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toMatch(/Untrusted Origin/);
    });

    it('passes anti-CSRF check with trusted Origin and XMLHttpRequest, reaching auth handler', async () => {
      // Reaching auth handler with no cookie should return 401 AUTHENTICATION_ERROR, NOT 403 FORBIDDEN
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTHENTICATION_ERROR');
    });

    it('accepts mixed-case X-Requested-With header (xMlHtTpReQuEsT) case-insensitively', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'xMlHtTpReQuEsT');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTHENTICATION_ERROR');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('rejects request with HTTP 403 when X-Requested-With header is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', trustedOrigin);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects request with HTTP 403 when Origin is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects request with HTTP 403 when Origin is "null"', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', 'null')
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects request with HTTP 403 when Origin is untrusted', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', untrustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('passes anti-CSRF check with trusted Origin and XMLHttpRequest, executing logout', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('Logged out successfully');
    });

    it('accepts mixed-case X-Requested-With header (xMlHtTpReQuEsT) case-insensitively, executing logout', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'xMlHtTpReQuEsT');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('Logged out successfully');
    });
  });

  describe('CORS preflight with X-Requested-With', () => {
    it('allows X-Requested-With in CORS preflight response headers', async () => {
      const res = await request(app)
        .options('/api/v1/auth/refresh')
        .set('Origin', trustedOrigin)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type, X-Requested-With');

      expect(res.status).toBe(204);
      const allowHeaders = res.headers['access-control-allow-headers'];
      expect(allowHeaders).toBeDefined();
      expect(allowHeaders.toLowerCase()).toContain('x-requested-with');
    });
  });

  describe.each([
    '/api/v1/auth/admin/refresh',
    '/api/v1/auth/client/refresh',
    '/api/v1/auth/admin/logout',
    '/api/v1/auth/client/logout',
  ])('Portal-scoped anti-CSRF protection on %s', (endpoint) => {
    it('rejects missing Origin with 403 FORBIDDEN', async () => {
      const res = await request(app)
        .post(endpoint)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects untrusted Origin with 403 FORBIDDEN', async () => {
      const res = await request(app)
        .post(endpoint)
        .set('Origin', untrustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects missing X-Requested-With header with 403 FORBIDDEN', async () => {
      const res = await request(app)
        .post(endpoint)
        .set('Origin', trustedOrigin);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('passes anti-CSRF validation when Origin and X-Requested-With are valid', async () => {
      const res = await request(app)
        .post(endpoint)
        .set('Origin', trustedOrigin)
        .set('X-Requested-With', 'XMLHttpRequest');

      expect(res.status).not.toBe(403);
    });
  });
});
