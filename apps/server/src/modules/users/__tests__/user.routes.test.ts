import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { UserRole } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';

vi.mock('../user.service.js', () => ({
  getEmployees: vi.fn(),
  getEmployeeById: vi.fn(),
  createEmployee: vi.fn(),
  updateEmployee: vi.fn(),
  updateEmployeeStatus: vi.fn(),
  escapeRegex: vi.fn((s: string) => s),
}));

vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
  generateAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

let mockDbRole = UserRole.ADMIN as string;

vi.mock('../user.model.js', () => ({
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
import * as userService from '../user.service.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { User } from '../user.model.js';

function authAs(role: string, userId = 'u-1') {
  mockDbRole = role;
  (verifyAccessToken as any).mockReturnValue({
    userId,
    role,
    portal: role === UserRole.CUSTOMER ? 'client' : 'admin',
    email: `${role}@aurevia.com`,
  });
  return 'Bearer valid.token';
}

describe('User Routes (/api/v1/users) — RBAC & Internal Role Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.status).toBe(401);
  });

  it('immediately rejects a previously issued access token once the employee is suspended or tokenVersion increments', async () => {
    const header = authAs(UserRole.ADMIN, 'suspended-admin');
    vi.mocked(User.findById).mockReturnValueOnce({
      select: vi.fn().mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({ status: 'suspended', tokenVersion: 1 }),
      }),
    } as never);

    const res = await request(app).get('/api/v1/users').set('Authorization', header);
    expect(res.status).toBe(401);
    expect(userService.getEmployees).not.toHaveBeenCalled();
  });

  it('rejects CUSTOMER role across all employee management endpoints with 403', async () => {
    const header = authAs(UserRole.CUSTOMER, 'cust-1');

    const listRes = await request(app).get('/api/v1/users').set('Authorization', header);
    const getRes = await request(app).get('/api/v1/users/emp-1').set('Authorization', header);
    const postRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', header)
      .send({
        email: 'new@aurevia.com',
        password: 'Password123',
        firstName: 'Test',
        lastName: 'User',
        role: 'viewer',
      });
    const patchRes = await request(app)
      .patch('/api/v1/users/emp-1')
      .set('Authorization', header)
      .send({ firstName: 'Updated' });
    const statusRes = await request(app)
      .patch('/api/v1/users/emp-1/status')
      .set('Authorization', header)
      .send({ status: 'inactive' });

    for (const res of [listRes, getRes, postRes, patchRes, statusRes]) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
    }
    expect(userService.getEmployees).not.toHaveBeenCalled();
  });

  it('rejects internal staff role without USERS_READ permission (viewer) with 403', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', authAs(UserRole.VIEWER, 'viewer-1'));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
  });

  it('rejects non-admin internal roles (viewer, manager, sales_executive) on employee write routes with 403', async () => {
    for (const role of [UserRole.VIEWER, UserRole.MANAGER, UserRole.SALES_EXECUTIVE]) {
      const header = authAs(role, `${role}-1`);

      const postRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', header)
        .send({
          email: 'newstaff@aurevia.com',
          password: 'Password123',
          firstName: 'Test',
          lastName: 'Staff',
          role: 'viewer',
        });
      const patchRes = await request(app)
        .patch('/api/v1/users/emp-1')
        .set('Authorization', header)
        .send({ firstName: 'Updated' });
      const statusRes = await request(app)
        .patch('/api/v1/users/emp-1/status')
        .set('Authorization', header)
        .send({ status: 'inactive' });

      for (const res of [postRes, patchRes, statusRes]) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
      }
    }

    expect(userService.createEmployee).not.toHaveBeenCalled();
    expect(userService.updateEmployee).not.toHaveBeenCalled();
    expect(userService.updateEmployeeStatus).not.toHaveBeenCalled();
  });

  it('rejects employee search queries exceeding 100 characters with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .query({ search: 'x'.repeat(101) })
      .set('Authorization', authAs(UserRole.ADMIN, 'admin-1'));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(userService.getEmployees).not.toHaveBeenCalled();
  });

  it('allows authorized ADMIN user with USERS_READ to list employees', async () => {
    vi.mocked(userService.getEmployees).mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });

    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', authAs(UserRole.ADMIN, 'admin-1'));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(userService.getEmployees).toHaveBeenCalledOnce();
  });
});
