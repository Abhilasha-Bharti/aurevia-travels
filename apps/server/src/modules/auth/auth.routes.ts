import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { validateOrigin } from '../../core/middleware/validateOrigin.js';
import { registerSchema, loginSchema } from '@aurevia/validation';
import * as authService from './auth.service.js';

const router = Router();

/**
 * @route   POST /api/v1/auth/register
 * @desc    Register a new customer account
 * @access  Public
 */
router.post('/register', validate(registerSchema), authService.register);

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login with email and password
 * @access  Public
 */
router.post('/login', validate(loginSchema), authService.login);

/**
 * @route   POST /api/v1/auth/admin/login
 * @desc    Admin portal login restricted to internal staff roles
 * @access  Public (credentials verified; internal role required)
 */
router.post('/admin/login', validate(loginSchema), authService.adminLogin);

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

import { forgotPasswordSchema, resetPasswordSchema } from '@aurevia/validation';

/**
 * @route   POST /api/v1/auth/forgot-password
 * @desc    Request a password reset link
 * @access  Public
 */
router.post('/forgot-password', validate(forgotPasswordSchema), authService.forgotPassword);

/**
 * @route   POST /api/v1/auth/reset-password
 * @desc    Reset password using token
 * @access  Public
 */
router.post('/reset-password', validate(resetPasswordSchema), authService.resetPassword);

export default router;
