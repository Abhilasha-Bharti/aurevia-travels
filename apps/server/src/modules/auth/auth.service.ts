import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction, CookieOptions } from 'express';
import { User, type IUserDocument } from '../users/user.model.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  verifyAccessToken,
} from '../../shared/utils/jwt.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from '../../core/errors/index.js';
import { logger } from '../../core/logger/index.js';
import {
  INTERNAL_ROLES,
  RolePermissions,
  UserStatus,
  type UserRoleType,
} from '@aurevia/shared-types';
import { env } from '../../config/env.js';

/**
 * Auth service — handles registration, login, token refresh, and logout.
 * Implements SHA-256 refresh-token hashing and atomic rotation with grace-period concurrency.
 */

const BCRYPT_ROUNDS = 12;

// ─── Helpers ───────────────────────────────────────────────

/**
 * Compute SHA-256 hash of a high-entropy token.
 * Returns a 64-character lowercase hexadecimal string.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Unified cookie options builder consuming environment configuration.
 * Guarantees matching options for both setting and clearing refresh token cookies.
 */
export function getRefreshTokenCookieOptions(rememberMe = false): CookieOptions {
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: env.refreshCookieSecure,
    sameSite: env.refreshCookieSameSite,
    path: '/api/v1/auth',
  };

  if (env.refreshCookieDomain) {
    cookieOptions.domain = env.refreshCookieDomain;
  }

  if (rememberMe) {
    cookieOptions.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  }

  return cookieOptions;
}

export function setRefreshTokenCookie(res: Response, refreshToken: string, rememberMe = true): void {
  res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions(rememberMe));
}

export function clearRefreshTokenCookie(res: Response): void {
  res.clearCookie('refreshToken', getRefreshTokenCookieOptions(false));
}

function buildAuthResponse(user: IUserDocument, accessToken: string) {
  return {
    user: {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      department: user.department,
      designation: user.designation,
      permissions: RolePermissions[user.role] || [],
    },
    accessToken,
  };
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

    // Store hashed refresh token, clearing any plaintext/rotation fields
    user.refreshTokenHash = hashToken(refreshToken);
    user.refreshToken = undefined;
    user.previousRefreshTokenHash = undefined;
    user.refreshTokenRotatedAt = undefined;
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

async function handlePasswordLogin(
  req: Request,
  res: Response,
  { requireInternal }: { requireInternal: boolean },
): Promise<void> {
  const { email, password, rememberMe = false } = req.body;

  // Find user with password field (excluded by default)
  const user = await User.findOne({ email, status: UserStatus.ACTIVE }).select('+password');
  if (!user) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Verify password before role checks to avoid role enumeration on failed logins
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AuthenticationError('Invalid email or password');
  }

  if (requireInternal && !(INTERNAL_ROLES as readonly string[]).includes(user.role)) {
    throw new AuthorizationError('Admin portal access is restricted to authorized staff');
  }

  // Generate tokens
  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role as UserRoleType,
  });
  const refreshToken = generateRefreshToken({ userId: user._id.toString() });

  // Store hashed refresh token and clear legacy / prior rotation state
  user.refreshTokenHash = hashToken(refreshToken);
  user.refreshToken = undefined;
  user.previousRefreshTokenHash = undefined;
  user.refreshTokenRotatedAt = undefined;
  user.lastLogin = new Date();
  await user.save();

  // Set cookie
  setRefreshTokenCookie(res, refreshToken, rememberMe);

  logger.info({ userId: user._id, portal: requireInternal ? 'admin' : 'public' }, 'User logged in');

  sendSuccess(res, buildAuthResponse(user, accessToken), 200, req.requestId);
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePasswordLogin(req, res, { requireInternal: false });
  } catch (error) {
    next(error);
  }
}

export async function adminLogin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePasswordLogin(req, res, { requireInternal: true });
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

    // 1. Verify token cryptographic validity
    const payload = verifyRefreshToken(token);
    const candidateHash = hashToken(token);

    // 2. Generate new refresh token pair for rotation
    const newRefreshToken = generateRefreshToken({ userId: payload.userId });
    const newHash = hashToken(newRefreshToken);
    const rotationTime = new Date();

    // 3. Conditional atomic update:
    // Only succeeds if candidateHash matches stored refreshTokenHash,
    // OR (for safe legacy migration) plaintext token matches stored legacy refreshToken
    // while refreshTokenHash is not yet set.
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: payload.userId,
        status: UserStatus.ACTIVE,
        $or: [
          { refreshTokenHash: candidateHash },
          { refreshToken: token, refreshTokenHash: { $exists: false } },
        ],
      },
      {
        $set: {
          refreshTokenHash: newHash,
          previousRefreshTokenHash: candidateHash,
          refreshTokenRotatedAt: rotationTime,
        },
        $unset: {
          refreshToken: 1,
        },
      },
      { new: true },
    );

    if (updatedUser) {
      // Rotation successful
      const accessToken = generateAccessToken({
        userId: updatedUser._id.toString(),
        email: updatedUser.email,
        role: updatedUser.role as UserRoleType,
      });

      setRefreshTokenCookie(res, newRefreshToken, true);

      sendSuccess(res, { accessToken }, 200, req.requestId);
      return;
    }

    // 4. Atomic rotation did not match. Investigate why:
    // (a) Concurrent grace-period hit
    // (b) Expired-grace replay attempt
    // (c) Arbitrary invalid/unknown token
    const user = await User.findById(payload.userId).select(
      '+refreshTokenHash +previousRefreshTokenHash +refreshTokenRotatedAt +role +email',
    );

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AuthenticationError('User not found or inactive');
    }

    // Check if presented token matches previousRefreshTokenHash
    if (user.previousRefreshTokenHash && user.previousRefreshTokenHash === candidateHash) {
      const rotatedAtMs = user.refreshTokenRotatedAt
        ? new Date(user.refreshTokenRotatedAt).getTime()
        : 0;
      const elapsedMs = Date.now() - rotatedAtMs;

      if (elapsedMs <= env.refreshGracePeriodMs) {
        // Confirmed concurrent grace-period hit:
        // Issue fresh access token, but DO NOT issue a new refresh cookie and DO NOT rotate again.
        const accessToken = generateAccessToken({
          userId: user._id.toString(),
          email: user.email,
          role: user.role as UserRoleType,
        });

        sendSuccess(res, { accessToken }, 200, req.requestId);
        return;
      }

      // Replay detected outside grace window: revoke active session completely
      await User.findByIdAndUpdate(user._id, {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });

      clearRefreshTokenCookie(res);

      logger.warn(
        { userId: user._id },
        'Refresh token reuse/replay detected outside grace period; session revoked',
      );

      throw new AuthenticationError('Invalid refresh token — please login again');
    }

    // Candidate token matches neither current nor previous stored token.
    // Do not revoke the legitimate current session for arbitrary invalid tokens.
    throw new AuthenticationError('Invalid refresh token — please login again');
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
    let userIdToInvalidate: string | null = null;

    // 1. Try to extract verified identity from the HttpOnly refresh token cookie
    const token = req.cookies?.refreshToken;
    if (token && typeof token === 'string') {
      try {
        const payload = verifyRefreshToken(token);
        if (payload?.userId) {
          userIdToInvalidate = payload.userId;
        }
      } catch {
        // Refresh token is invalid or expired — do not trust for identity
      }
    }

    // 2. If refresh cookie is absent or invalid, check for trusted authenticated identity:
    //    (a) req.user populated by upstream middleware/context
    //    (b) Bearer access token in Authorization header, verified cryptographically
    if (!userIdToInvalidate) {
      if (req.user?.id && typeof req.user.id === 'string') {
        userIdToInvalidate = req.user.id;
      } else {
        const authHeader = req.headers?.authorization;
        if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
          const bearerToken = authHeader.slice(7).trim();
          if (bearerToken) {
            try {
              const accessPayload = verifyAccessToken(bearerToken);
              if (accessPayload?.userId) {
                userIdToInvalidate = accessPayload.userId;
              }
            } catch {
              // Access token is invalid or expired — do not trust
            }
          }
        }
      }
    }

    // 3. If a trusted identity was verified, atomically invalidate all refresh session fields
    if (userIdToInvalidate) {
      await User.findByIdAndUpdate(userIdToInvalidate, {
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      });
      logger.info({ userId: userIdToInvalidate }, 'User logged out and refresh session invalidated');
    }

    // 4. Always clear the refresh cookie using configured matching options
    clearRefreshTokenCookie(res);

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
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new NotFoundError('User');
    }

    // Attach permissions to the `me` endpoint as well
    const userData = user.toJSON() as Record<string, unknown>;
    userData.permissions = RolePermissions[user.role as UserRoleType] || [];

    sendSuccess(res, userData, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Forgot Password ───────────────────────────────────────

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email, status: UserStatus.ACTIVE });
    if (!user) {
      // Return success even if user not found to prevent email enumeration
      sendSuccess(res, { message: 'If an account exists for this email, password reset instructions have been sent.' }, 200, req.requestId);
      return;
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Set token and expiry (1 hour)
    user.resetToken = hashedToken;
    user.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    // TODO: Send email with resetToken
    logger.info({ userId: user._id }, 'Password reset requested');

    sendSuccess(res, { message: 'If an account exists for this email, password reset instructions have been sent.' }, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Reset Password ────────────────────────────────────────

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { token, password } = req.body;

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const updatedUser = await User.findOneAndUpdate(
      {
        resetToken: hashedToken,
        resetTokenExpiry: { $gt: new Date() },
      },
      {
        $set: {
          password: hashedPassword,
        },
        $unset: {
          resetToken: 1,
          resetTokenExpiry: 1,
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
        },
      },
      { new: true },
    );

    if (!updatedUser) {
      throw new AuthenticationError('Invalid or expired password reset token');
    }

    logger.info({ userId: updatedUser._id }, 'Password reset successfully');

    sendSuccess(res, { message: 'Password has been reset successfully' }, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

