import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '@aurevia/shared-types';
import { AuthenticationError, AuthorizationError } from '../errors/index.js';

/**
 * Restricts route access to authenticated customers using a Client portal access token.
 */
export function requireClientPortal(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AuthenticationError('Authentication required'));
    return;
  }

  if (req.user.portal !== 'client' || req.user.role !== UserRole.CUSTOMER) {
    next(new AuthorizationError('Client portal access is restricted to customer accounts'));
    return;
  }

  next();
}
