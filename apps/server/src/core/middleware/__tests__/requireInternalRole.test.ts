import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { INTERNAL_ROLES, UserRole } from '@aurevia/shared-types';
import { requireInternalRole } from '../requireInternalRole.js';
import { AuthenticationError, AuthorizationError } from '../../errors/index.js';

describe('requireInternalRole Middleware', () => {
  const mockRes = {} as Response;

  it('rejects unauthenticated requests with AuthenticationError', () => {
    const req = {} as Request;
    const next = vi.fn();

    requireInternalRole(req, mockRes, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.statusCode).toBe(401);
  });

  it('rejects customer users with AuthorizationError', () => {
    const req = {
      user: {
        id: 'customer-1',
        email: 'customer@example.com',
        role: UserRole.CUSTOMER,
        portal: 'client',
      },
    } as unknown as Request;
    const next = vi.fn();

    requireInternalRole(req, mockRes, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AuthorizationError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/restricted to authorized staff/i);
  });

  it('rejects internal roles with missing or non-admin portal claim with AuthorizationError', () => {
    for (const portal of [undefined, 'client'] as const) {
      const req = {
        user: {
          id: 'admin-1',
          email: 'admin@aurevia.com',
          role: UserRole.ADMIN,
          portal,
        },
      } as unknown as Request;
      const next = vi.fn();

      requireInternalRole(req, mockRes, next);

      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(AuthorizationError);
      expect(err.statusCode).toBe(403);
    }
  });

  it.each(INTERNAL_ROLES)('allows internal role %s with admin portal claim', (role) => {
    const req = {
      user: {
        id: 'staff-1',
        email: `${role}@aurevia.com`,
        role,
        portal: 'admin',
      },
    } as unknown as Request;
    const next = vi.fn();

    requireInternalRole(req, mockRes, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });
});
