import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173';

vi.mock('../auth.service.js', () => ({
  register: vi.fn((_req, res) => res.status(201).json({ success: true })),
  clientRegister: vi.fn((_req, res) => res.status(201).json({ success: true })),
  login: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'tok' } }),
  ),
  clientLogin: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'tok' } }),
  ),
  adminLogin: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'admin-tok' } }),
  ),
  refresh: vi.fn((_req, res) =>
    res.status(200).json({ success: true, data: { accessToken: 'refreshed-tok' } }),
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

import { createAuthRouter } from '../auth.routes.js';
import { errorHandler } from '../../../core/middleware/errorHandler.js';

function createRateLimitedTestApp(max = 2) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter({ rateLimitMax: max, rateLimitWindowMs: 60_000 }));
  app.use(errorHandler);
  return app;
}

describe('Auth Rate Limiting — Sensitive Endpoints & Route Independence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows valid login attempts under limit and rejects excess with 429 RATE_LIMIT_EXCEEDED', async () => {
    const app = createRateLimitedTestApp(2);
    const payload = { email: 'user@example.com', password: 'Password123!' };

    const first = await request(app).post('/api/v1/auth/login').send(payload);
    const second = await request(app).post('/api/v1/auth/login').send(payload);
    const third = await request(app).post('/api/v1/auth/login').send(payload);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body).toMatchObject({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: expect.stringMatching(/login attempts/i),
      },
    });
  });

  it('enforces rate limits on /admin/login, /forgot-password, and /reset-password independently', async () => {
    const app = createRateLimitedTestApp(2);

    // Exhaust /login
    await request(app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'Password1!' });
    await request(app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'Password1!' });
    const loginBlocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'Password1!' });
    expect(loginBlocked.status).toBe(429);

    // /admin/login remains unaffected by /login exhaustion
    const adminOk = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'staff@aurevia.com', password: 'Password1!' });
    expect(adminOk.status).toBe(200);

    // Exhaust /forgot-password
    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'a@b.com' });
    const forgotBlocked = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@b.com' });
    expect(forgotBlocked.status).toBe(200);
    const forgotThird = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@b.com' });
    expect(forgotThird.status).toBe(429);

    // /reset-password remains independent
    const resetOk = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'tok-123456', password: 'NewPassword1!' });
    expect(resetOk.status).toBe(200);
  });

  it('does not block legitimate /refresh workflow even after login is rate-limited', async () => {
    const app = createRateLimitedTestApp(1);

    await request(app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'Password1!' });
    const blocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'Password1!' });
    expect(blocked.status).toBe(429);

    // Refresh with trusted Origin and X-Requested-With still reaches handler (not 429)
    for (let i = 0; i < 4; i++) {
      const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest');
      expect(refreshRes.status).toBe(200);
    }
  });

  it('enforces rate limit on /register independently with 429 RATE_LIMIT_EXCEEDED', async () => {
    const app = createRateLimitedTestApp(2);
    const registerPayload = {
      email: 'new@example.com',
      password: 'Password123!',
      firstName: 'Asha',
      lastName: 'Rao',
    };

    const first = await request(app).post('/api/v1/auth/register').send(registerPayload);
    const second = await request(app).post('/api/v1/auth/register').send(registerPayload);
    const third = await request(app).post('/api/v1/auth/register').send(registerPayload);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(429);
    expect(third.body).toMatchObject({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: expect.stringMatching(/registration attempts/i),
      },
    });

    // Exhausting /register must not block /login
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@example.com', password: 'Password123!' });
    expect(loginRes.status).toBe(200);
  });

  it('isolates client IPs via X-Forwarded-For when Express trust proxy is 1', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    app.use('/api/v1/auth', createAuthRouter({ rateLimitMax: 1, rateLimitWindowMs: 60_000 }));
    app.use(errorHandler);

    const payload = { email: 'user@example.com', password: 'Password123!' };
    const ip1First = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.1')
      .send(payload);
    const ip1Second = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.1')
      .send(payload);
    const ip2First = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.2')
      .send(payload);

    expect(ip1First.status).toBe(200);
    expect(ip1Second.status).toBe(429);
    expect(ip2First.status).toBe(200);
  });

  it('rejects unauthenticated requests to /admin/change-password cleanly', async () => {
    const app = createRateLimitedTestApp(2);
    const res = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' });

    expect(res.status).toBe(401);
  });

  it('enforces rate limits on /client/login and /client/register while keeping /admin/refresh and /client/refresh unblocked', async () => {
    const app = createRateLimitedTestApp(1);

    await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'cust@example.com', password: 'Password1!' });
    const blockedClientLogin = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'cust@example.com', password: 'Password1!' });
    expect(blockedClientLogin.status).toBe(429);

    await request(app).post('/api/v1/auth/client/register').send({
      email: 'new2@example.com',
      password: 'Password123!',
      firstName: 'Eleanor',
      lastName: 'Vance',
    });
    const blockedClientReg = await request(app).post('/api/v1/auth/client/register').send({
      email: 'new3@example.com',
      password: 'Password123!',
      firstName: 'Eleanor',
      lastName: 'Vance',
    });
    expect(blockedClientReg.status).toBe(429);

    const adminRefreshRes = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest');
    const clientRefreshRes = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(adminRefreshRes.status).toBe(200);
    expect(clientRefreshRes.status).toBe(200);
  });
});
