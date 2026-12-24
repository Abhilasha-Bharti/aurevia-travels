import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction, CookieOptions } from 'express';
import { User, type IUserDocument } from '../users/user.model.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  verifyAccessToken,
  type RefreshTokenPayload,
} from '../../shared/utils/jwt.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../core/errors/index.js';
import { EmailDeliveryError, emailService } from '../../core/email/index.js';
import { logger } from '../../core/logger/index.js';
import {
  INTERNAL_ROLES,
  RolePermissions,
  UserRole,
  UserStatus,
  type UserRoleType,
} from '@aurevia/shared-types';
import type { AuthPortal } from '@aurevia/validation';
import { env } from '../../config/env.js';

/**
 * Auth service — handles registration, login, token refresh, and logout.
 * Implements Option C cross-portal isolation (separate cookie names, scoped paths,
 * and portal-scoped DB refresh state) plus controlled legacy cookie migration.
 */

const BCRYPT_ROUNDS = 12;

/** Maximum refresh JWT lifetime in seconds when Remember Me is disabled (24 hours) */
export const SESSION_REFRESH_EXPIRES_SECONDS = 24 * 60 * 60;

export const ADMIN_REFRESH_COOKIE_NAME = 'aurevia_admin_refresh';
export const CLIENT_REFRESH_COOKIE_NAME = 'aurevia_client_refresh';
export const LEGACY_REFRESH_COOKIE_NAME = 'refreshToken';

export const ADMIN_REFRESH_COOKIE_PATH = `/api/${env.apiVersion}/auth/admin`;
export const CLIENT_REFRESH_COOKIE_PATH = `/api/${env.apiVersion}/auth/client`;
export const LEGACY_REFRESH_COOKIE_PATH = `/api/${env.apiVersion}/auth`;

const PORTAL_SESSION_CONFIG = {
  admin: {
    cookieName: ADMIN_REFRESH_COOKIE_NAME,
    cookiePath: ADMIN_REFRESH_COOKIE_PATH,
    hashField: 'adminRefreshTokenHash',
    prevHashField: 'adminPreviousRefreshTokenHash',
    rotatedAtField: 'adminRefreshTokenRotatedAt',
    rememberMeField: 'adminRefreshTokenRememberMe',
  },
  client: {
    cookieName: CLIENT_REFRESH_COOKIE_NAME,
    cookiePath: CLIENT_REFRESH_COOKIE_PATH,
    hashField: 'refreshTokenHash',
    prevHashField: 'previousRefreshTokenHash',
    rotatedAtField: 'refreshTokenRotatedAt',
    rememberMeField: 'refreshTokenRememberMe',
  },
} as const;

const CLIENT_SESSION_UNSET = {
  refreshToken: 1,
  refreshTokenHash: 1,
  previousRefreshTokenHash: 1,
  refreshTokenRotatedAt: 1,
  refreshTokenRememberMe: 1,
} as const;

const ADMIN_SESSION_UNSET = {
  adminRefreshTokenHash: 1,
  adminPreviousRefreshTokenHash: 1,
  adminRefreshTokenRotatedAt: 1,
  adminRefreshTokenRememberMe: 1,
} as const;

const ALL_SESSION_UNSET = {
  ...CLIENT_SESSION_UNSET,
  ...ADMIN_SESSION_UNSET,
} as const;

// ─── Helpers ───────────────────────────────────────────────

export function getRefreshTokenExpiresIn(rememberMe: boolean): number {
  return rememberMe
    ? env.jwtRefreshExpiresIn
    : Math.min(env.jwtRefreshExpiresIn, SESSION_REFRESH_EXPIRES_SECONDS);
}

/**
 * Compute SHA-256 hash of a high-entropy token.
 * Returns a 64-character lowercase hexadecimal string.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isRoleAllowedForPortal(role: UserRoleType, portal: AuthPortal): boolean {
  if (portal === 'admin') {
    return (INTERNAL_ROLES as readonly string[]).includes(role);
  }
  return role === UserRole.CUSTOMER;
}

/**
 * Unified cookie options builder consuming environment configuration.
 * Guarantees matching options for both setting and clearing refresh token cookies.
 */
export function getRefreshTokenCookieOptions(
  rememberMe = false,
  portal?: AuthPortal,
): CookieOptions {
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: env.refreshCookieSecure,
    sameSite: env.refreshCookieSameSite,
    path: portal ? PORTAL_SESSION_CONFIG[portal].cookiePath : LEGACY_REFRESH_COOKIE_PATH,
  };

  if (env.refreshCookieDomain) {
    cookieOptions.domain = env.refreshCookieDomain;
  }

  if (rememberMe) {
    cookieOptions.maxAge = env.jwtRefreshExpiresIn * 1000; // Default 7 days
  }

  return cookieOptions;
}

export function setRefreshTokenCookie(
  res: Response,
  refreshToken: string,
  rememberMe = false,
  portal?: AuthPortal,
): void {
  const cookieName = portal
    ? PORTAL_SESSION_CONFIG[portal].cookieName
    : LEGACY_REFRESH_COOKIE_NAME;
  res.cookie(cookieName, refreshToken, getRefreshTokenCookieOptions(rememberMe, portal));
}

export function clearRefreshTokenCookie(res: Response, portal?: AuthPortal): void {
  const cookieName = portal
    ? PORTAL_SESSION_CONFIG[portal].cookieName
    : LEGACY_REFRESH_COOKIE_NAME;
  res.clearCookie(cookieName, getRefreshTokenCookieOptions(false, portal));
}

export function clearAllPortalRefreshCookies(res: Response): void {
  clearRefreshTokenCookie(res, 'admin');
  clearRefreshTokenCookie(res, 'client');
  clearRefreshTokenCookie(res);
}

export function buildPasswordResetUrl(rawToken: string, portal: AuthPortal = 'admin'): string {
  const encodedToken = encodeURIComponent(rawToken);
  if (portal === 'client') {
    const baseUrl = env.clientAppUrl.replace(/\/+$/, '');
    if (env.isProduction && (!env.hasExplicitClientAppUrl || !baseUrl.startsWith('https://'))) {
      throw new EmailDeliveryError('Client reset origin is not securely configured', {
        code: 'EMAIL_RESET_URL_INVALID',
        provider: emailService.getProviderName(),
        retryable: false,
      });
    }
    return `${baseUrl}/auth/reset-password?token=${encodedToken}`;
  }

  const baseUrl = env.adminAppUrl.replace(/\/+$/, '');
  return `${baseUrl}/reset-password?token=${encodedToken}`;
}

export function buildAdminResetUrl(rawToken: string): string {
  return buildPasswordResetUrl(rawToken, 'admin');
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

function buildVersionCondition(claimTokenVersion: number) {
  return claimTokenVersion === 0
    ? { $or: [{ tokenVersion: 0 }, { tokenVersion: { $exists: false } }] }
    : { tokenVersion: claimTokenVersion };
}

function buildPortalRoleCondition(portal: AuthPortal) {
  return portal === 'admin'
    ? { role: { $in: INTERNAL_ROLES } }
    : { role: UserRole.CUSTOMER };
}

function getPortalSessionUnset(portal: AuthPortal) {
  return portal === 'admin' ? ADMIN_SESSION_UNSET : CLIENT_SESSION_UNSET;
}

// ─── Client Register ───────────────────────────────────────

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

    // Create customer account explicitly (never trust client-supplied roles)
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
      phone,
      role: UserRole.CUSTOMER,
    });

    const rememberMe = true;
    const tokenVersion = user.tokenVersion ?? 0;

    // Generate tokens bound to client portal
    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role as UserRoleType,
      portal: 'client',
      tokenVersion,
    });
    const refreshToken = generateRefreshToken(
      {
        userId: user._id.toString(),
        portal: 'client',
        tokenVersion,
        rememberMe,
      },
      getRefreshTokenExpiresIn(rememberMe),
    );

    // Store Client hashed refresh token and clear legacy plaintext field
    user.refreshTokenHash = hashToken(refreshToken);
    user.refreshTokenRememberMe = rememberMe;
    user.refreshToken = undefined;
    user.previousRefreshTokenHash = undefined;
    user.refreshTokenRotatedAt = undefined;
    await user.save();

    // Set Client-scoped HttpOnly cookie only
    setRefreshTokenCookie(res, refreshToken, rememberMe, 'client');

    logger.info({ userId: user._id, portal: 'client' }, 'User registered');

    sendSuccess(res, buildAuthResponse(user, accessToken), 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

export const clientRegister = register;

// ─── Login ─────────────────────────────────────────────────

async function handlePasswordLogin(
  req: Request,
  res: Response,
  { portal }: { portal: AuthPortal },
): Promise<void> {
  const { email, password, rememberMe = false } = req.body;
  const isPersistent = Boolean(rememberMe);

  // Find active user with password and tokenVersion fields (excluded by default)
  const user = await User.findOne({ email, status: UserStatus.ACTIVE }).select(
    '+password +tokenVersion',
  );
  if (!user) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Verify password before role checks to prevent role enumeration on invalid credentials
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AuthenticationError('Invalid email or password');
  }

  if (!isRoleAllowedForPortal(user.role as UserRoleType, portal)) {
    throw new AuthorizationError(
      portal === 'admin'
        ? 'Admin portal access is restricted to authorized staff'
        : 'Client portal access is restricted to customer accounts',
    );
  }

  const tokenVersion = user.tokenVersion ?? 0;

  // Generate tokens bound to this portal only
  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role as UserRoleType,
    portal,
    tokenVersion,
  });
  const refreshToken = generateRefreshToken(
    {
      userId: user._id.toString(),
      portal,
      tokenVersion,
      rememberMe: isPersistent,
    },
    getRefreshTokenExpiresIn(isPersistent),
  );

  // Persist portal-scoped refresh state without touching the opposite portal's fields
  const hashedRefresh = hashToken(refreshToken);
  if (portal === 'admin') {
    user.adminRefreshTokenHash = hashedRefresh;
    user.adminRefreshTokenRememberMe = isPersistent;
    user.adminPreviousRefreshTokenHash = undefined;
    user.adminRefreshTokenRotatedAt = undefined;
  } else {
    user.refreshTokenHash = hashedRefresh;
    user.refreshTokenRememberMe = isPersistent;
    user.refreshToken = undefined;
    user.previousRefreshTokenHash = undefined;
    user.refreshTokenRotatedAt = undefined;
  }
  user.lastLogin = new Date();
  await user.save();

  // Set portal-scoped cookie only
  setRefreshTokenCookie(res, refreshToken, isPersistent, portal);

  logger.info({ userId: user._id, portal }, 'User logged in');

  sendSuccess(res, buildAuthResponse(user, accessToken), 200, req.requestId);
}

export async function clientLogin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePasswordLogin(req, res, { portal: 'client' });
  } catch (error) {
    next(error);
  }
}

export const login = clientLogin;

export async function adminLogin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePasswordLogin(req, res, { portal: 'admin' });
  } catch (error) {
    next(error);
  }
}

// ─── Refresh Token Rotation & Legacy Migration ─────────────

async function performPortalRefreshRotation(
  req: Request,
  res: Response,
  {
    targetPortal,
    rawToken,
    migrateFromLegacy,
    verifiedPayload,
  }: {
    targetPortal: AuthPortal;
    rawToken: string;
    migrateFromLegacy: boolean;
    verifiedPayload?: RefreshTokenPayload;
  },
): Promise<void> {
  // 1. Verify cryptographic JWT signature & expiry
  const payload = verifiedPayload ?? verifyRefreshToken(rawToken);

  // Reject tokens explicitly belonging to the opposite portal without touching cookies or DB
  if (payload.portal !== undefined && payload.portal !== targetPortal) {
    throw new AuthenticationError('Invalid refresh token — please login again');
  }

  const candidateHash = hashToken(rawToken);
  const claimTokenVersion = payload.tokenVersion ?? 0;
  const rememberMe = typeof payload.rememberMe === 'boolean' ? payload.rememberMe : false;

  const newRefreshToken = generateRefreshToken(
    {
      userId: payload.userId,
      portal: targetPortal,
      tokenVersion: claimTokenVersion,
      rememberMe,
    },
    getRefreshTokenExpiresIn(rememberMe),
  );
  const newHash = hashToken(newRefreshToken);
  const rotationTime = new Date();

  const cfg = PORTAL_SESSION_CONFIG[targetPortal];
  const versionCondition = buildVersionCondition(claimTokenVersion);
  const roleCondition = buildPortalRoleCondition(targetPortal);

  // 2. Conditional atomic update strictly scoped to targetPortal and its role boundary
  let updatedUser: IUserDocument | null = null;

  if (migrateFromLegacy && targetPortal === 'admin') {
    // Legacy Admin cookie migration: moves legacy stored hash into adminRefresh* fields atomically once
    updatedUser = await User.findOneAndUpdate(
      {
        _id: payload.userId,
        status: UserStatus.ACTIVE,
        ...roleCondition,
        adminRefreshTokenHash: { $exists: false },
        $and: [
          versionCondition,
          {
            $or: [
              { refreshTokenHash: candidateHash },
              { refreshToken: rawToken, refreshTokenHash: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          adminRefreshTokenHash: newHash,
          adminRefreshTokenRememberMe: rememberMe,
          adminPreviousRefreshTokenHash: candidateHash,
          adminRefreshTokenRotatedAt: rotationTime,
        },
        $unset: CLIENT_SESSION_UNSET,
      },
      { new: true },
    );
  } else {
    const hashMatchConditions: Array<Record<string, unknown>> = [{ [cfg.hashField]: candidateHash }];
    if (targetPortal === 'client') {
      hashMatchConditions.push({ refreshToken: rawToken, [cfg.hashField]: { $exists: false } });
    }

    const updateDoc: Record<string, unknown> = {
      $set: {
        [cfg.hashField]: newHash,
        [cfg.rememberMeField]: rememberMe,
        [cfg.prevHashField]: candidateHash,
        [cfg.rotatedAtField]: rotationTime,
      },
    };
    if (targetPortal === 'client') {
      updateDoc.$unset = { refreshToken: 1 };
    }

    updatedUser = await User.findOneAndUpdate(
      {
        _id: payload.userId,
        status: UserStatus.ACTIVE,
        ...roleCondition,
        $and: [versionCondition, { $or: hashMatchConditions }],
      },
      updateDoc,
      { new: true },
    );
  }

  if (updatedUser) {
    const persistedRememberMe =
      targetPortal === 'admin'
        ? updatedUser.adminRefreshTokenRememberMe
        : updatedUser.refreshTokenRememberMe;
    const effectiveRememberMe =
      typeof persistedRememberMe === 'boolean' ? persistedRememberMe : rememberMe;
    const effectiveTokenVersion = updatedUser.tokenVersion ?? claimTokenVersion;

    const accessToken = generateAccessToken({
      userId: updatedUser._id.toString(),
      email: updatedUser.email,
      role: updatedUser.role as UserRoleType,
      portal: targetPortal,
      tokenVersion: effectiveTokenVersion,
    });

    setRefreshTokenCookie(res, newRefreshToken, effectiveRememberMe, targetPortal);
    if (migrateFromLegacy) {
      clearRefreshTokenCookie(res);
    }

    sendSuccess(res, { accessToken }, 200, req.requestId);
    return;
  }

  // 3. Atomic update did not match — inspect failure cause cleanly
  const user = await User.findById(payload.userId).select(
    '+refreshTokenHash +previousRefreshTokenHash +refreshTokenRotatedAt +refreshTokenRememberMe +adminRefreshTokenHash +adminPreviousRefreshTokenHash +adminRefreshTokenRotatedAt +adminRefreshTokenRememberMe +tokenVersion +role +email +status',
  );

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new AuthenticationError('User not found or inactive');
  }

  if (!isRoleAllowedForPortal(user.role as UserRoleType, targetPortal)) {
    throw new AuthenticationError('Invalid refresh token — please login again');
  }

  const currentTokenVersion = user.tokenVersion ?? 0;
  if (claimTokenVersion !== currentTokenVersion) {
    throw new AuthenticationError('Invalid refresh token — please login again');
  }

  const storedPrevHash =
    targetPortal === 'admin' ? user.adminPreviousRefreshTokenHash : user.previousRefreshTokenHash;
  const storedRotatedAt =
    targetPortal === 'admin' ? user.adminRefreshTokenRotatedAt : user.refreshTokenRotatedAt;

  if (storedPrevHash && storedPrevHash === candidateHash) {
    const rotatedAtMs = storedRotatedAt ? new Date(storedRotatedAt).getTime() : 0;
    const elapsedMs = Date.now() - rotatedAtMs;

    if (elapsedMs <= env.refreshGracePeriodMs) {
      // Confirmed concurrent grace-period hit: return access token without rotating cookie again
      const accessToken = generateAccessToken({
        userId: user._id.toString(),
        email: user.email,
        role: user.role as UserRoleType,
        portal: targetPortal,
        tokenVersion: currentTokenVersion,
      });

      sendSuccess(res, { accessToken }, 200, req.requestId);
      return;
    }

    // Replay outside grace period: revoke ONLY this portal's refresh state & cookie
    await User.findByIdAndUpdate(user._id, {
      $unset: getPortalSessionUnset(targetPortal),
    });

    clearRefreshTokenCookie(res, targetPortal);
    if (migrateFromLegacy) {
      clearRefreshTokenCookie(res);
    }

    logger.warn(
      { userId: user._id, portal: targetPortal },
      'Refresh token reuse/replay detected outside grace period; portal session revoked',
    );

    throw new AuthenticationError('Invalid refresh token — please login again');
  }

  // Arbitrary/mismatched token: do not clear cookies or alter valid session
  throw new AuthenticationError('Invalid refresh token — please login again');
}

export async function adminRefresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const adminToken = req.cookies?.[ADMIN_REFRESH_COOKIE_NAME];
    if (adminToken && typeof adminToken === 'string') {
      await performPortalRefreshRotation(req, res, {
        targetPortal: 'admin',
        rawToken: adminToken,
        migrateFromLegacy: false,
      });
      return;
    }

    const legacyToken = req.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (legacyToken && typeof legacyToken === 'string') {
      await performPortalRefreshRotation(req, res, {
        targetPortal: 'admin',
        rawToken: legacyToken,
        migrateFromLegacy: true,
      });
      return;
    }

    throw new AuthenticationError('Refresh token is required');
  } catch (error) {
    next(error);
  }
}

export async function clientRefresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clientToken = req.cookies?.[CLIENT_REFRESH_COOKIE_NAME];
    if (clientToken && typeof clientToken === 'string') {
      await performPortalRefreshRotation(req, res, {
        targetPortal: 'client',
        rawToken: clientToken,
        migrateFromLegacy: false,
      });
      return;
    }

    const legacyToken = req.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (legacyToken && typeof legacyToken === 'string') {
      await performPortalRefreshRotation(req, res, {
        targetPortal: 'client',
        rawToken: legacyToken,
        migrateFromLegacy: true,
      });
      return;
    }

    throw new AuthenticationError('Refresh token is required');
  } catch (error) {
    next(error);
  }
}

/**
 * Legacy /auth/refresh compatibility handler during frontend bundle rollout.
 * Infers portal strictly from verified JWT signature, active DB role, and legacy hash match.
 */
export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const legacyToken = req.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (!legacyToken || typeof legacyToken !== 'string') {
      throw new AuthenticationError('Refresh token is required');
    }

    const payload = verifyRefreshToken(legacyToken);
    const user = await User.findById(payload.userId).select('role status');
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AuthenticationError('User not found or inactive');
    }

    const inferredPortal: AuthPortal | null = (INTERNAL_ROLES as readonly string[]).includes(
      user.role,
    )
      ? 'admin'
      : user.role === UserRole.CUSTOMER
        ? 'client'
        : null;

    if (!inferredPortal || (payload.portal !== undefined && payload.portal !== inferredPortal)) {
      throw new AuthenticationError('Invalid refresh token — please login again');
    }

    await performPortalRefreshRotation(req, res, {
      targetPortal: inferredPortal,
      rawToken: legacyToken,
      migrateFromLegacy: true,
      verifiedPayload: payload,
    });
  } catch (error) {
    next(error);
  }
}

// ─── Logout ────────────────────────────────────────────────

function extractBearerIdentity(req: Request): { userId: string; role?: UserRoleType } | null {
  if (req.user?.id && typeof req.user.id === 'string') {
    return { userId: req.user.id, role: req.user.role };
  }

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      try {
        const accessPayload = verifyAccessToken(bearerToken);
        if (accessPayload?.userId) {
          return { userId: accessPayload.userId, role: accessPayload.role };
        }
      } catch {
        // Invalid or expired access token — do not trust
      }
    }
  }
  return null;
}

async function handlePortalLogout(
  req: Request,
  res: Response,
  portal: AuthPortal,
): Promise<void> {
  let userIdToInvalidate: string | null = null;
  let shouldClearLegacyCookie = false;

  const portalCookieName = PORTAL_SESSION_CONFIG[portal].cookieName;
  const portalToken = req.cookies?.[portalCookieName];

  // 1. Check portal-specific refresh cookie first
  if (portalToken && typeof portalToken === 'string') {
    try {
      const payload = verifyRefreshToken(portalToken);
      if (payload?.userId && (payload.portal === undefined || payload.portal === portal)) {
        userIdToInvalidate = payload.userId;
      }
    } catch {
      // Invalid or expired refresh token — fall back cleanly
    }
  }

  // 2. Check legacy refreshToken cookie only if verified for this portal's role
  if (!userIdToInvalidate) {
    const legacyToken = req.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (legacyToken && typeof legacyToken === 'string') {
      try {
        const payload = verifyRefreshToken(legacyToken);
        if (payload?.userId && (payload.portal === undefined || payload.portal === portal)) {
          const user = await User.findById(payload.userId).select('role');
          if (user && isRoleAllowedForPortal(user.role as UserRoleType, portal)) {
            userIdToInvalidate = payload.userId;
            shouldClearLegacyCookie = true;
          }
        }
      } catch {
        // Invalid legacy cookie — never delete if possibly owned elsewhere
      }
    }
  }

  // 3. Fallback to verified request identity / Bearer access token matching this portal
  if (!userIdToInvalidate) {
    const identity = extractBearerIdentity(req);
    if (identity && (!identity.role || isRoleAllowedForPortal(identity.role, portal))) {
      userIdToInvalidate = identity.userId;
    }
  }

  // 4. Invalidate ONLY this portal's DB fields
  if (userIdToInvalidate) {
    await User.findByIdAndUpdate(userIdToInvalidate, {
      $unset: getPortalSessionUnset(portal),
    });
    logger.info({ userId: userIdToInvalidate, portal }, 'User logged out and portal session invalidated');
  }

  // 5. Clear ONLY this portal's cookie (and legacy cookie only if verified as belonging here)
  clearRefreshTokenCookie(res, portal);
  if (shouldClearLegacyCookie) {
    clearRefreshTokenCookie(res);
  }

  sendSuccess(res, { message: 'Logged out successfully' }, 200, req.requestId);
}

export async function adminLogout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePortalLogout(req, res, 'admin');
  } catch (error) {
    next(error);
  }
}

export async function clientLogout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await handlePortalLogout(req, res, 'client');
  } catch (error) {
    next(error);
  }
}

/**
 * Legacy /auth/logout handler during transition.
 * Clears ONLY the verified identity's portal DB fields/cookie + legacy cookie without cross-clearing.
 */
export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    let userIdToInvalidate: string | null = null;
    let resolvedPortal: AuthPortal | null = null;

    const legacyToken = req.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (legacyToken && typeof legacyToken === 'string') {
      try {
        const payload = verifyRefreshToken(legacyToken);
        if (payload?.userId) {
          userIdToInvalidate = payload.userId;
          if (payload.portal) {
            resolvedPortal = payload.portal;
          } else {
            const user = await User.findById(payload.userId).select('role');
            if (user) {
              resolvedPortal = isRoleAllowedForPortal(user.role as UserRoleType, 'admin')
                ? 'admin'
                : 'client';
            }
          }
        }
      } catch {
        // Invalid or expired refresh token — do not trust for identity
      }
    }

    if (!userIdToInvalidate) {
      const identity = extractBearerIdentity(req);
      if (identity) {
        userIdToInvalidate = identity.userId;
        if (identity.role) {
          resolvedPortal = isRoleAllowedForPortal(identity.role, 'admin') ? 'admin' : 'client';
        }
      }
    }

    if (userIdToInvalidate) {
      const unsetDoc = resolvedPortal
        ? resolvedPortal === 'admin'
          ? { ...ADMIN_SESSION_UNSET, ...CLIENT_SESSION_UNSET }
          : CLIENT_SESSION_UNSET
        : CLIENT_SESSION_UNSET;
      await User.findByIdAndUpdate(userIdToInvalidate, { $unset: unsetDoc });
      logger.info(
        { userId: userIdToInvalidate, portal: resolvedPortal ?? 'client' },
        'User logged out and refresh session invalidated',
      );
    }

    clearRefreshTokenCookie(res);
    if (resolvedPortal) {
      clearRefreshTokenCookie(res, resolvedPortal);
    }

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

    const userData = user.toJSON() as Record<string, unknown>;
    userData.permissions = RolePermissions[user.role as UserRoleType] || [];

    sendSuccess(res, userData, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Forgot Password ───────────────────────────────────────

const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account exists for this email, password reset instructions have been sent.';

async function rollbackResetTokenIfCurrent(userId: unknown, hashedToken: string): Promise<void> {
  try {
    await User.updateOne(
      { _id: userId, resetToken: hashedToken },
      {
        $unset: {
          resetToken: 1,
          resetTokenExpiry: 1,
        },
      },
    );
  } catch {
    // Best-effort conditional cleanup
  }
}

function dispatchPasswordResetEmailInBackground(params: {
  userId: unknown;
  email: string;
  recipientName?: string;
  resetToken: string;
  hashedToken: string;
  expiresInMinutes: number;
  portal: AuthPortal;
}): void {
  void (async () => {
    try {
      const resetUrl = buildPasswordResetUrl(params.resetToken, params.portal);
      await emailService.sendPasswordResetEmail({
        to: params.email,
        recipientName: params.recipientName,
        resetUrl,
        expiresInMinutes: params.expiresInMinutes,
        portal: params.portal,
      });

      logger.info({ userId: params.userId }, 'Password reset requested');
    } catch (deliveryError) {
      await rollbackResetTokenIfCurrent(params.userId, params.hashedToken);

      const errorCode =
        deliveryError instanceof EmailDeliveryError ? deliveryError.code : 'EMAIL_DELIVERY_ERROR';
      logger.error({ userId: params.userId, errorCode }, 'Password reset email delivery failed');
    }
  })();
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, portal = 'admin' } = req.body as { email: string; portal?: AuthPortal };

    const user = await User.findOne({ email, status: UserStatus.ACTIVE });
    if (!user) {
      sendSuccess(res, { message: FORGOT_PASSWORD_GENERIC_MESSAGE }, 200, req.requestId);
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = hashToken(resetToken);
    const expiresInMinutes = env.passwordResetExpiresMinutes;
    const resetTokenExpiry = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    const persistResult = await User.updateOne(
      { _id: user._id, status: UserStatus.ACTIVE },
      {
        $set: {
          resetToken: hashedToken,
          resetTokenExpiry,
        },
      },
    );

    if (persistResult?.matchedCount === 0) {
      sendSuccess(res, { message: FORGOT_PASSWORD_GENERIC_MESSAGE }, 200, req.requestId);
      return;
    }

    dispatchPasswordResetEmailInBackground({
      userId: user._id,
      email: user.email,
      recipientName: user.firstName,
      resetToken,
      hashedToken,
      expiresInMinutes,
      portal,
    });

    sendSuccess(res, { message: FORGOT_PASSWORD_GENERIC_MESSAGE }, 200, req.requestId);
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
        status: UserStatus.ACTIVE,
      },
      {
        $set: {
          password: hashedPassword,
        },
        $inc: {
          tokenVersion: 1,
        },
        $unset: {
          resetToken: 1,
          resetTokenExpiry: 1,
          ...ALL_SESSION_UNSET,
        },
      },
      { new: true },
    );

    if (!updatedUser) {
      throw new AuthenticationError('Invalid or expired password reset token');
    }

    clearAllPortalRefreshCookies(res);

    logger.info({ userId: updatedUser._id }, 'Password reset successfully');

    sendSuccess(res, { message: 'Password has been reset successfully' }, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Authenticated Change Password (Internal Admin) ────────

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user?.id) {
      throw new AuthenticationError('Authentication required');
    }

    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    const user = await User.findById(req.user.id).select('+password +tokenVersion');
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AuthenticationError('Account is inactive or suspended');
    }

    if (!(INTERNAL_ROLES as readonly string[]).includes(user.role)) {
      throw new AuthorizationError('Admin portal access is restricted to authorized staff');
    }

    const isCurrentMatch = await user.comparePassword(currentPassword);
    if (!isCurrentMatch) {
      throw new AuthenticationError('Current password is incorrect');
    }

    if (newPassword === currentPassword || (await user.comparePassword(newPassword))) {
      throw new ValidationError('New password must be different from your current password');
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        status: UserStatus.ACTIVE,
      },
      {
        $set: {
          password: hashedPassword,
        },
        $inc: {
          tokenVersion: 1,
        },
        $unset: {
          resetToken: 1,
          resetTokenExpiry: 1,
          ...ALL_SESSION_UNSET,
        },
      },
      { new: true },
    );

    if (!updatedUser) {
      throw new AuthenticationError('Account is inactive or suspended');
    }

    clearAllPortalRefreshCookies(res);

    logger.info({ userId: updatedUser._id }, 'Admin password changed; sessions invalidated');

    sendSuccess(
      res,
      {
        message: 'Password updated successfully. Please sign in again with your new password.',
        requiresReauth: true,
      },
      200,
      req.requestId,
    );
  } catch (error) {
    next(error);
  }
}
