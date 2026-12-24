import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response } from 'express';
import { UserRole, UserStatus } from '@aurevia/shared-types';

vi.mock('../../../modules/users/user.model.js', () => ({
  User: {
    findById: vi.fn(),
  },
}));

vi.mock('../../../shared/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
}));

import { User } from '../../../modules/users/user.model.js';
import { verifyAccessToken } from '../../../shared/utils/jwt.js';
import { authenticate } from '../authenticate.js';
import { AuthenticationError } from '../../errors/index.js';

function mockFindByIdLean(result: unknown) {
  vi.mocked(User.findById).mockReturnValueOnce({
    select: vi.fn().mockReturnValueOnce({
      lean: vi.fn().mockResolvedValueOnce(result),
    }),
  } as never);
}

describe('authenticate Middleware — Status & Token Version Revocation', () => {
  const mockRes = {} as Response;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects requests without Bearer token with AuthenticationError', async () => {
    const req = { headers: {} } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
  });

  it('allows an active user whose access token version matches DB tokenVersion and propagates portal + live DB role', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'admin-1',
      email: 'admin@aurevia.com',
      role: UserRole.ADMIN,
      portal: 'admin',
      tokenVersion: 2,
    });
    mockFindByIdLean({ status: UserStatus.ACTIVE, role: UserRole.ADMIN, tokenVersion: 2 });

    const req = { headers: { authorization: 'Bearer valid.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(User.findById).toHaveBeenCalledWith('admin-1');
    expect(req.user).toEqual({
      id: 'admin-1',
      email: 'admin@aurevia.com',
      role: UserRole.ADMIN,
      portal: 'admin',
    });
    expect(next).toHaveBeenCalledWith();
  });

  it('uses authoritative live DB role even if JWT payload carries a stale role claim', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'user-promoted',
      email: 'user@aurevia.com',
      role: UserRole.ADMIN,
      portal: 'admin',
      tokenVersion: 0,
    });
    // Account was demoted to CUSTOMER in DB while JWT has not yet expired
    mockFindByIdLean({ status: UserStatus.ACTIVE, role: UserRole.CUSTOMER, tokenVersion: 0 });

    const req = { headers: { authorization: 'Bearer stale-role.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(req.user).toEqual({
      id: 'user-promoted',
      email: 'user@aurevia.com',
      role: UserRole.CUSTOMER,
      portal: 'admin',
    });
    expect(next).toHaveBeenCalledWith();
  });

  it('allows pre-rollout tokens without tokenVersion/portal claim when DB user is valid', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'admin-legacy',
      email: 'legacy@aurevia.com',
      role: UserRole.SUPER_ADMIN,
    });
    mockFindByIdLean({ status: UserStatus.ACTIVE, role: UserRole.SUPER_ADMIN });

    const req = { headers: { authorization: 'Bearer legacy.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(req.user?.portal).toBeUndefined();
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects access token when DB user record has no valid role', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'broken-role-user',
      email: 'broken@aurevia.com',
      role: UserRole.CUSTOMER,
      portal: 'client',
    });
    mockFindByIdLean({ status: UserStatus.ACTIVE });

    const req = { headers: { authorization: 'Bearer broken.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
  });

  it.each([UserStatus.SUSPENDED, UserStatus.INACTIVE, UserStatus.INVITED])(
    'immediately rejects access token when user status is %s',
    async (status) => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'staff-1',
        email: 'staff@aurevia.com',
        role: UserRole.MANAGER,
        tokenVersion: 0,
      });
      mockFindByIdLean({ status, role: UserRole.MANAGER, tokenVersion: 0 });

      const req = { headers: { authorization: 'Bearer unexpired.jwt' } } as unknown as Request;
      const next = vi.fn();

      await authenticate(req, mockRes, next);

      expect(req.user).toBeUndefined();
      expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    },
  );

  it('rejects access token issued before password reset or suspension (stale tokenVersion)', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'staff-2',
      email: 'staff2@aurevia.com',
      role: UserRole.ADMIN,
      tokenVersion: 1,
    });
    // Account was later reactivated or had password reset -> tokenVersion bumped to 2
    mockFindByIdLean({ status: UserStatus.ACTIVE, role: UserRole.ADMIN, tokenVersion: 2 });

    const req = { headers: { authorization: 'Bearer stale.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
  });

  it('rejects access token when user record does not exist', async () => {
    vi.mocked(verifyAccessToken).mockReturnValueOnce({
      userId: 'deleted-user',
      email: 'gone@aurevia.com',
      role: UserRole.ADMIN,
      tokenVersion: 0,
    });
    mockFindByIdLean(null);

    const req = { headers: { authorization: 'Bearer orphan.jwt' } } as unknown as Request;
    const next = vi.fn();

    await authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
  });
});
