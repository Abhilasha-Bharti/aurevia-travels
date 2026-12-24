import type { NextFunction, Request, Response } from 'express';
import { INTERNAL_ROLES } from '@aurevia/shared-types';
import { AuthenticationError, AuthorizationError } from '../errors/index.js';

/**
 * Restricts route access to internal staff roles defined in INTERNAL_ROLES
 * carrying an Admin portal access token.
 */
export function requireInternalRole(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AuthenticationError('Authentication required'));
    return;
  }

  if (
    req.user.portal !== 'admin' ||
    !(INTERNAL_ROLES as readonly string[]).includes(req.user.role)
  ) {
    next(new AuthorizationError('Admin portal access is restricted to authorized staff'));
    return;
  }

  next();
}
