import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../core/middleware/validate.js';
import { createInquirySchema } from '@aurevia/validation';
import * as inquiryController from './inquiry.controller.js';

const router = Router();

// Strict rate limiter for public lead inquiries: 10 inquiries per 15 minutes per IP
const inquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many inquiries submitted from this IP address. Please wait a few minutes before trying again.',
    },
  },
});

/**
 * @route   POST /api/v1/inquiries
 * @desc    Submit a luxury travel inquiry / lead
 * @access  Public (rate-limited)
 */
router.post('/', inquiryRateLimiter, validate(createInquirySchema), inquiryController.createInquiry);

export default router;
