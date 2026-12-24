import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { UserRole } from '@aurevia/shared-types';
import { requireClientPortal } from '../requireClientPortal.js';
import { AuthenticationError, AuthorizationError } from '../../errors/index.js';

describe('requireClientPortal Middleware', () => {
  const mockRes = {} as Response;

  it('rejects unauthenticated requests with AuthenticationError', () => {
    const req = {} as Request;
    const next = vi.fn();

    requireClientPortal(req, mockRes, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.statusCode).toBe(401);
  });

  it('allows customer accounts carrying client portal claim', () => {
    const req = {
      user: {
        id: 'cust-1',
        email: 'guest@example.com',
        role: UserRole.CUSTOMER,
        portal: 'client',
      },
    } as unknown as Request;
    const next = vi.fn();

    requireClientPortal(req, mockRes, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects admin portal tokens, missing portal claims, and internal roles with AuthorizationError', () => {
    const cases = [
      { id: 'admin-1', email: 'admin@aurevia.com', role: UserRole.ADMIN, portal: 'admin' },
      { id: 'admin-2', email: 'admin2@aurevia.com', role: UserRole.ADMIN, portal: 'client' },
      { id: 'cust-legacy', email: 'cust@example.com', role: UserRole.CUSTOMER, portal: undefined },
      { id: 'cust-spoof', email: 'cust@example.com', role: UserRole.CUSTOMER, portal: 'admin' },
    ];

    for (const user of cases) {
      const req = { user } as unknown as Request;
      const next = vi.fn();

      requireClientPortal(req, mockRes, next);

      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(AuthorizationError);
      expect(err.statusCode).toBe(403);
    }
  });
});
