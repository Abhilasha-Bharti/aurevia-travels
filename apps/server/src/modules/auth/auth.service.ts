import type { Request, Response, NextFunction } from 'express';
import { User, type IUserDocument } from '../users/user.model.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../../shared/utils/jwt.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  AuthenticationError,
  ConflictError,
  NotFoundError,
} from '../../core/errors/index.js';
import { logger } from '../../core/logger/index.js';
import type { UserRoleType } from '@aurevia/shared-types';

/**
 * Auth service — handles registration, login, token refresh, and logout.
 * This is the minimal auth foundation for Phase 1.
 */

// ─── Helpers ───────────────────────────────────────────────

function buildAuthResponse(user: IUserDocument, accessToken: string) {
  return {
    user: {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    accessToken,
  };
}

function setRefreshTokenCookie(res: Response, refreshToken: string): void {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/v1/auth',
  });
}

// ─── Register ──────────────────────────────────────────────

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password, firstName, lastName, phone } = req.body;

    // Check for existing user
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    // Create user (password hashed by pre-save hook)
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
      phone,
    });

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role as UserRoleType,
    });
    const refreshToken = generateRefreshToken({ userId: user._id.toString() });

    // Store hashed refresh token
    user.refreshToken = refreshToken;
    await user.save();

    // Set cookie
    setRefreshTokenCookie(res, refreshToken);

    logger.info({ userId: user._id }, 'User registered');

    sendSuccess(res, buildAuthResponse(user, accessToken), 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Login ─────────────────────────────────────────────────

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password } = req.body;

    // Find user with password field (excluded by default)
    const user = await User.findOne({ email, isActive: true }).select('+password');
    if (!user) {
      throw new AuthenticationError('Invalid email or password');
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new AuthenticationError('Invalid email or password');
    }

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role as UserRoleType,
    });
    const refreshToken = generateRefreshToken({ userId: user._id.toString() });

    // Update user
    user.refreshToken = refreshToken;
    user.lastLogin = new Date();
    await user.save();

    // Set cookie
    setRefreshTokenCookie(res, refreshToken);

    logger.info({ userId: user._id }, 'User logged in');

    sendSuccess(res, buildAuthResponse(user, accessToken), 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Refresh Token ─────────────────────────────────────────

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      throw new AuthenticationError('Refresh token is required');
    }

    // Verify the token
    const payload = verifyRefreshToken(token);

    // Find user and verify stored token matches
    const user = await User.findById(payload.userId).select('+refreshToken');
    if (!user || !user.isActive) {
      throw new AuthenticationError('User not found or inactive');
    }

    if (user.refreshToken !== token) {
      // Potential token reuse — clear all tokens for security
      user.refreshToken = undefined;
      await user.save();
      throw new AuthenticationError('Invalid refresh token — please login again');
    }

    // Generate new tokens (token rotation)
    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role as UserRoleType,
    });
    const newRefreshToken = generateRefreshToken({ userId: user._id.toString() });

    // Update stored token
    user.refreshToken = newRefreshToken;
    await user.save();

    setRefreshTokenCookie(res, newRefreshToken);

    sendSuccess(res, { accessToken }, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Logout ────────────────────────────────────────────────

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.refreshToken;

    if (token) {
      // Clear the stored refresh token
      try {
        const payload = verifyRefreshToken(token);
        await User.findByIdAndUpdate(payload.userId, {
          $unset: { refreshToken: 1 },
        });
      } catch {
        // Token may be invalid — still clear the cookie
      }
    }

    // Clear the cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1/auth',
    });

    sendSuccess(res, { message: 'Logged out successfully' }, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Get Current User ──────────────────────────────────────

export async function me(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AuthenticationError();
    }

    const user = await User.findById(req.user.id);
    if (!user || !user.isActive) {
      throw new NotFoundError('User');
    }

    sendSuccess(res, user.toJSON(), 200, req.requestId);
  } catch (error) {
    next(error);
  }
}
