/**
 * Health Endpoint — Integration Test
 *
 * Tests the /api/v1/health endpoint using supertest.
 * Does NOT require a real database connection — mongoose
 * is imported but not connected, so dbStatus will be "disconnected".
 */

import { describe, it, expect } from 'vitest';
import request from 'supertest';

// Set test env before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173';

import app from '../../../app.js';

describe('Health Endpoint — Integration', () => {
  it('GET /api/v1/health → 200 with status ok', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: expect.objectContaining({
        status: 'ok',
        environment: 'test',
      }),
    });
  });

  it('GET /api/v1/health → includes uptime and timestamp', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);

    expect(response.body.data).toHaveProperty('uptime');
    expect(response.body.data).toHaveProperty('timestamp');
    expect(typeof response.body.data.uptime).toBe('number');
    expect(response.body.data.database).toBe('disconnected');
  });

  it('GET /api/v1/unknown-route → 404 not found', async () => {
    const response = await request(app).get('/api/v1/does-not-exist').expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: expect.objectContaining({
        code: 'NOT_FOUND',
      }),
    });
  });

  it('GET /api/v1/health → includes meta with timestamp', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);

    // meta always includes a timestamp
    expect(response.body).toHaveProperty('meta');
    expect(response.body.meta).toHaveProperty('timestamp');
    // requestId may be undefined for health endpoint (uses _req)
    expect(response.body.meta).toHaveProperty('requestId');
  });

  it('GET /health → 200 with status ok (root hosting platform probe)', async () => {
    const response = await request(app)
      .get('/health')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: expect.objectContaining({
        status: 'ok',
        environment: 'test',
      }),
    });
  });
});
