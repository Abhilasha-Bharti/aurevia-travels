import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { UserRoleType } from '@aurevia/shared-types';
import { authPortalValues, type AuthPortal } from '@aurevia/validation';
import { env } from '../../config/env.js';
import { AuthenticationError } from '../../core/errors/index.js';

export type { AuthPortal };

// ─── Token Payload Types ────────────────────────────────────

export interface AccessTokenPayload {
  userId: string;
  email: string;
  role: UserRoleType;
  portal?: AuthPortal;
  tokenVersion?: number;
}

export interface RefreshTokenPayload {
  userId: string;
  portal?: AuthPortal;
  tokenVersion?: number;
  rememberMe?: boolean;
}

function isValidPortalClaim(portal: unknown): portal is AuthPortal {
  return typeof portal === 'string' && (authPortalValues as readonly string[]).includes(portal);
}

// ─── Token Generation ───────────────────────────────────────

export function generateAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

export function generateRefreshToken(
  payload: RefreshTokenPayload,
  expiresIn: number = env.jwtRefreshExpiresIn,
): string {
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn,
    jwtid: crypto.randomUUID(),
  });
}

// ─── Token Verification ────────────────────────────────────

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
    if (decoded.portal !== undefined && !isValidPortalClaim(decoded.portal)) {
      throw new AuthenticationError('Invalid or expired access token');
    }
    return decoded;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    throw new AuthenticationError('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, env.jwtRefreshSecret) as RefreshTokenPayload;
    if (decoded.portal !== undefined && !isValidPortalClaim(decoded.portal)) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }
    return decoded;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    throw new AuthenticationError('Invalid or expired refresh token');
  }
}
