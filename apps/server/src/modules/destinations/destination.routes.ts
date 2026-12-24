import { Router } from 'express';
import { validate } from '../../core/middleware/validate.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import {
  uploadMedia,
  validateDestinationUploadedFiles,
} from '../../core/middleware/upload.js';
import { Permission } from '@aurevia/shared-types';
import {
  createDestinationSchema,
  updateDestinationSchema,
  destinationQuerySchema,
  createCountrySchema,
  createRegionSchema,
  addDestinationMediaSchema,
  signDestinationMediaUploadSchema,
  finalizeDestinationMediaSchema,
  updateDestinationMediaSchema,
  reorderDestinationMediaSchema,
} from '@aurevia/validation';
import * as destinationController from './destination.controller.js';

/**
 * Destination Routes — mounted at /api/v1/destinations
 *
 * IMPORTANT — route registration order:
 *   Static segments (/countries, /regions, /admin, /admin/:id) MUST be
 *   registered before dynamic segments (/:slug, /:id) to prevent Express
 *   from matching static keywords as parameter values.
 */
const router = Router();

// ═══════════════════════════════════════════════════════════
// STATIC PUBLIC ROUTES — must be before /:slug
// ═══════════════════════════════════════════════════════════

/**
 * @route   GET /api/v1/destinations/countries
 * @desc    List all active countries
 * @access  Public
 */
router.get('/countries', destinationController.listCountries);

/**
 * @route   GET /api/v1/destinations/regions
 * @desc    List active regions, optionally filtered by ?countryId=
 * @access  Public
 */
router.get('/regions', destinationController.listRegions);

// ═══════════════════════════════════════════════════════════
// ADMIN READ ROUTES — static, must be before /:slug / /:id
// ═══════════════════════════════════════════════════════════

/**
 * @route   GET /api/v1/destinations/admin
 * @desc    List all destinations (all statuses) for admin panel
 * @access  Admin — destinations:read
 */
router.get(
  '/admin',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_READ),
  validate(destinationQuerySchema, 'query'),
  destinationController.listDestinationsAdmin,
);

/**
 * @route   GET /api/v1/destinations/admin/:id
 * @desc    Get a destination by MongoDB ID for admin (any status)
 * @access  Admin — destinations:read
 */
router.get(
  '/admin/:id',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_READ),
  destinationController.getDestinationById,
);

// ═══════════════════════════════════════════════════════════
// ADMIN MUTATION ROUTES
// ═══════════════════════════════════════════════════════════

/**
 * @route   POST /api/v1/destinations
 * @desc    Create a new destination (defaults to status: draft)
 * @access  Admin — destinations:create
 */
router.post(
  '/',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(createDestinationSchema),
  destinationController.createDestination,
);

/**
 * @route   POST /api/v1/destinations/countries
 * @desc    Create a new country
 * @access  Admin — destinations:create
 */
router.post(
  '/countries',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(createCountrySchema),
  destinationController.createCountry,
);

/**
 * @route   POST /api/v1/destinations/regions
 * @desc    Create a new region under a country
 * @access  Admin — destinations:create
 */
router.post(
  '/regions',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(createRegionSchema),
  destinationController.createRegion,
);

/**
 * @route   PATCH /api/v1/destinations/:id
 * @desc    Partially update a destination (name, status, slug, etc.)
 * @access  Admin — destinations:update
 */
router.patch(
  '/:id',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_UPDATE),
  validate(updateDestinationSchema),
  destinationController.updateDestination,
);

/**
 * @route   DELETE /api/v1/destinations/:id
 * @desc    Archive a destination (soft delete — records preserved for referential integrity)
 * @access  Admin — destinations:delete
 */
router.delete(
  '/:id',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_ARCHIVE),
  destinationController.archiveDestination,
);

// ═══════════════════════════════════════════════════════════
// DESTINATION MEDIA ROUTES
// ═══════════════════════════════════════════════════════════

/**
 * @route   GET /api/v1/destinations/:destinationId/media
 * @desc    List all media for a destination
 * @access  Admin — destinations:read
 */
router.get(
  '/:destinationId/media',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_READ),
  destinationController.listDestinationMedia,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media/upload
 * @desc    Upload an image or video to a destination (single)
 * @access  Admin — destinations:create
 */
router.post(
  '/:destinationId/media/upload',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  uploadMedia.single('file'),
  validateDestinationUploadedFiles,
  destinationController.uploadDestinationMedia,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media/upload-multiple
 * @desc    Upload multiple photos and videos to a destination
 * @access  Admin — destinations:create
 */
router.post(
  '/:destinationId/media/upload-multiple',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  uploadMedia.array('files', 10),
  validateDestinationUploadedFiles,
  destinationController.uploadMultipleDestinationMedia,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media/sign-upload
 * @desc    Generate signed authorization parameters for direct client-to-cloud upload
 * @access  Admin — destinations:create
 */
router.post(
  '/:destinationId/media/sign-upload',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(signDestinationMediaUploadSchema),
  destinationController.signDestinationMediaUpload,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media/finalize
 * @desc    Verify a directly uploaded Cloudinary asset server-side and attach it to destination media
 * @access  Admin — destinations:create
 */
router.post(
  '/:destinationId/media/finalize',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(finalizeDestinationMediaSchema),
  destinationController.finalizeDestinationMedia,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media
 * @desc    Add a media item to a destination
 * @access  Admin — destinations:create
 */
router.post(
  '/:destinationId/media',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_CREATE),
  validate(addDestinationMediaSchema),
  destinationController.addDestinationMedia,
);

/**
 * @route   POST /api/v1/destinations/:destinationId/media/reorder
 * @desc    Reorder media items by providing ordered array of media IDs
 * @access  Admin — destinations:update
 */
router.post(
  '/:destinationId/media/reorder',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_UPDATE),
  validate(reorderDestinationMediaSchema),
  destinationController.reorderDestinationMedia,
);

/**
 * @route   PATCH /api/v1/destinations/:destinationId/media/:mediaId
 * @desc    Update a media item (alt, isPrimary, order, url)
 * @access  Admin — destinations:update
 */
router.patch(
  '/:destinationId/media/:mediaId',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_UPDATE),
  validate(updateDestinationMediaSchema),
  destinationController.updateDestinationMedia,
);

/**
 * @route   DELETE /api/v1/destinations/:destinationId/media/:mediaId
 * @desc    Remove a media item from a destination
 * @access  Admin — destinations:delete
 */
router.delete(
  '/:destinationId/media/:mediaId',
  authenticate,
  requireInternalRole,
  authorize(Permission.DESTINATIONS_ARCHIVE),
  destinationController.deleteDestinationMedia,
);

// ═══════════════════════════════════════════════════════════
// PUBLIC DYNAMIC ROUTES — must be LAST
// ═══════════════════════════════════════════════════════════

/**
 * @route   GET /api/v1/destinations
 * @desc    Public listing of published destinations (paginated, filterable)
 * @access  Public
 * @query   page, limit, search, regionId, countryId, isFeatured, sortBy, sortOrder
 */
router.get('/', validate(destinationQuerySchema, 'query'), destinationController.listDestinations);

/**
 * @route   GET /api/v1/destinations/:slug
 * @desc    Get a single published destination by slug
 * @access  Public
 */
router.get('/:slug', destinationController.getDestinationBySlug);

export default router;

