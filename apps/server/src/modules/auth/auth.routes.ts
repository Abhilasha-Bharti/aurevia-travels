import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createIpRateLimitKeyGenerator,
  DEFAULT_IPV6_SUBNET_PREFIX,
} from '../../core/middleware/rateLimiters.js';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireClientPortal } from '../../core/middleware/requireClientPortal.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { validateOrigin } from '../../core/middleware/validateOrigin.js';
import { env } from '../../config/env.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '@aurevia/validation';
import * as authService from './auth.service.js';

export interface AuthRouterRateLimitOptions {
  rateLimitWindowMs?: number;
  rateLimitMax?: number;
  ipv6Subnet?: number;
}

/**
 * Factory creating an independent express-rate-limit middleware for a sensitive auth route.
 * Separate instances ensure throttling one auth endpoint does not lock unrelated auth endpoints.
 */
export function createAuthRateLimiter(options?: {
  windowMs?: number;
  max?: number;
  ipv6Subnet?: number;
  message?: string;
}) {
  return rateLimit({
    windowMs: options?.windowMs ?? env.authRateLimitWindowMs,
    max: options?.max ?? env.authRateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: createIpRateLimitKeyGenerator(
      options?.ipv6Subnet ?? DEFAULT_IPV6_SUBNET_PREFIX,
    ),
    message: (req: Request) => ({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message:
          options?.message ??
          'Too many authentication attempts from this IP address. Please wait before trying again.',
        ...(req.requestId && { requestId: req.requestId }),
      },
    }),
  });
}

/**
 * Builds the Auth router with dedicated per-route rate limiters on credential endpoints
 * while keeping refresh, logout, and session-lookup flows uninterrupted.
 */
export function createAuthRouter(options?: AuthRouterRateLimitOptions): Router {
  const router = Router();
  const windowMs = options?.rateLimitWindowMs;
  const max = options?.rateLimitMax;
  const ipv6Subnet = options?.ipv6Subnet;

  const registerLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many registration attempts from this IP address. Please wait before trying again.',
  });
  const loginLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many login attempts from this IP address. Please wait before trying again.',
  });
  const adminLoginLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many admin login attempts from this IP address. Please wait before trying again.',
  });
  const forgotPasswordLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many password reset requests from this IP address. Please wait before trying again.',
  });
  const resetPasswordLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many password reset attempts from this IP address. Please wait before trying again.',
  });
  const changePasswordLimiter = createAuthRateLimiter({
    windowMs,
    max,
    ipv6Subnet,
    message: 'Too many password change attempts from this IP address. Please wait before trying again.',
  });

  /**
   * @route   POST /api/v1/auth/client/register
   * @desc    Register a new customer account (Option C Client-scoped cookie)
   * @access  Public (rate-limited)
   */
  router.post('/client/register', registerLimiter, validate(registerSchema), authService.clientRegister);

  /**
   * @route   POST /api/v1/auth/register
   * @desc    Legacy alias for customer registration during transition
   * @access  Public (rate-limited)
   */
  router.post('/register', registerLimiter, validate(registerSchema), authService.register);

  /**
   * @route   POST /api/v1/auth/client/login
   * @desc    Customer portal login restricted to customer role (Option C Client-scoped cookie)
   * @access  Public (rate-limited)
   */
  router.post('/client/login', loginLimiter, validate(loginSchema), authService.clientLogin);

  /**
   * @route   POST /api/v1/auth/login
   * @desc    Legacy alias for customer login during transition
   * @access  Public (rate-limited)
   */
  router.post('/login', loginLimiter, validate(loginSchema), authService.login);

  /**
   * @route   POST /api/v1/auth/admin/login
   * @desc    Admin portal login restricted to internal staff roles (Option C Admin-scoped cookie)
   * @access  Public (rate-limited; credentials verified; internal role required)
   */
  router.post('/admin/login', adminLoginLimiter, validate(loginSchema), authService.adminLogin);

  /**
   * @route   POST /api/v1/auth/admin/refresh
   * @desc    Refresh Admin access token using Admin-scoped refresh cookie (with controlled legacy fallback)
   * @access  Public (requires valid refresh token cookie and anti-CSRF protection)
   */
  router.post('/admin/refresh', validateOrigin, authService.adminRefresh);

  /**
   * @route   POST /api/v1/auth/client/refresh
   * @desc    Refresh Client access token using Client-scoped refresh cookie (with controlled legacy fallback)
   * @access  Public (requires valid refresh token cookie and anti-CSRF protection)
   */
  router.post('/client/refresh', validateOrigin, authService.clientRefresh);

  /**
   * @route   POST /api/v1/auth/refresh
   * @desc    Legacy refresh compatibility endpoint (infers portal from verified DB role & hash)
   * @access  Public (requires valid refresh token cookie and anti-CSRF protection)
   */
  router.post('/refresh', validateOrigin, authService.refresh);

  /**
   * @route   POST /api/v1/auth/admin/logout
   * @desc    Logout Admin session cleanly without affecting Client cookies or state
   * @access  Public (requires anti-CSRF protection)
   */
  router.post('/admin/logout', validateOrigin, authService.adminLogout);

  /**
   * @route   POST /api/v1/auth/client/logout
   * @desc    Logout Client session cleanly without affecting Admin cookies or state
   * @access  Public (requires anti-CSRF protection)
   */
  router.post('/client/logout', validateOrigin, authService.clientLogout);

  /**
   * @route   POST /api/v1/auth/logout
   * @desc    Legacy logout compatibility endpoint
   * @access  Public (requires anti-CSRF protection)
   */
  router.post('/logout', validateOrigin, authService.logout);

  /**
   * @route   GET /api/v1/auth/me
   * @desc    Get the currently authenticated customer user
   * @access  Private (client portal + customer role only)
   */
  router.get('/me', authenticate, requireClientPortal, authService.me);

  /**
   * @route   GET /api/v1/auth/admin/me
   * @desc    Get the currently authenticated internal staff user
   * @access  Private (internal roles only)
   */
  router.get('/admin/me', authenticate, requireInternalRole, authService.me);

  /**
   * @route   POST /api/v1/auth/forgot-password
   * @desc    Request a password reset link
   * @access  Public (rate-limited)
   */
  router.post(
    '/forgot-password',
    forgotPasswordLimiter,
    validate(forgotPasswordSchema),
    authService.forgotPassword,
  );

  /**
   * @route   POST /api/v1/auth/reset-password
   * @desc    Reset password using token
   * @access  Public (rate-limited)
   */
  router.post(
    '/reset-password',
    resetPasswordLimiter,
    validate(resetPasswordSchema),
    authService.resetPassword,
  );

  /**
   * @route   POST /api/v1/auth/admin/change-password
   * @desc    Change password for authenticated internal Admin staff and revoke active sessions
   * @access  Private (internal roles only, rate-limited)
   */
  router.post(
    '/admin/change-password',
    authenticate,
    requireInternalRole,
    changePasswordLimiter,
    validate(changePasswordSchema),
    authService.changePassword,
  );

  return router;
}

const router = createAuthRouter();

export default router;
