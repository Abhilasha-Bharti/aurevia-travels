/**
 * Auth Service — Unit Tests
 *
 * These tests validate the auth service business logic, SHA-256 token hashing,
 * atomic rotation, legacy session migration, concurrency grace period,
 * replay detection, and cookie attributes without hitting a real database (mocked with vi.mock).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

// ── Mock modules BEFORE importing the module under test ─────
vi.mock('../../../modules/users/user.model.js', () => ({
  User: {
    findOne: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock('../../../shared/utils/jwt.js', () => ({
  generateAccessToken: vi.fn(() => 'mock-access-token'),
  generateRefreshToken: vi.fn(() => 'mock-refresh-token'),
  verifyRefreshToken: vi.fn(),
  verifyAccessToken: vi.fn(),
}));

vi.mock('../../../shared/utils/response.js', () => ({
  sendSuccess: vi.fn(),
}));

vi.mock('../../../core/logger/index.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

import { User } from '../../../modules/users/user.model.js';
import { sendSuccess } from '../../../shared/utils/response.js';
import { logger } from '../../../core/logger/index.js';
import {
  register,
  login,
  adminLogin,
  logout,
  refresh,
  me,
  forgotPassword,
  resetPassword,
  hashToken,
  getRefreshTokenCookieOptions,
} from '../auth.service.js';
import {
  verifyRefreshToken,
  generateRefreshToken,
  verifyAccessToken,
} from '../../../shared/utils/jwt.js';
import {
  ConflictError,
  AuthenticationError,
  AuthorizationError,
} from '../../../core/errors/index.js';
import { env } from '../../../config/env.js';

// ── Test helpers ─────────────────────────────────────────────

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    cookies: {},
    headers: {},
    requestId: 'test-request-id',
    ...overrides,
  } as unknown as Request;
}

function mockRes(): Response {
  const res = {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  return res;
}

const mockNext: NextFunction = vi.fn();

// ── Test suite ───────────────────────────────────────────────

describe('Auth Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── 1. Hashing & Cookie Helpers ───────────────────────────

  describe('hashToken & getRefreshTokenCookieOptions', () => {
    it('should compute a 64-character lowercase hexadecimal SHA-256 hash', () => {
      const token = 'sample-jwt-refresh-token-string';
      const hash = hashToken(token);

      expect(hash).toMatch(/^[0-9a-f]{64}$/);
      expect(hashToken(token)).toBe(hash); // Deterministic
      expect(hashToken('different-token')).not.toBe(hash);
    });

    it('should build cookie options matching environment configuration', () => {
      const standardOptions = getRefreshTokenCookieOptions(false);
      expect(standardOptions).toMatchObject({
        httpOnly: true,
        secure: env.refreshCookieSecure,
        sameSite: env.refreshCookieSameSite,
        path: '/api/v1/auth',
      });
      expect(standardOptions.maxAge).toBeUndefined();

      const rememberMeOptions = getRefreshTokenCookieOptions(true);
      expect(rememberMeOptions.maxAge).toBe(7 * 24 * 60 * 60 * 1000);
      expect(rememberMeOptions.path).toBe('/api/v1/auth');
      expect(rememberMeOptions.httpOnly).toBe(true);
    });
  });

  // ── 2. Register ───────────────────────────────────────────

  describe('register', () => {
    it('should throw ConflictError if email already exists', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce({ email: 'existing@test.com' } as never);

      const req = mockReq({
        body: {
          email: 'existing@test.com',
          password: 'Password123',
          firstName: 'John',
          lastName: 'Doe',
        },
      });
      const res = mockRes();

      await register(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(ConflictError));
    });

    it('should create user and store SHA-256 refreshTokenHash rather than plaintext token', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null);

      const fakeUser = {
        _id: { toString: () => 'user-id-123' },
        email: 'new@test.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'customer',
        refreshToken: undefined as string | undefined,
        refreshTokenHash: undefined as string | undefined,
        previousRefreshTokenHash: undefined as string | undefined,
        refreshTokenRotatedAt: undefined as Date | undefined,
        save: vi.fn(),
      };
      vi.mocked(User.create).mockResolvedValueOnce(fakeUser as never);

      const req = mockReq({
        body: {
          email: 'new@test.com',
          password: 'Password123',
          firstName: 'John',
          lastName: 'Doe',
        },
      });
      const res = mockRes();

      await register(req, res, mockNext);

      expect(User.create).toHaveBeenCalledOnce();
      expect(fakeUser.save).toHaveBeenCalledOnce();

      // Ensure hash was stored and raw token was unset
      expect(fakeUser.refreshTokenHash).toBe(hashToken('mock-refresh-token'));
      expect(fakeUser.refreshTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(fakeUser.refreshToken).toBeUndefined();
      expect(fakeUser.previousRefreshTokenHash).toBeUndefined();
      expect(fakeUser.refreshTokenRotatedAt).toBeUndefined();

      // Ensure cookie was set with raw token and correct options
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth',
          sameSite: env.refreshCookieSameSite,
          secure: env.refreshCookieSecure,
        }),
      );

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        201,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  // ── 3. Login ──────────────────────────────────────────────

  describe('login', () => {
    it('should throw AuthenticationError if user is not found', async () => {
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(null),
      } as never);

      const req = mockReq({
        body: { email: 'ghost@test.com', password: 'Password123' },
      });
      const res = mockRes();

      await login(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should throw AuthenticationError if password is incorrect', async () => {
      const fakeUser = {
        comparePassword: vi.fn().mockResolvedValueOnce(false),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'user@test.com', password: 'WrongPassword' },
      });
      const res = mockRes();

      await login(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should authenticate, store refreshTokenHash, clear legacy token, and return tokens', async () => {
      const fakeUser = {
        _id: { toString: () => 'user-id-456' },
        email: 'user@test.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'customer',
        refreshToken: 'legacy-plaintext-to-be-removed',
        refreshTokenHash: undefined as string | undefined,
        previousRefreshTokenHash: undefined as string | undefined,
        refreshTokenRotatedAt: undefined as Date | undefined,
        lastLogin: undefined as Date | undefined,
        status: 'active',
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'user@test.com', password: 'Password123', rememberMe: true },
      });
      const res = mockRes();

      await login(req, res, mockNext);

      expect(fakeUser.save).toHaveBeenCalledOnce();
      expect(fakeUser.refreshTokenHash).toBe(hashToken('mock-refresh-token'));
      expect(fakeUser.refreshTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(fakeUser.refreshToken).toBeUndefined();
      expect(fakeUser.previousRefreshTokenHash).toBeUndefined();
      expect(fakeUser.refreshTokenRotatedAt).toBeUndefined();
      expect(fakeUser.lastLogin).toBeInstanceOf(Date);

      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth',
          maxAge: 7 * 24 * 60 * 60 * 1000,
        }),
      );

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  // ── 3b. Admin Login ────────────────────────────────────────

  describe('adminLogin', () => {
    it('should throw AuthenticationError when password is wrong for customer (no role enumeration)', async () => {
      const fakeUser = {
        role: 'customer',
        comparePassword: vi.fn().mockResolvedValueOnce(false),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'customer@test.com', password: 'WrongPassword' },
      });
      const res = mockRes();

      await adminLogin(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
      expect(fakeUser.save).not.toHaveBeenCalled();
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it('should throw AuthorizationError (403) when customer has valid credentials', async () => {
      const fakeUser = {
        _id: { toString: () => 'customer-id-1' },
        email: 'customer@test.com',
        role: 'customer',
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'customer@test.com', password: 'Password123' },
      });
      const res = mockRes();

      await adminLogin(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthorizationError));
      expect(fakeUser.save).not.toHaveBeenCalled();
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it('should allow internal staff role (admin) to log in', async () => {
      const fakeAdmin = {
        _id: { toString: () => 'admin-id-1' },
        email: 'admin@aurevia.com',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        refreshToken: undefined as string | undefined,
        refreshTokenHash: undefined as string | undefined,
        previousRefreshTokenHash: undefined as string | undefined,
        refreshTokenRotatedAt: undefined as Date | undefined,
        lastLogin: undefined as Date | undefined,
        status: 'active',
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeAdmin),
      } as never);

      const req = mockReq({
        body: { email: 'admin@aurevia.com', password: 'AdminPassword123' },
      });
      const res = mockRes();

      await adminLogin(req, res, mockNext);

      expect(fakeAdmin.save).toHaveBeenCalledOnce();
      expect(res.cookie).toHaveBeenCalled();
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  // ── 4. Refresh & Rotation ─────────────────────────────────

  describe('refresh', () => {
    it('should throw AuthenticationError if refresh token cookie is missing', async () => {
      const req = mockReq({ cookies: {} });
      const res = mockRes();

      await refresh(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should perform atomic rotation when presenting a valid hashed token', async () => {
      const incomingToken = 'valid-active-refresh-token';
      const incomingHash = hashToken(incomingToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-id-789' } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce('new-rotated-token');

      const updatedUserDoc = {
        _id: { toString: () => 'user-id-789' },
        email: 'user@test.com',
        role: 'customer',
        refreshTokenHash: hashToken('new-rotated-token'),
        previousRefreshTokenHash: incomingHash,
        refreshTokenRotatedAt: new Date(),
      };

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(updatedUserDoc as never);

      const req = mockReq({ cookies: { refreshToken: incomingToken } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      // Verify conditional atomic update was called
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: 'user-id-789',
          status: 'active',
          $or: [
            { refreshTokenHash: incomingHash },
            { refreshToken: incomingToken, refreshTokenHash: { $exists: false } },
          ],
        },
        {
          $set: {
            refreshTokenHash: hashToken('new-rotated-token'),
            previousRefreshTokenHash: incomingHash,
            refreshTokenRotatedAt: expect.any(Date),
          },
          $unset: {
            refreshToken: 1,
          },
        },
        { new: true },
      );

      // Verify cookie was updated with the new rotated token
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'new-rotated-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth',
        }),
      );

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
    });

    it('should atomically migrate a legacy plaintext session on next refresh', async () => {
      const legacyToken = 'legacy-plaintext-token-from-db';
      const legacyHash = hashToken(legacyToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'legacy-user-123' } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce('modern-token-after-migration');

      const migratedUserDoc = {
        _id: { toString: () => 'legacy-user-123' },
        email: 'legacy@test.com',
        role: 'customer',
        refreshTokenHash: hashToken('modern-token-after-migration'),
        previousRefreshTokenHash: legacyHash,
        refreshTokenRotatedAt: new Date(),
      };

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(migratedUserDoc as never);

      const req = mockReq({ cookies: { refreshToken: legacyToken } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      // Verify legacy token matched in atomic query and was unset
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: [
            { refreshTokenHash: legacyHash },
            { refreshToken: legacyToken, refreshTokenHash: { $exists: false } },
          ],
        }),
        expect.objectContaining({
          $unset: { refreshToken: 1 },
        }),
        { new: true },
      );

      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'modern-token-after-migration',
        expect.any(Object),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
    });

    it('should succeed on confirmed concurrent grace hit without rotating or issuing a stale cookie', async () => {
      const concurrentToken = 'token-just-rotated';
      const concurrentHash = hashToken(concurrentToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-id-concurrent' } as never);

      // Atomic update fails (matches 0 documents because it was already rotated)
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      // Fallback query finds user rotated 200ms ago (within 2000ms grace period)
      const recentRotationDate = new Date(Date.now() - 200);
      const userDoc = {
        _id: { toString: () => 'user-id-concurrent' },
        email: 'concurrent@test.com',
        role: 'customer',
        status: 'active',
        refreshTokenHash: 'newer-active-hash',
        previousRefreshTokenHash: concurrentHash,
        refreshTokenRotatedAt: recentRotationDate,
      };

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(userDoc),
      } as never);

      const req = mockReq({ cookies: { refreshToken: concurrentToken } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      // Access token issued
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );

      // CRITICAL: Must NOT set a new refresh cookie on grace hit
      expect(res.cookie).not.toHaveBeenCalled();

      // Must NOT update the database again
      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('should handle two overlapping concurrent refresh requests with the same token safely', async () => {
      const sharedToken = 'shared-concurrent-token';
      const sharedHash = hashToken(sharedToken);

      vi.mocked(verifyRefreshToken).mockReturnValue({ userId: 'user-concurrent-overlap' } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce('rotated-token-1').mockReturnValueOnce('rotated-token-2');

      const updatedUserDoc = {
        _id: { toString: () => 'user-concurrent-overlap' },
        email: 'overlap@test.com',
        role: 'customer',
        status: 'active',
        refreshTokenHash: hashToken('rotated-token-1'),
        previousRefreshTokenHash: sharedHash,
        refreshTokenRotatedAt: new Date(),
      };

      // Request 1 wins the atomic conditional update
      // Request 2 gets null from findOneAndUpdate
      vi.mocked(User.findOneAndUpdate)
        .mockResolvedValueOnce(updatedUserDoc as never)
        .mockResolvedValueOnce(null as never);

      // Request 2 falls back to findById and finds previousRefreshTokenHash matches within grace period
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(updatedUserDoc),
      } as never);

      const req1 = mockReq({ cookies: { refreshToken: sharedToken }, requestId: 'req-1' });
      const res1 = mockRes();
      const next1 = vi.fn();

      const req2 = mockReq({ cookies: { refreshToken: sharedToken }, requestId: 'req-2' });
      const res2 = mockRes();
      const next2 = vi.fn();

      // Fire both overlapping requests simultaneously
      await Promise.all([
        refresh(req1, res1, next1),
        refresh(req2, res2, next2),
      ]);

      // Both requests succeed with 200 and access token
      expect(sendSuccess).toHaveBeenCalledTimes(2);
      expect(next1).not.toHaveBeenCalled();
      expect(next2).not.toHaveBeenCalled();

      // Only the winning request (req1) set the new refresh cookie
      expect(res1.cookie).toHaveBeenCalledOnce();
      expect(res1.cookie).toHaveBeenCalledWith('refreshToken', 'rotated-token-1', expect.any(Object));

      // The overlapping grace request (req2) did NOT set any cookie (avoiding race conditions)
      expect(res2.cookie).not.toHaveBeenCalled();
    });

    it('should revoke entire session when previous token is replayed outside grace period', async () => {
      const replayedToken = 'old-expired-grace-token';
      const replayedHash = hashToken(replayedToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-id-replay' } as never);

      // Primary update fails
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      // Rotation happened 5000ms ago (> 2000ms grace period)
      const expiredRotationDate = new Date(Date.now() - 5000);
      const userDoc = {
        _id: 'user-id-replay',
        status: 'active',
        refreshTokenHash: 'active-token-hash',
        previousRefreshTokenHash: replayedHash,
        refreshTokenRotatedAt: expiredRotationDate,
      };

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(userDoc),
      } as never);

      const req = mockReq({ cookies: { refreshToken: replayedToken } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      // Verifies session revocation in database
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-id-replay', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      // Verifies cookie was cleared
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );

      // Verifies request was rejected
      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject arbitrary invalid token without revoking the legitimate current session', async () => {
      const arbitraryToken = 'arbitrary-unrelated-token';

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-id-legit' } as never);

      // Primary update fails
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      // Active user has completely different active and previous hashes
      const userDoc = {
        _id: 'user-id-legit',
        status: 'active',
        refreshTokenHash: hashToken('actual-active-token'),
        previousRefreshTokenHash: hashToken('actual-previous-token'),
        refreshTokenRotatedAt: new Date(),
      };

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(userDoc),
      } as never);

      const req = mockReq({ cookies: { refreshToken: arbitraryToken } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      // Must reject
      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));

      // CRITICAL: Must NOT revoke legitimate session fields
      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('should throw AuthenticationError if user is inactive', async () => {
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: '123' } as never);
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          status: 'suspended',
        }),
      } as never);

      const req = mockReq({ cookies: { refreshToken: 'valid-token' } });
      const res = mockRes();

      await refresh(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });
  });

  // ── 5. Logout ─────────────────────────────────────────────

  describe('logout', () => {
    it('should atomically clear all refresh fields and clear cookie when valid refresh cookie is presented', async () => {
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-id-logout' } as never);

      const req = mockReq({ cookies: { refreshToken: 'active-refresh-token' } });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-id-logout', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth',
          sameSite: env.refreshCookieSameSite,
          secure: env.refreshCookieSecure,
        }),
      );

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should invalidate refresh fields when refresh cookie is absent but valid req.user identity exists', async () => {
      const req = mockReq({
        cookies: {},
        user: { id: 'user-from-req-user', email: 'req@test.com', role: 'customer' } as any,
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-from-req-user', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should invalidate refresh fields when refresh cookie is absent but valid Bearer access token is presented', async () => {
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-from-bearer-token',
        email: 'bearer@test.com',
        role: 'customer',
      } as any);

      const req = mockReq({
        cookies: {},
        headers: { authorization: 'Bearer valid-jwt-access-token' },
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(verifyAccessToken).toHaveBeenCalledWith('valid-jwt-access-token');
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-from-bearer-token', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fallback to valid Bearer access token when refresh cookie is invalid or expired', async () => {
      vi.mocked(verifyRefreshToken).mockImplementationOnce(() => {
        throw new AuthenticationError('Invalid refresh token');
      });
      vi.mocked(verifyAccessToken).mockReturnValueOnce({
        userId: 'user-fallback-bearer',
        email: 'fallback@test.com',
        role: 'customer',
      } as any);

      const req = mockReq({
        cookies: { refreshToken: 'expired-or-invalid-refresh-token' },
        headers: { authorization: 'Bearer valid-access-token' },
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-fallback-bearer', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should never revoke an unrelated user session when refresh cookie is invalid and no valid access token exists', async () => {
      vi.mocked(verifyRefreshToken).mockImplementationOnce(() => {
        throw new AuthenticationError('Invalid refresh token');
      });

      const req = mockReq({
        cookies: { refreshToken: 'invalid-token' },
        body: { userId: 'unrelated-victim-id' },
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      // Must NOT touch the database for an unverified/victim user ID
      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();

      // Must still clear browser cookie
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should not revoke an arbitrary session when request has no trusted identity even if request body contains a userId', async () => {
      const req = mockReq({
        cookies: {},
        body: { userId: 'untrusted-victim-id' },
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should not revoke any session if Bearer access token is invalid or expired and cookie is absent', async () => {
      vi.mocked(verifyAccessToken).mockImplementationOnce(() => {
        throw new AuthenticationError('Invalid or expired access token');
      });

      const req = mockReq({
        cookies: {},
        headers: { authorization: 'Bearer expired-access-token' },
      });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should forward database errors if atomic session invalidation fails', async () => {
      const dbError = new Error('Database connection lost');
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'user-err' } as never);
      vi.mocked(User.findByIdAndUpdate).mockRejectedValueOnce(dbError);

      const req = mockReq({ cookies: { refreshToken: 'valid-refresh-token' } });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(dbError);
    });
  });

  // ── 6. Reset Password ─────────────────────────────────────

  describe('resetPassword', () => {
    it('should atomically update password with 12-round bcrypt hash and unset all reset and refresh session fields when valid token is presented', async () => {
      const rawToken = 'raw-reset-token-xyz-123';
      const expectedTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const newPassword = 'NewSecurePassword123!';

      const updatedDoc = {
        _id: 'user-reset-123',
        email: 'user@test.com',
      };

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(updatedDoc as never);

      const req = mockReq({
        body: { token: rawToken, password: newPassword },
      });
      const res = mockRes();

      await resetPassword(req, res, mockNext);

      // Verify findOneAndUpdate was called with correct atomic filter, update, and options
      expect(User.findOneAndUpdate).toHaveBeenCalledOnce();

      const [filter, update, options] = vi.mocked(User.findOneAndUpdate).mock.calls[0] as [
        Record<string, unknown>,
        Record<string, unknown>,
        Record<string, unknown>,
      ];

      // 1. Filter must verify hashed resetToken and unexpired resetTokenExpiry
      expect(filter).toEqual({
        resetToken: expectedTokenHash,
        resetTokenExpiry: { $gt: expect.any(Date) },
      });
      const expiryFilterDate = (filter.resetTokenExpiry as { $gt: Date }).$gt;
      expect(Math.abs(expiryFilterDate.getTime() - Date.now())).toBeLessThan(5000);

      // 2. Update must unset all reset AND refresh token session fields
      expect(update.$unset).toEqual({
        resetToken: 1,
        resetTokenExpiry: 1,
        refreshToken: 1,
        refreshTokenHash: 1,
        previousRefreshTokenHash: 1,
        refreshTokenRotatedAt: 1,
      });

      // 3. Password must be hashed with 12-round bcrypt (explicitly preserving security without hooks)
      const setFields = update.$set as { password?: string };
      expect(setFields).toBeDefined();
      expect(typeof setFields.password).toBe('string');
      expect(setFields.password).toMatch(/^\$2[aby]\$12\$/);

      const isMatch = await bcrypt.compare(newPassword, setFields.password as string);
      expect(isMatch).toBe(true);

      const isWrongMatch = await bcrypt.compare('WrongPassword999!', setFields.password as string);
      expect(isWrongMatch).toBe(false);

      // 4. Return new document option
      expect(options).toEqual({ new: true });

      // 5. Response contract
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Password has been reset successfully' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    }, 15000);

    it('should throw AuthenticationError if token is invalid, expired, or document not found without reporting success', async () => {
      const rawToken = 'invalid-or-expired-token';
      const expectedTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      // Atomic update finds no matching document
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null);

      const req = mockReq({
        body: { token: rawToken, password: 'NewSecurePassword123!' },
      });
      const res = mockRes();

      await resetPassword(req, res, mockNext);

      // Ensure atomic query was executed with expected hash
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          resetToken: expectedTokenHash,
          resetTokenExpiry: { $gt: expect.any(Date) },
        }),
        expect.any(Object),
        { new: true },
      );

      // Must produce standard AuthenticationError failure response
      expect(sendSuccess).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Invalid or expired password reset token' }),
      );
    }, 15000);

    it('should forward database errors if the atomic update fails', async () => {
      const dbError = new Error('Database connection dropped');
      vi.mocked(User.findOneAndUpdate).mockRejectedValueOnce(dbError);

      const req = mockReq({
        body: { token: 'token-xyz', password: 'NewSecurePassword123!' },
      });
      const res = mockRes();

      await resetPassword(req, res, mockNext);

      expect(sendSuccess).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(dbError);
    }, 15000);
  });

  // ── 7. Forgot Password ────────────────────────────────────

  describe('forgotPassword', () => {
    it('should generate hashed resetToken in database, set expiry, and NEVER log the raw reset token or reset URL', async () => {
      const mockUser = {
        _id: 'user-forgot-123',
        email: 'user@example.com',
        status: 'active',
        resetToken: undefined as string | undefined,
        resetTokenExpiry: undefined as Date | undefined,
        save: vi.fn(),
      };

      vi.mocked(User.findOne).mockResolvedValueOnce(mockUser as never);

      const req = mockReq({ body: { email: 'user@example.com' } });
      const res = mockRes();

      await forgotPassword(req, res, mockNext);

      // Verify token generation and hashing in database
      expect(mockUser.save).toHaveBeenCalledOnce();
      expect(mockUser.resetToken).toBeDefined();
      expect(typeof mockUser.resetToken).toBe('string');
      // Must be a 64-character lowercase hex string (SHA-256)
      expect(mockUser.resetToken).toMatch(/^[0-9a-f]{64}$/);
      expect(mockUser.resetTokenExpiry).toBeInstanceOf(Date);
      expect((mockUser.resetTokenExpiry as Date).getTime()).toBeGreaterThan(Date.now());

      // SECURITY AUDIT ASSERTION: Verify logger is called safely WITHOUT the raw token or URL
      expect(logger.info).toHaveBeenCalledWith(
        { userId: 'user-forgot-123' },
        'Password reset requested',
      );

      // Inspect every call to logger (info, warn, error) to ensure no token leakage
      const allLoggerCalls = [
        ...vi.mocked(logger.info).mock.calls,
        ...vi.mocked(logger.warn).mock.calls,
        ...vi.mocked(logger.error).mock.calls,
      ];

      for (const callArgs of allLoggerCalls) {
        const serialized = JSON.stringify(callArgs);
        // Must never include 'Token:' with a raw credential
        expect(serialized).not.toMatch(/Token:\s*[0-9a-f]+/i);
        // Must not include 'resetToken'
        expect(serialized).not.toContain('resetToken');
        // Must not include any URL containing reset
        expect(serialized).not.toMatch(/https?:\/\/[^\s"']+reset/i);
        // Must not include the stored hash
        if (mockUser.resetToken) {
          expect(serialized).not.toContain(mockUser.resetToken);
        }
      }

      // Verify safe API response contract
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({
          message: 'If an account exists for this email, password reset instructions have been sent.',
        }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return anti-enumeration generic success and log nothing sensitive when user is not found', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null as never);

      const req = mockReq({ body: { email: 'nonexistent@example.com' } });
      const res = mockRes();

      await forgotPassword(req, res, mockNext);

      // Anti-enumeration: exact same response contract
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({
          message: 'If an account exists for this email, password reset instructions have been sent.',
        }),
        200,
        'test-request-id',
      );

      // Logger must NOT log user details or credentials for non-existent account
      expect(logger.info).not.toHaveBeenCalled();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should forward database errors if User.findOne fails', async () => {
      const dbError = new Error('Database query failure');
      vi.mocked(User.findOne).mockRejectedValueOnce(dbError);

      const req = mockReq({ body: { email: 'user@example.com' } });
      const res = mockRes();

      await forgotPassword(req, res, mockNext);

      expect(sendSuccess).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(dbError);
    });
  });

  // ── 8. Current User (me) ──────────────────────────────────

  describe('me', () => {
    it('should throw NotFoundError if user is missing, inactive, or not ACTIVE status', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        status: 'inactive',
      } as never);

      const req = mockReq({ user: { id: '123', email: 'test@test.com', role: 'customer' } });
      const res = mockRes();

      await me(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });
});

