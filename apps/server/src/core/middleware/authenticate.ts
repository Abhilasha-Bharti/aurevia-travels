import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../../shared/utils/jwt.js';
import { AuthenticationError } from '../errors/index.js';

/**
 * Authentication middleware.
 * Verifies the JWT access token from the Authorization header.
 * Attaches the decoded user payload to req.user.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthenticationError('Access token is required');
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix
    const payload = verifyAccessToken(token);

    req.user = {
      id: payload.userId,
      email: payload.email,
      role: payload.role,
    };

    next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      next(error);
    } else {
      next(new AuthenticationError('Invalid or expired access token'));
    }
  }
}
