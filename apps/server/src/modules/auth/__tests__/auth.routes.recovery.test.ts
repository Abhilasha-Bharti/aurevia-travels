import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { UserRole, UserStatus } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5174';

vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
  generateAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

vi.mock('../../../modules/users/user.model.js', () => ({
  User: {
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock('../../../core/email/index.js', () => ({
  EmailDeliveryError: class EmailDeliveryError extends Error {
    public readonly code = 'EMAIL_DELIVERY_FAILED';
  },
  emailService: {
    sendPasswordResetEmail: vi.fn().mockResolvedValue({
      provider: 'mock',
      messageId: 'mock-msg-route-1',
    }),
  },
}));

import app from '../../../app.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { User } from '../../../modules/users/user.model.js';

describe('Auth Recovery & Change Password Routes — Security & Validation Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects weak password on POST /api/v1/auth/reset-password with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'some-token', password: 'weak' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid portal value on POST /api/v1/auth/forgot-password with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'guest@example.com', portal: 'https://evil.example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unauthenticated POST /api/v1/auth/admin/change-password with 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' });

    expect(res.status).toBe(401);
  });

  it('rejects CUSTOMER role on POST /api/v1/auth/admin/change-password with 403', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'cust-1',
      email: 'cust@example.com',
      role: UserRole.CUSTOMER,
      portal: 'client',
      tokenVersion: 0,
    });
    vi.mocked(User.findById).mockReturnValueOnce({
      select: vi.fn().mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          status: UserStatus.ACTIVE,
          role: UserRole.CUSTOMER,
          tokenVersion: 0,
        }),
      }),
    } as never);

    const res = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', 'Bearer valid.customer.jwt')
      .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AUTHORIZATION_ERROR');
  });

  it('rejects weak or reused password on POST /api/v1/auth/admin/change-password with 400 VALIDATION_ERROR', async () => {
    const mockAuth = () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'admin-1',
        email: 'admin@aurevia.com',
        role: UserRole.ADMIN,
        portal: 'admin',
        tokenVersion: 0,
      });
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({
            status: UserStatus.ACTIVE,
            role: UserRole.ADMIN,
            tokenVersion: 0,
          }),
        }),
      } as never);
    };

    mockAuth();
    const weakRes = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', 'Bearer valid.admin.jwt')
      .send({ currentPassword: 'OldPassword123!', newPassword: 'weak' });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    mockAuth();
    const sameRes = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', 'Bearer valid.admin.jwt')
      .send({
        currentPassword: 'SamePassword123!',
        newPassword: 'SamePassword123!',
        confirmNewPassword: 'SamePassword123!',
      });
    expect(sameRes.status).toBe(400);
    expect(sameRes.body.error.code).toBe('VALIDATION_ERROR');

    mockAuth();
    const mismatchRes = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', 'Bearer valid.admin.jwt')
      .send({
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!',
        confirmNewPassword: 'MismatchPassword123!',
      });
    expect(mismatchRes.status).toBe(400);
    expect(mismatchRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects suspended account immediately on POST /api/v1/auth/admin/change-password with 401', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'suspended-admin',
      email: 'susp@aurevia.com',
      role: UserRole.ADMIN,
      portal: 'admin',
      tokenVersion: 0,
    });
    vi.mocked(User.findById).mockReturnValueOnce({
      select: vi.fn().mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          status: UserStatus.SUSPENDED,
          role: UserRole.ADMIN,
          tokenVersion: 1,
        }),
      }),
    } as never);

    const res = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', 'Bearer suspended.admin.jwt')
      .send({ currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' });

    expect(res.status).toBe(401);
  });
});
