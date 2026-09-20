import jwt from 'jsonwebtoken';
import type { UserRoleType } from '@aurevia/shared-types';
import { env } from '../../config/env.js';
import { AuthenticationError } from '../../core/errors/index.js';

// ─── Token Payload Types ────────────────────────────────────

export interface AccessTokenPayload {
  userId: string;
  email: string;
  role: UserRoleType;
}

export interface RefreshTokenPayload {
  userId: string;
}

// ─── Token Generation ───────────────────────────────────────

export function generateAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

export function generateRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn,
  });
}

// ─── Token Verification ────────────────────────────────────

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
  } catch {
    throw new AuthenticationError('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  try {
    return jwt.verify(token, env.jwtRefreshSecret) as RefreshTokenPayload;
  } catch {
    throw new AuthenticationError('Invalid or expired refresh token');
  }
}
