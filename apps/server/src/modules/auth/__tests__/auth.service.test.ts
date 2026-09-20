/**
 * Auth Service — Unit Tests
 *
 * These tests validate the auth service business logic
 * without hitting a real database (mocked with vi.mock).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';

// ── Mock modules BEFORE importing the module under test ─────
vi.mock('../../../modules/users/user.model.js', () => ({
  User: {
    findOne: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  },
}));

vi.mock('../../../shared/utils/jwt.js', () => ({
  generateAccessToken: vi.fn(() => 'mock-access-token'),
  generateRefreshToken: vi.fn(() => 'mock-refresh-token'),
  verifyRefreshToken: vi.fn(),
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
import { register, login, logout } from '../auth.service.js';
import { ConflictError, AuthenticationError } from '../../../core/errors/index.js';

// ── Test helpers ─────────────────────────────────────────────

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    cookies: {},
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

  // ── register ──────────────────────────────────────────────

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

    it('should create user and send tokens on successful registration', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null);

      const fakeUser = {
        _id: { toString: () => 'user-id-123' },
        email: 'new@test.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'customer',
        refreshToken: undefined as string | undefined,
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
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'mock-refresh-token',
        expect.objectContaining({ httpOnly: true }),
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

  // ── login ─────────────────────────────────────────────────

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

    it('should authenticate and return tokens on valid credentials', async () => {
      const fakeUser = {
        _id: { toString: () => 'user-id-456' },
        email: 'user@test.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'customer',
        refreshToken: undefined as string | undefined,
        lastLogin: undefined as Date | undefined,
        isActive: true,
        comparePassword: vi.fn().mockResolvedValueOnce(true),
        save: vi.fn(),
      };
      vi.mocked(User.findOne).mockReturnValueOnce({
        select: vi.fn().mockResolvedValueOnce(fakeUser),
      } as never);

      const req = mockReq({
        body: { email: 'user@test.com', password: 'Password123' },
      });
      const res = mockRes();

      await login(req, res, mockNext);

      expect(fakeUser.save).toHaveBeenCalledOnce();
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ accessToken: 'mock-access-token' }),
        200,
        'test-request-id',
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  // ── logout ────────────────────────────────────────────────

  describe('logout', () => {
    it('should clear the refresh token cookie', async () => {
      const req = mockReq({ cookies: {} });
      const res = mockRes();

      await logout(req, res, mockNext);

      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true }),
      );
      expect(sendSuccess).toHaveBeenCalledWith(
        res,
        expect.objectContaining({ message: 'Logged out successfully' }),
        200,
        'test-request-id',
      );
    });
  });
});
