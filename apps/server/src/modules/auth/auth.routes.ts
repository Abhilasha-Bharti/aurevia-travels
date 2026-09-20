import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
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
 * @route   POST /api/v1/auth/refresh
 * @desc    Refresh the access token using refresh token cookie
 * @access  Public (requires valid refresh token cookie)
 */
router.post('/refresh', authService.refresh);

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Logout and invalidate refresh token
 * @access  Public
 */
router.post('/logout', authService.logout);

/**
 * @route   GET /api/v1/auth/me
 * @desc    Get the currently authenticated user
 * @access  Private
 */
router.get('/me', authenticate, authService.me);

export default router;
