import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createIpRateLimitKeyGenerator,
  DEFAULT_IPV6_SUBNET_PREFIX,
} from '../../core/middleware/rateLimiters.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { validate } from '../../core/middleware/validate.js';
import { Permission } from '@aurevia/shared-types';
import { createInquirySchema, inquiryQuerySchema, updateInquiryStatusSchema } from '@aurevia/validation';
import * as inquiryController from './inquiry.controller.js';

const router = Router();

// Strict rate limiter for public lead inquiries: 10 inquiries per 15 minutes per IP
const inquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: createIpRateLimitKeyGenerator(DEFAULT_IPV6_SUBNET_PREFIX),
  message: (req: Request) => ({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many inquiries submitted from this IP address. Please wait a few minutes before trying again.',
      ...(req.requestId && { requestId: req.requestId }),
    },
  }),
});

/**
 * @route   POST /api/v1/inquiries
 * @desc    Submit a luxury travel inquiry / lead
 * @access  Public (rate-limited)
 */
router.post('/', inquiryRateLimiter, validate(createInquirySchema), inquiryController.createInquiry);

/**
 * @route   GET /api/v1/inquiries
 * @desc    List customer travel inquiries (paginated, filtered)
 * @access  Private (LEADS_READ)
 */
router.get(
  '/',
  authenticate,
  requireInternalRole,
  authorize(Permission.LEADS_READ),
  validate(inquiryQuerySchema, 'query'),
  inquiryController.listInquiries,
);

/**
 * @route   GET /api/v1/inquiries/:id
 * @desc    Get detailed customer inquiry by ID
 * @access  Private (LEADS_READ)
 */
router.get(
  '/:id',
  authenticate,
  requireInternalRole,
  authorize(Permission.LEADS_READ),
  inquiryController.getInquiryById,
);

/**
 * @route   PATCH /api/v1/inquiries/:id/status
 * @desc    Update inquiry lifecycle status with audit history & concurrency control
 * @access  Private (LEADS_UPDATE)
 */
router.patch(
  '/:id/status',
  authenticate,
  requireInternalRole,
  authorize(Permission.LEADS_UPDATE),
  validate(updateInquiryStatusSchema),
  inquiryController.updateInquiryStatus,
);

export default router;
