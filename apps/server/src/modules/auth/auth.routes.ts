import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { validateOrigin } from '../../core/middleware/validateOrigin.js';
import { env } from '../../config/env.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '@aurevia/validation';
import * as authService from './auth.service.js';

export interface AuthRouterRateLimitOptions {
  rateLimitWindowMs?: number;
  rateLimitMax?: number;
}

/**
 * Factory creating an independent express-rate-limit middleware for a sensitive auth route.
 * Separate instances ensure throttling one auth endpoint does not lock unrelated auth endpoints.
 */
export function createAuthRateLimiter(options?: {
  windowMs?: number;
  max?: number;
  message?: string;
}) {
  return rateLimit({
    windowMs: options?.windowMs ?? env.authRateLimitWindowMs,
    max: options?.max ?? env.authRateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message:
          options?.message ??
          'Too many authentication attempts from this IP address. Please wait before trying again.',
      },
    },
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

  const registerLimiter = createAuthRateLimiter({
    windowMs,
    max,
    message: 'Too many registration attempts from this IP address. Please wait before trying again.',
  });
  const loginLimiter = createAuthRateLimiter({
    windowMs,
    max,
    message: 'Too many login attempts from this IP address. Please wait before trying again.',
  });
  const adminLoginLimiter = createAuthRateLimiter({
    windowMs,
    max,
    message: 'Too many admin login attempts from this IP address. Please wait before trying again.',
  });
  const forgotPasswordLimiter = createAuthRateLimiter({
    windowMs,
    max,
    message: 'Too many password reset requests from this IP address. Please wait before trying again.',
  });
  const resetPasswordLimiter = createAuthRateLimiter({
    windowMs,
    max,
    message: 'Too many password reset attempts from this IP address. Please wait before trying again.',
  });

  /**
   * @route   POST /api/v1/auth/register
   * @desc    Register a new customer account
   * @access  Public (rate-limited)
   */
  router.post('/register', registerLimiter, validate(registerSchema), authService.register);

  /**
   * @route   POST /api/v1/auth/login
   * @desc    Login with email and password
   * @access  Public (rate-limited)
   */
  router.post('/login', loginLimiter, validate(loginSchema), authService.login);

  /**
   * @route   POST /api/v1/auth/admin/login
   * @desc    Admin portal login restricted to internal staff roles
   * @access  Public (rate-limited; credentials verified; internal role required)
   */
  router.post('/admin/login', adminLoginLimiter, validate(loginSchema), authService.adminLogin);

  /**
   * @route   POST /api/v1/auth/refresh
   * @desc    Refresh the access token using refresh token cookie
   * @access  Public (requires valid refresh token cookie and anti-CSRF protection)
   */
  router.post('/refresh', validateOrigin, authService.refresh);

  /**
   * @route   POST /api/v1/auth/logout
   * @desc    Logout and invalidate refresh token
   * @access  Public (requires anti-CSRF protection)
   */
  router.post('/logout', validateOrigin, authService.logout);

  /**
   * @route   GET /api/v1/auth/me
   * @desc    Get the currently authenticated user
   * @access  Private
   */
  router.get('/me', authenticate, authService.me);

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

  return router;
}

const router = createAuthRouter();

export default router;
