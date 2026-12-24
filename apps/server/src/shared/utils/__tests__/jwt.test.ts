import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import { UserRole } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';

import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../jwt.js';
import { env } from '../../../config/env.js';

describe('JWT Utility — Session Claims, Version & Expiry Policy', () => {
  it('encodes tokenVersion inside access tokens and verifies them accurately', () => {
    const token = generateAccessToken({
      userId: 'user-1',
      email: 'admin@aurevia.com',
      role: UserRole.ADMIN,
      tokenVersion: 4,
    });

    const decoded = verifyAccessToken(token);
    expect(decoded.userId).toBe('user-1');
    expect(decoded.role).toBe(UserRole.ADMIN);
    expect(decoded.tokenVersion).toBe(4);
  });

  it('defaults refresh JWT expiry to configured persistent lifetime and preserves portal claim', () => {
    const token = generateRefreshToken({
      userId: 'user-2',
      portal: 'admin',
      tokenVersion: 1,
      rememberMe: true,
    });

    const decoded = verifyRefreshToken(token) as unknown as jwt.JwtPayload;
    expect(decoded.userId).toBe('user-2');
    expect(decoded.portal).toBe('admin');
    expect(decoded.tokenVersion).toBe(1);
    expect(decoded.rememberMe).toBe(true);
    expect((decoded.exp as number) - (decoded.iat as number)).toBe(env.jwtRefreshExpiresIn);
  });

  it('decodes legacy refresh JWTs lacking portal claim for backward-compatible migration', () => {
    const token = generateRefreshToken({
      userId: 'legacy-user',
      tokenVersion: 0,
      rememberMe: false,
    });

    const decoded = verifyRefreshToken(token);
    expect(decoded.userId).toBe('legacy-user');
    expect(decoded.portal).toBeUndefined();
  });

  it('respects custom shorter expiresIn for non-persistent session refresh JWTs', () => {
    const sessionLifetimeSeconds = 24 * 60 * 60;
    const token = generateRefreshToken(
      {
        userId: 'user-3',
        tokenVersion: 0,
        rememberMe: false,
      },
      sessionLifetimeSeconds,
    );

    const decoded = verifyRefreshToken(token) as unknown as jwt.JwtPayload;
    expect(decoded.rememberMe).toBe(false);
    expect(decoded.tokenVersion).toBe(0);
    expect((decoded.exp as number) - (decoded.iat as number)).toBe(sessionLifetimeSeconds);
  });

  it('mints unique jti claims for same-second refresh tokens to guarantee replay protection', () => {
    const first = generateRefreshToken({ userId: 'u-1', portal: 'client', tokenVersion: 0 });
    const second = generateRefreshToken({ userId: 'u-1', portal: 'client', tokenVersion: 0 });
    expect(first).not.toBe(second);
    const decoded1 = verifyRefreshToken(first) as unknown as jwt.JwtPayload;
    const decoded2 = verifyRefreshToken(second) as unknown as jwt.JwtPayload;
    expect(typeof decoded1.jti).toBe('string');
    expect(decoded1.jti).not.toBe(decoded2.jti);
  });

  it('rejects invalid portal claims on verifyAccessToken and verifyRefreshToken while permitting undefined legacy tokens', () => {
    const invalidAccess = jwt.sign(
      { userId: 'u-1', email: 'a@b.com', role: UserRole.CUSTOMER, portal: 'bogus' },
      env.jwtAccessSecret,
      { expiresIn: 60 },
    );
    expect(() => verifyAccessToken(invalidAccess)).toThrow(/invalid or expired access token/i);

    const invalidRefresh = jwt.sign(
      { userId: 'u-1', portal: 'internal' },
      env.jwtRefreshSecret,
      { expiresIn: 60 },
    );
    expect(() => verifyRefreshToken(invalidRefresh)).toThrow(/invalid or expired refresh token/i);

    const legacyAccess = generateAccessToken({
      userId: 'u-leg',
      email: 'leg@example.com',
      role: UserRole.CUSTOMER,
    });
    expect(verifyAccessToken(legacyAccess).portal).toBeUndefined();
  });
});
