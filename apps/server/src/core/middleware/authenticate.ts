import type { Request, Response, NextFunction } from 'express';
import { UserStatus, type UserRoleType } from '@aurevia/shared-types';
import { User } from '../../modules/users/user.model.js';
import { verifyAccessToken } from '../../shared/utils/jwt.js';
import { AuthenticationError } from '../errors/index.js';

/**
 * Authentication middleware.
 * Verifies the JWT access token from the Authorization header, ensures the account
 * remains ACTIVE with a valid DB role, validates tokenVersion against stored revocation
 * state, and propagates the verified portal claim and live database role to req.user.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthenticationError('Access token is required');
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix
    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.userId)
      .select('status role +tokenVersion')
      .lean();

    if (!user || user.status !== UserStatus.ACTIVE || !user.role) {
      throw new AuthenticationError('Account is inactive or suspended');
    }

    const currentTokenVersion = user.tokenVersion ?? 0;
    const claimTokenVersion = payload.tokenVersion ?? 0;
    if (claimTokenVersion !== currentTokenVersion) {
      throw new AuthenticationError('Session has been invalidated — please login again');
    }

    req.user = {
      id: payload.userId,
      email: payload.email,
      role: user.role as UserRoleType,
      portal: payload.portal,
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
