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
    updateOne: vi.fn(),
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

vi.mock('../../../core/email/index.js', () => ({
  EmailDeliveryError: class EmailDeliveryError extends Error {
    public readonly code: string;
    public readonly provider: string;
    public readonly retryable: boolean;
    constructor(
      message: string,
      options: { code?: string; provider: string; retryable?: boolean },
    ) {
      super(message);
      this.name = 'EmailDeliveryError';
      this.code = options.code ?? 'EMAIL_DELIVERY_FAILED';
      this.provider = options.provider;
      this.retryable = options.retryable ?? false;
    }
  },
  emailService: {
    sendPasswordResetEmail: vi.fn().mockResolvedValue({
      provider: 'mock',
      messageId: 'mock-msg-1',
    }),
  },
}));

import { User } from '../../../modules/users/user.model.js';
import { sendSuccess } from '../../../shared/utils/response.js';
import { logger } from '../../../core/logger/index.js';
import { EmailDeliveryError, emailService } from '../../../core/email/index.js';
import {
  register,
  clientRegister,
  login,
  clientLogin,
  adminLogin,
  logout,
  adminLogout,
  clientLogout,
  refresh,
  adminRefresh,
  clientRefresh,
  me,
  forgotPassword,
  resetPassword,
  changePassword,
  buildPasswordResetUrl,
  buildAdminResetUrl,
  hashToken,
  getRefreshTokenCookieOptions,
  ADMIN_REFRESH_COOKIE_NAME,
  CLIENT_REFRESH_COOKIE_NAME,
} from '../auth.service.js';
import {
  verifyRefreshToken,
  generateRefreshToken,
  generateAccessToken,
  verifyAccessToken,
} from '../../../shared/utils/jwt.js';
import {
  ConflictError,
  AuthenticationError,
  AuthorizationError,
  ValidationError,
} from '../../../core/errors/index.js';
import { env } from '../../../config/env.js';
import { SESSION_REFRESH_EXPIRES_SECONDS } from '../auth.service.js';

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

function getSetCookieOptions(res: Response, callIndex = 0): Record<string, unknown> {
  const cookieFn = res.cookie as unknown as { mock: { calls: unknown[][] } };
  return (cookieFn.mock.calls[callIndex]?.[2] ?? {}) as Record<string, unknown>;
}

function getUpdateOneCalls(): Array<[Record<string, unknown>, Record<string, unknown>]> {
  const updateOneFn = User.updateOne as unknown as {
    mock: { calls: Array<[Record<string, unknown>, Record<string, unknown>]> };
  };
  return updateOneFn.mock.calls;
}

const mockNext: NextFunction = vi.fn();

// ── Test suite ───────────────────────────────────────────────

describe('Auth Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(User.findOne).mockReset();
    vi.mocked(User.create).mockReset();
    vi.mocked(User.findById).mockReset();
    vi.mocked(User.findByIdAndUpdate).mockReset();
    vi.mocked(User.findOneAndUpdate).mockReset();
    vi.mocked(User.updateOne).mockReset();
    vi.mocked(User.updateOne).mockResolvedValue({ matchedCount: 1, modifiedCount: 1 } as never);
    vi.mocked(generateAccessToken).mockReturnValue('mock-access-token');
    vi.mocked(generateRefreshToken).mockReturnValue('mock-refresh-token');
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

      // Ensure Client cookie was set with raw token and isolated Client options
      expect(res.cookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/client',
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
        CLIENT_REFRESH_COOKIE_NAME,
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/client',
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

    it('should throw AuthorizationError (403) when internal staff attempts clientLogin', async () => {
      const fakeStaff = {
        _id: { toString: () => 'staff-id-1' },
        email: 'staff@aurevia.com',
        role: 'admin',
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeStaff),
      } as never);

      const req = mockReq({
        body: { email: 'staff@aurevia.com', password: 'Password123' },
      });
      const res = mockRes();

      await clientLogin(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthorizationError));
      expect(fakeStaff.save).not.toHaveBeenCalled();
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it('should create a non-persistent browser-session cookie and capped JWT expiry when rememberMe is false', async () => {
      const fakeUser = {
        _id: { toString: () => 'user-id-session' },
        email: 'session@test.com',
        firstName: 'Sam',
        lastName: 'Lee',
        role: 'admin',
        status: 'active',
        tokenVersion: 3,
        adminRefreshTokenHash: undefined as string | undefined,
        adminRefreshTokenRememberMe: undefined as boolean | undefined,
        adminPreviousRefreshTokenHash: undefined as string | undefined,
        adminRefreshTokenRotatedAt: undefined as Date | undefined,
        refreshTokenRememberMe: undefined as boolean | undefined,
        lastLogin: undefined as Date | undefined,
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'session@test.com', password: 'Password123', rememberMe: false },
      });
      const res = mockRes();

      await adminLogin(req, res, mockNext);

      expect(fakeUser.adminRefreshTokenRememberMe).toBe(false);
      expect(fakeUser.refreshTokenRememberMe).toBeUndefined();
      expect(generateAccessToken).toHaveBeenCalledWith({
        userId: 'user-id-session',
        email: 'session@test.com',
        role: 'admin',
        portal: 'admin',
        tokenVersion: 3,
      });
      expect(generateRefreshToken).toHaveBeenCalledWith(
        { userId: 'user-id-session', portal: 'admin', tokenVersion: 3, rememberMe: false },
        Math.min(env.jwtRefreshExpiresIn, SESSION_REFRESH_EXPIRES_SECONDS),
      );

      expect(res.cookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        'mock-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/admin',
        }),
      );
      const cookieArgs = getSetCookieOptions(res);
      expect(cookieArgs.httpOnly).toBe(true);
      expect(cookieArgs.maxAge).toBeUndefined();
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

    it('should perform atomic rotation when presenting a valid Client hashed token', async () => {
      const incomingToken = 'valid-active-refresh-token';
      const incomingHash = hashToken(incomingToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-id-789',
        portal: 'client',
      } as never);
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

      const req = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: incomingToken } });
      const res = mockRes();

      await clientRefresh(req, res, mockNext);

      // Verify conditional atomic update was called
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: 'user-id-789',
          status: 'active',
          role: 'customer',
          $and: [
            { $or: [{ tokenVersion: 0 }, { tokenVersion: { $exists: false } }] },
            {
              $or: [
                { refreshTokenHash: incomingHash },
                { refreshToken: incomingToken, refreshTokenHash: { $exists: false } },
              ],
            },
          ],
        },
        {
          $set: {
            refreshTokenHash: hashToken('new-rotated-token'),
            refreshTokenRememberMe: false,
            previousRefreshTokenHash: incomingHash,
            refreshTokenRotatedAt: expect.any(Date),
          },
          $unset: {
            refreshToken: 1,
          },
        },
        { new: true },
      );

      // Verify cookie was updated with the new rotated Client token
      expect(res.cookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        'new-rotated-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/client',
        }),
      );

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
    });

    it('should keep rememberMe=false as a non-persistent session cookie and capped expiry across multiple Admin refresh rotations', async () => {
      const token0 = 'session-token-0';
      const token1 = 'session-token-1';
      const token2 = 'session-token-2';

      // Rotation 1
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-session-rot',
        portal: 'admin',
        tokenVersion: 1,
        rememberMe: false,
      } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce(token1);
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce({
        _id: { toString: () => 'user-session-rot' },
        email: 'admin@aurevia.com',
        role: 'admin',
        tokenVersion: 1,
        adminRefreshTokenRememberMe: false,
      } as never);

      const res1 = mockRes();
      await adminRefresh(mockReq({ cookies: { [ADMIN_REFRESH_COOKIE_NAME]: token0 } }), res1, mockNext);

      expect(generateRefreshToken).toHaveBeenLastCalledWith(
        { userId: 'user-session-rot', portal: 'admin', tokenVersion: 1, rememberMe: false },
        Math.min(env.jwtRefreshExpiresIn, SESSION_REFRESH_EXPIRES_SECONDS),
      );
      const cookieOpts1 = getSetCookieOptions(res1);
      expect(cookieOpts1.maxAge).toBeUndefined();

      // Rotation 2
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-session-rot',
        portal: 'admin',
        tokenVersion: 1,
        rememberMe: false,
      } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce(token2);
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce({
        _id: { toString: () => 'user-session-rot' },
        email: 'admin@aurevia.com',
        role: 'admin',
        tokenVersion: 1,
        adminRefreshTokenRememberMe: false,
      } as never);

      const res2 = mockRes();
      await adminRefresh(mockReq({ cookies: { [ADMIN_REFRESH_COOKIE_NAME]: token1 } }), res2, mockNext);

      expect(generateRefreshToken).toHaveBeenLastCalledWith(
        { userId: 'user-session-rot', portal: 'admin', tokenVersion: 1, rememberMe: false },
        Math.min(env.jwtRefreshExpiresIn, SESSION_REFRESH_EXPIRES_SECONDS),
      );
      const cookieOpts2 = getSetCookieOptions(res2);
      expect(cookieOpts2.maxAge).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should preserve rememberMe=true persistent lifetime and 7-day cookie across refresh rotations', async () => {
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-persist-rot',
        portal: 'admin',
        tokenVersion: 0,
        rememberMe: true,
      } as never);
      vi.mocked(generateRefreshToken).mockReturnValueOnce('persisted-rotated-token');
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce({
        _id: { toString: () => 'user-persist-rot' },
        email: 'admin@aurevia.com',
        role: 'super_admin',
        tokenVersion: 0,
        adminRefreshTokenRememberMe: true,
      } as never);

      const res = mockRes();
      await adminRefresh(
        mockReq({ cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'persisted-initial-token' } }),
        res,
        mockNext,
      );

      expect(generateRefreshToken).toHaveBeenCalledWith(
        { userId: 'user-persist-rot', portal: 'admin', tokenVersion: 0, rememberMe: true },
        env.jwtRefreshExpiresIn,
      );
      expect(res.cookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        'persisted-rotated-token',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/admin',
          maxAge: env.jwtRefreshExpiresIn * 1000,
        }),
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject refresh when presented tokenVersion does not match current DB tokenVersion', async () => {
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-revoked-ver',
        portal: 'client',
        tokenVersion: 0,
        rememberMe: true,
      } as never);
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'user-revoked-ver',
          role: 'customer',
          status: 'active',
          tokenVersion: 1,
          previousRefreshTokenHash: hashToken('old-token-from-v0'),
          refreshTokenRotatedAt: new Date(),
        }),
      } as never);

      const res = mockRes();
      await clientRefresh(
        mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: 'old-token-from-v0' } }),
        res,
        mockNext,
      );

      expect(sendSuccess).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should atomically migrate a legacy plaintext session on next refresh and expire legacy cookie', async () => {
      const legacyToken = 'legacy-plaintext-token-from-db';
      const legacyHash = hashToken(legacyToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({ userId: 'legacy-user-123' } as never);
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'legacy-user-123',
          role: 'customer',
          status: 'active',
        }),
      } as never);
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

      // Verify legacy token matched in atomic query and was unset (and never promoted to persistent cookie)
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          $and: expect.arrayContaining([
            {
              $or: [
                { refreshTokenHash: legacyHash },
                { refreshToken: legacyToken, refreshTokenHash: { $exists: false } },
              ],
            },
          ]),
        }),
        expect.objectContaining({
          $unset: { refreshToken: 1 },
        }),
        { new: true },
      );

      const legacyCookieOpts = getSetCookieOptions(res);
      expect(legacyCookieOpts.maxAge).toBeUndefined();

      expect(res.cookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        'modern-token-after-migration',
        expect.objectContaining({ path: '/api/v1/auth/client' }),
      );
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ path: '/api/v1/auth' }),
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

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-id-concurrent',
        portal: 'client',
      } as never);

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

      const req = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: concurrentToken } });
      const res = mockRes();

      await clientRefresh(req, res, mockNext);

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

      vi.mocked(verifyRefreshToken).mockReturnValue({
        userId: 'user-concurrent-overlap',
        portal: 'client',
      } as never);
      vi.mocked(generateRefreshToken)
        .mockReturnValueOnce('rotated-token-1')
        .mockReturnValueOnce('rotated-token-2');

      const updatedUserDoc = {
        _id: { toString: () => 'user-concurrent-overlap' },
        email: 'overlap@test.com',
        role: 'customer',
        status: 'active',
        refreshTokenHash: hashToken('rotated-token-1'),
        previousRefreshTokenHash: sharedHash,
        refreshTokenRotatedAt: new Date(),
      };

      vi.mocked(User.findOneAndUpdate)
        .mockResolvedValueOnce(updatedUserDoc as never)
        .mockResolvedValueOnce(null as never);

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(updatedUserDoc),
      } as never);

      const req1 = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: sharedToken }, requestId: 'req-1' });
      const res1 = mockRes();
      const next1 = vi.fn();

      const req2 = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: sharedToken }, requestId: 'req-2' });
      const res2 = mockRes();
      const next2 = vi.fn();

      await Promise.all([
        clientRefresh(req1, res1, next1),
        clientRefresh(req2, res2, next2),
      ]);

      expect(sendSuccess).toHaveBeenCalledTimes(2);
      expect(next1).not.toHaveBeenCalled();
      expect(next2).not.toHaveBeenCalled();

      expect(res1.cookie).toHaveBeenCalledOnce();
      expect(res1.cookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        'rotated-token-1',
        expect.any(Object),
      );
      expect(res2.cookie).not.toHaveBeenCalled();
    });

    it('should revoke entire Client session when previous token is replayed outside grace period', async () => {
      const replayedToken = 'old-expired-grace-token';
      const replayedHash = hashToken(replayedToken);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-id-replay',
        portal: 'client',
      } as never);

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      const expiredRotationDate = new Date(Date.now() - 5000);
      const userDoc = {
        _id: 'user-id-replay',
        role: 'customer',
        status: 'active',
        refreshTokenHash: 'active-token-hash',
        previousRefreshTokenHash: replayedHash,
        refreshTokenRotatedAt: expiredRotationDate,
      };

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(userDoc),
      } as never);

      const req = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: replayedToken } });
      const res = mockRes();

      await clientRefresh(req, res, mockNext);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user-id-replay', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
          refreshTokenRememberMe: 1,
        },
      });

      expect(res.clearCookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth/client' }),
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject arbitrary invalid token without revoking the legitimate current session', async () => {
      const arbitraryToken = 'arbitrary-unrelated-token';

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'user-id-legit',
        portal: 'client',
      } as never);

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      const userDoc = {
        _id: 'user-id-legit',
        role: 'customer',
        status: 'active',
        refreshTokenHash: hashToken('actual-active-token'),
        previousRefreshTokenHash: hashToken('actual-previous-token'),
        refreshTokenRotatedAt: new Date(),
      };

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(userDoc),
      } as never);

      const req = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: arbitraryToken } });
      const res = mockRes();

      await clientRefresh(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('should throw AuthenticationError if user is inactive', async () => {
      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: '123',
        portal: 'client',
      } as never);
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null as never);

      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          role: 'customer',
          status: 'suspended',
        }),
      } as never);

      const req = mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: 'valid-token' } });
      const res = mockRes();

      await clientRefresh(req, res, mockNext);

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
          refreshTokenRememberMe: 1,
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
          refreshTokenRememberMe: 1,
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
          refreshTokenRememberMe: 1,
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
          refreshTokenRememberMe: 1,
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

    it('isolates adminLogout and clientLogout DB unset and cookie clearing strictly by portal', async () => {
      expect(clientRegister).toBe(register);

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'admin-only-1',
        portal: 'admin',
      } as never);
      const adminRes = mockRes();
      await adminLogout(
        mockReq({ cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'admin-tok' } }),
        adminRes,
        mockNext,
      );
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('admin-only-1', {
        $unset: {
          adminRefreshTokenHash: 1,
          adminPreviousRefreshTokenHash: 1,
          adminRefreshTokenRotatedAt: 1,
          adminRefreshTokenRememberMe: 1,
        },
      });
      expect(adminRes.clearCookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        expect.objectContaining({ path: '/api/v1/auth/admin' }),
      );
      expect(adminRes.clearCookie).not.toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        expect.anything(),
      );

      vi.mocked(verifyRefreshToken).mockReturnValueOnce({
        userId: 'client-only-1',
        portal: 'client',
      } as never);
      const clientRes = mockRes();
      await clientLogout(
        mockReq({ cookies: { [CLIENT_REFRESH_COOKIE_NAME]: 'client-tok' } }),
        clientRes,
        mockNext,
      );
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith('client-only-1', {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
          refreshTokenRememberMe: 1,
        },
      });
      expect(clientRes.clearCookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        expect.objectContaining({ path: '/api/v1/auth/client' }),
      );
      expect(clientRes.clearCookie).not.toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        expect.anything(),
      );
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

      // 1. Filter must verify hashed resetToken, unexpired resetTokenExpiry, and ACTIVE status
      expect(filter).toEqual({
        resetToken: expectedTokenHash,
        resetTokenExpiry: { $gt: expect.any(Date) },
        status: 'active',
      });
      const expiryFilterDate = (filter.resetTokenExpiry as { $gt: Date }).$gt;
      expect(Math.abs(expiryFilterDate.getTime() - Date.now())).toBeLessThan(5000);

      // 2. Update must increment tokenVersion and unset all reset AND both portal refresh fields
      expect(update.$inc).toEqual({ tokenVersion: 1 });
      expect(update.$unset).toEqual({
        resetToken: 1,
        resetTokenExpiry: 1,
        refreshToken: 1,
        refreshTokenHash: 1,
        previousRefreshTokenHash: 1,
        refreshTokenRotatedAt: 1,
        refreshTokenRememberMe: 1,
        adminRefreshTokenHash: 1,
        adminPreviousRefreshTokenHash: 1,
        adminRefreshTokenRotatedAt: 1,
        adminRefreshTokenRememberMe: 1,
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

      // 5. Response contract must NOT issue accessToken or refresh cookie (no silent login)
      expect(res.cookie).not.toHaveBeenCalled();
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        { message: 'Password has been reset successfully' },
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    }, 15000);

    it('should reject suspended or inactive accounts even when presenting a valid unexpired reset token', async () => {
      const rawToken = 'valid-token-for-suspended-user';
      const expectedTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      // Query filters status: 'active', so suspended/inactive documents never match
      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce(null);

      const req = mockReq({
        body: { token: rawToken, password: 'NewSecurePassword123!' },
      });
      const res = mockRes();

      await resetPassword(req, res, mockNext);

      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          resetToken: expectedTokenHash,
          status: 'active',
        }),
        expect.any(Object),
        { new: true },
      );
      expect(res.cookie).not.toHaveBeenCalled();
      expect(sendSuccess).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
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

      // Ensure atomic query was executed with expected hash and active status
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          resetToken: expectedTokenHash,
          resetTokenExpiry: { $gt: expect.any(Date) },
          status: 'active',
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
    it('should atomically persist hashed resetToken with active status check, dispatch email asynchronously, and NEVER log raw tokens, emails, or reset URLs', async () => {
      const mockUser = {
        _id: 'user-forgot-123',
        email: 'user@example.com',
        firstName: 'Asha',
        status: 'active',
        save: vi.fn(),
      };

      vi.mocked(User.findOne).mockResolvedValueOnce(mockUser as never);

      const req = mockReq({ body: { email: 'user@example.com' } });
      const res = mockRes();

      await forgotPassword(req, res, mockNext);

      // Verify atomic conditional persistence (no whole-document save())
      expect(mockUser.save).not.toHaveBeenCalled();
      expect(User.updateOne).toHaveBeenCalledOnce();
      const [filter, update] = getUpdateOneCalls()[0] as [
        Record<string, unknown>,
        { $set?: { resetToken?: string; resetTokenExpiry?: Date } },
      ];
      expect(filter).toEqual({ _id: 'user-forgot-123', status: 'active' });
      const storedHash = update.$set?.resetToken;
      expect(typeof storedHash).toBe('string');
      expect(storedHash).toMatch(/^[0-9a-f]{64}$/);
      expect(update.$set?.resetTokenExpiry).toBeInstanceOf(Date);
      expect((update.$set?.resetTokenExpiry as Date).getTime()).toBeGreaterThan(Date.now());

      // Verify email dispatch completed asynchronously with Admin reset URL matching stored SHA-256 hash
      await vi.waitFor(() => {
        expect(logger.info).toHaveBeenCalledWith(
          { userId: 'user-forgot-123' },
          'Password reset requested',
        );
      });

      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledOnce();
      const emailCall = vi.mocked(emailService.sendPasswordResetEmail).mock.calls[0]?.[0];
      expect(emailCall?.to).toBe('user@example.com');
      expect(emailCall?.recipientName).toBe('Asha');
      expect(emailCall?.expiresInMinutes).toBe(env.passwordResetExpiresMinutes);
      expect(emailCall?.portal).toBe('admin');
      expect(emailCall?.resetUrl.startsWith(`${env.adminAppUrl}/reset-password?token=`)).toBe(true);
      const sentToken = new URL(emailCall!.resetUrl).searchParams.get('token');
      expect(sentToken).toMatch(/^[0-9a-f]{64}$/);
      expect(hashToken(sentToken!)).toBe(storedHash);

      // Inspect every call to logger (info, warn, error) to ensure no token, email, or URL leakage
      const allLoggerCalls = [
        ...vi.mocked(logger.info).mock.calls,
        ...vi.mocked(logger.warn).mock.calls,
        ...vi.mocked(logger.error).mock.calls,
      ];

      for (const callArgs of allLoggerCalls) {
        const serialized = JSON.stringify(callArgs);
        expect(serialized).not.toMatch(/Token:\s*[0-9a-f]+/i);
        expect(serialized).not.toContain('resetToken');
        expect(serialized).not.toContain('user@example.com');
        expect(serialized).not.toMatch(/https?:\/\/[^\s"']+reset/i);
        if (storedHash) {
          expect(serialized).not.toContain(storedHash);
        }
      }

      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        {
          message:
            'If an account exists for this email, password reset instructions have been sent.',
        },
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return equivalent generic 200 across unknown, inactive/concurrently deactivated, active, and email-failed requests', async () => {
      const expectedPayload = {
        message: 'If an account exists for this email, password reset instructions have been sent.',
      };

      // 1. Unknown / inactive user (findOne returns null)
      vi.mocked(User.findOne).mockResolvedValueOnce(null as never);
      const resUnknown = mockRes();
      await forgotPassword(mockReq({ body: { email: 'nonexistent@example.com' } }), resUnknown, mockNext);
      expect(sendSuccess).toHaveBeenLastCalledWith(resUnknown, expectedPayload, 200, 'test-request-id');

      // 2. Race where user becomes inactive before updateOne matches (matchedCount = 0)
      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'user-race-inactive',
        email: 'inactive@example.com',
        status: 'active',
      } as never);
      vi.mocked(User.updateOne).mockResolvedValueOnce({ matchedCount: 0, modifiedCount: 0 } as never);
      const resInactive = mockRes();
      await forgotPassword(mockReq({ body: { email: 'inactive@example.com' } }), resInactive, mockNext);
      expect(sendSuccess).toHaveBeenLastCalledWith(resInactive, expectedPayload, 200, 'test-request-id');
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();

      // 3. Active user
      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'user-active-eq',
        email: 'active@example.com',
        firstName: 'Asha',
        status: 'active',
      } as never);
      vi.mocked(User.updateOne).mockResolvedValue({ matchedCount: 1, modifiedCount: 1 } as never);
      const resActive = mockRes();
      await forgotPassword(mockReq({ body: { email: 'active@example.com' } }), resActive, mockNext);
      expect(sendSuccess).toHaveBeenLastCalledWith(resActive, expectedPayload, 200, 'test-request-id');

      // 4. Email delivery failure
      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'user-fail-eq',
        email: 'fail@example.com',
        firstName: 'Ravi',
        status: 'active',
      } as never);
      vi.mocked(emailService.sendPasswordResetEmail).mockRejectedValueOnce(
        new EmailDeliveryError('Down', { code: 'EMAIL_PROVIDER_UNAVAILABLE', provider: 'resend' }),
      );
      const resFail = mockRes();
      await forgotPassword(mockReq({ body: { email: 'fail@example.com' } }), resFail, mockNext);
      expect(sendSuccess).toHaveBeenLastCalledWith(resFail, expectedPayload, 200, 'test-request-id');

      await vi.waitFor(() => {
        expect(logger.error).toHaveBeenCalledWith(
          { userId: 'user-fail-eq', errorCode: 'EMAIL_PROVIDER_UNAVAILABLE' },
          'Password reset email delivery failed',
        );
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should perform conditional rollback matching exact hashed token so a failed earlier request cannot clobber a newer token (Test A)', async () => {
      const dbRecord: {
        _id: string;
        status: string;
        resetToken?: string;
        resetTokenExpiry?: Date;
      } = {
        _id: 'user-concurrent-race',
        status: 'active',
      };

      vi.mocked(User.findOne).mockResolvedValue({
        _id: dbRecord._id,
        email: 'race@example.com',
        firstName: 'Tara',
        status: 'active',
      } as never);

      vi.mocked(User.updateOne).mockImplementation(
        (async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
          if (update.$set) {
            if (filter._id === dbRecord._id && filter.status === dbRecord.status) {
              const setObj = update.$set as { resetToken: string; resetTokenExpiry: Date };
              dbRecord.resetToken = setObj.resetToken;
              dbRecord.resetTokenExpiry = setObj.resetTokenExpiry;
              return { matchedCount: 1, modifiedCount: 1 };
            }
            return { matchedCount: 0, modifiedCount: 0 };
          }

          if (update.$unset) {
            if (filter._id === dbRecord._id && filter.resetToken === dbRecord.resetToken) {
              delete dbRecord.resetToken;
              delete dbRecord.resetTokenExpiry;
              return { matchedCount: 1, modifiedCount: 1 };
            }
            return { matchedCount: 0, modifiedCount: 0 };
          }

          return { matchedCount: 0, modifiedCount: 0 };
        }) as never,
      );

      let rejectFirstEmail!: (err: unknown) => void;
      vi.mocked(emailService.sendPasswordResetEmail)
        .mockImplementationOnce(
          () =>
            new Promise((_resolve, reject) => {
              rejectFirstEmail = reject;
            }),
        )
        .mockResolvedValueOnce({ provider: 'mock', messageId: 'msg-b-success' });

      // Request A persists hashA and starts Email A (still pending)
      await forgotPassword(mockReq({ body: { email: 'race@example.com' } }), mockRes(), mockNext);
      const hashA = dbRecord.resetToken!;
      expect(hashA).toMatch(/^[0-9a-f]{64}$/);

      // Request B persists hashB and succeeds with Email B
      await forgotPassword(mockReq({ body: { email: 'race@example.com' } }), mockRes(), mockNext);
      const hashB = dbRecord.resetToken!;
      expect(hashB).toMatch(/^[0-9a-f]{64}$/);
      expect(hashB).not.toBe(hashA);

      await vi.waitFor(() => {
        expect(logger.info).toHaveBeenCalledWith(
          { userId: dbRecord._id },
          'Password reset requested',
        );
      });

      // Now Request A's delayed email delivery fails
      rejectFirstEmail(
        new EmailDeliveryError('Delayed failure', {
          code: 'EMAIL_PROVIDER_REJECTED',
          provider: 'resend',
        }),
      );

      await vi.waitFor(() => {
        expect(logger.error).toHaveBeenCalledWith(
          { userId: dbRecord._id, errorCode: 'EMAIL_PROVIDER_REJECTED' },
          'Password reset email delivery failed',
        );
      });

      // Request A rollback MUST match { _id, resetToken: hashA } with $unset only, leaving hashB untouched
      const rollbackCall = getUpdateOneCalls().find(([, upd]) => Boolean(upd.$unset));
      expect(rollbackCall).toBeDefined();
      expect(rollbackCall![0]).toEqual({ _id: dbRecord._id, resetToken: hashA });
      expect(rollbackCall![1]).toEqual({
        $unset: { resetToken: 1, resetTokenExpiry: 1 },
      });
      expect(dbRecord.resetToken).toBe(hashB);
      expect(dbRecord.resetTokenExpiry).toBeInstanceOf(Date);
    });

    it('should return generic 200 without waiting for a slow email provider on success (Test B)', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'user-slow-email-ok',
        email: 'slow@example.com',
        firstName: 'Dev',
        status: 'active',
      } as never);

      let settled = false;
      let resolveSlowEmail!: (val: { provider: string; messageId: string }) => void;
      vi.mocked(emailService.sendPasswordResetEmail).mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSlowEmail = (val) => {
              settled = true;
              resolve(val);
            };
          }),
      );

      const res = mockRes();
      await forgotPassword(mockReq({ body: { email: 'slow@example.com' } }), res, mockNext);

      // Response already sent while email delivery promise is still pending
      expect(settled).toBe(false);
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        {
          message:
            'If an account exists for this email, password reset instructions have been sent.',
        },
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();

      resolveSlowEmail({ provider: 'mock', messageId: 'slow-msg-1' });
      await vi.waitFor(() => {
        expect(logger.info).toHaveBeenCalledWith(
          { userId: 'user-slow-email-ok' },
          'Password reset requested',
        );
      });
    });

    it('should return generic 200 immediately when delayed email delivery fails and handle rejection without leaking secrets (Test C)', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'user-slow-email-fail',
        email: 'fail-async@example.com',
        firstName: 'Ravi',
        status: 'active',
      } as never);

      let rejectSlowEmail!: (err: unknown) => void;
      let rejectedYet = false;
      vi.mocked(emailService.sendPasswordResetEmail).mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectSlowEmail = (err) => {
              rejectedYet = true;
              reject(err);
            };
          }),
      );

      const res = mockRes();
      await forgotPassword(mockReq({ body: { email: 'fail-async@example.com' } }), res, mockNext);

      // Generic HTTP 200 sent before provider rejects
      expect(rejectedYet).toBe(false);
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        {
          message:
            'If an account exists for this email, password reset instructions have been sent.',
        },
        200,
        'test-request-id',
      );

      const persistCall = getUpdateOneCalls()[0]?.[1] as {
        $set?: { resetToken?: string };
      };
      const persistedHash = persistCall.$set!.resetToken!;

      rejectSlowEmail(
        new EmailDeliveryError('Provider timeout', {
          code: 'EMAIL_PROVIDER_UNAVAILABLE',
          provider: 'resend',
          retryable: true,
        }),
      );

      await vi.waitFor(() => {
        expect(logger.error).toHaveBeenCalledWith(
          { userId: 'user-slow-email-fail', errorCode: 'EMAIL_PROVIDER_UNAVAILABLE' },
          'Password reset email delivery failed',
        );
      });

      expect(User.updateOne).toHaveBeenCalledWith(
        { _id: 'user-slow-email-fail', resetToken: persistedHash },
        { $unset: { resetToken: 1, resetTokenExpiry: 1 } },
      );

      const errorLogSerialized = JSON.stringify(vi.mocked(logger.error).mock.calls);
      expect(errorLogSerialized).not.toContain('fail-async@example.com');
      expect(errorLogSerialized).not.toContain(persistedHash);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should build portal-specific reset URLs for admin (default) and client portals without trusting request headers', async () => {
      expect(buildAdminResetUrl('tok-123')).toBe(`${env.adminAppUrl}/reset-password?token=tok-123`);
      expect(buildPasswordResetUrl('tok-123')).toBe(
        `${env.adminAppUrl}/reset-password?token=tok-123`,
      );
      expect(buildPasswordResetUrl('tok-123', 'client')).toBe(
        `${env.clientAppUrl}/auth/reset-password?token=tok-123`,
      );

      vi.mocked(User.findOne).mockResolvedValueOnce({
        _id: 'customer-forgot-1',
        email: 'guest@example.com',
        firstName: 'Eleanor',
        status: 'active',
      } as never);

      const req = mockReq({
        body: { email: 'guest@example.com', portal: 'client' },
        headers: { origin: 'https://evil-attacker.example.com', host: 'evil.example.com' },
      });
      const res = mockRes();

      await forgotPassword(req, res, mockNext);

      await vi.waitFor(() => {
        expect(emailService.sendPasswordResetEmail).toHaveBeenCalledOnce();
      });

      const emailArgs = vi.mocked(emailService.sendPasswordResetEmail).mock.calls[0]?.[0];
      expect(emailArgs?.portal).toBe('client');
      expect(emailArgs?.resetUrl.startsWith(`${env.clientAppUrl}/auth/reset-password?token=`)).toBe(
        true,
      );
      expect(emailArgs?.resetUrl).not.toContain('evil-attacker');
    });

    it('should reject concurrent reset attempts atomically (single-use reset token)', async () => {
      vi.mocked(User.findOneAndUpdate)
        .mockResolvedValueOnce({ _id: 'user-concurrent-reset' } as never)
        .mockResolvedValueOnce(null as never);

      const req1 = mockReq({ body: { token: 'single-use-token', password: 'StrongPassword123!' } });
      const res1 = mockRes();
      const next1 = vi.fn();

      const req2 = mockReq({ body: { token: 'single-use-token', password: 'StrongPassword123!' } });
      const res2 = mockRes();
      const next2 = vi.fn();

      await Promise.all([resetPassword(req1, res1, next1), resetPassword(req2, res2, next2)]);

      expect(next1).not.toHaveBeenCalled();
      expect(next2).toHaveBeenCalledWith(expect.any(AuthenticationError));
    }, 15000);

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

  // ── 9. Authenticated Change Password ──────────────────────

  describe('changePassword', () => {
    it('should reject unauthenticated callers', async () => {
      const req = mockReq({
        body: { currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject suspended or inactive staff accounts', async () => {
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'staff-1',
          role: 'admin',
          status: 'suspended',
        }),
      } as never);

      const req = mockReq({
        user: { id: 'staff-1', email: 'staff@aurevia.com', role: 'admin' },
        body: { currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
      expect(User.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('should reject non-internal roles (customer) with AuthorizationError', async () => {
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'cust-1',
          role: 'customer',
          status: 'active',
        }),
      } as never);

      const req = mockReq({
        user: { id: 'cust-1', email: 'cust@example.com', role: 'customer' },
        body: { currentPassword: 'OldPassword123!', newPassword: 'NewPassword123!' },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it('should reject incorrect current password with AuthenticationError', async () => {
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'admin-1',
          role: 'admin',
          status: 'active',
          comparePassword: vi.fn().mockResolvedValueOnce(false),
        }),
      } as never);

      const req = mockReq({
        user: { id: 'admin-1', email: 'admin@aurevia.com', role: 'admin' },
        body: { currentPassword: 'WrongPassword123!', newPassword: 'NewPassword123!' },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AuthenticationError));
      expect(User.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('should reject reusing the current password with ValidationError', async () => {
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'admin-1',
          role: 'admin',
          status: 'active',
          comparePassword: vi.fn().mockResolvedValue(true),
        }),
      } as never);

      const req = mockReq({
        user: { id: 'admin-1', email: 'admin@aurevia.com', role: 'admin' },
        body: { currentPassword: 'SamePassword123!', newPassword: 'SamePassword123!' },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
      expect(User.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('should update bcrypt 12 password, increment tokenVersion, clear sessions/cookies, and require re-authentication', async () => {
      const newPassword = 'BrandNewPassword123!';
      vi.mocked(User.findById).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce({
          _id: 'admin-1',
          role: 'super_admin',
          status: 'active',
          comparePassword: vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
        }),
      } as never);

      vi.mocked(User.findOneAndUpdate).mockResolvedValueOnce({
        _id: 'admin-1',
        tokenVersion: 2,
      } as never);

      const req = mockReq({
        user: { id: 'admin-1', email: 'sa@aurevia.com', role: 'super_admin' },
        body: { currentPassword: 'OldPassword123!', newPassword },
      });
      const res = mockRes();

      await changePassword(req, res, mockNext);

      expect(User.findOneAndUpdate).toHaveBeenCalledOnce();
      const [filter, update] = vi.mocked(User.findOneAndUpdate).mock.calls[0] as [
        Record<string, unknown>,
        Record<string, unknown>,
      ];
      expect(filter).toEqual({ _id: 'admin-1', status: 'active' });
      expect(update.$inc).toEqual({ tokenVersion: 1 });
      expect(update.$unset).toEqual({
        resetToken: 1,
        resetTokenExpiry: 1,
        refreshToken: 1,
        refreshTokenHash: 1,
        previousRefreshTokenHash: 1,
        refreshTokenRotatedAt: 1,
        refreshTokenRememberMe: 1,
        adminRefreshTokenHash: 1,
        adminPreviousRefreshTokenHash: 1,
        adminRefreshTokenRotatedAt: 1,
        adminRefreshTokenRememberMe: 1,
      });

      const hashed = (update.$set as { password: string }).password;
      expect(hashed).toMatch(/^\$2[aby]\$12\$/);
      expect(await bcrypt.compare(newPassword, hashed)).toBe(true);

      expect(res.clearCookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth/admin' }),
      );
      expect(res.clearCookie).toHaveBeenCalledWith(
        CLIENT_REFRESH_COOKIE_NAME,
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth/client' }),
      );
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
      );
      expect(res.cookie).not.toHaveBeenCalled();
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        {
          message: 'Password updated successfully. Please sign in again with your new password.',
          requiresReauth: true,
        },
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    }, 15000);
  });
});

