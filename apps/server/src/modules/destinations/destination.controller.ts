import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginated, sendNoContent } from '../../shared/utils/response.js';
import * as destinationService from './destination.service.js';
import { ValidationError } from '../../core/errors/index.js';
import type { DestinationQueryInput } from '@aurevia/validation';

/**
 * Destination Controller
 *
 * Thin layer — no business logic.
 * All logic lives in destination.service.ts.
 */

// ─── Public Controllers ────────────────────────────────────

/**
 * GET /api/v1/destinations
 * List published destinations (public access).
 */
export async function listDestinations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as DestinationQueryInput;
    const result = await destinationService.listDestinations(query);
    sendPaginated(res, result.data, result.pagination, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/destinations/countries
 * List all active countries (public access).
 */
export async function listCountries(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const countries = await destinationService.listCountries();
    sendSuccess(res, countries, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/destinations/regions
 * List active regions, optionally filtered by countryId (public access).
 */
export async function listRegions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { countryId } = req.query as { countryId?: string };
    const regions = await destinationService.listRegions(countryId);
    sendSuccess(res, regions, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/destinations/:slug
 * Get a single published destination by slug (public access).
 */
export async function getDestinationBySlug(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const slug = req.params['slug'] as string;
    const destination = await destinationService.getDestinationBySlug(slug);
    sendSuccess(res, destination, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Admin Controllers ─────────────────────────────────────

/**
 * GET /api/v1/destinations/admin
 * List all destinations for admin (all statuses, requires auth + permission).
 */
export async function listDestinationsAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as DestinationQueryInput;
    const result = await destinationService.listDestinationsAdmin(query);
    sendPaginated(res, result.data, result.pagination, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/destinations/admin/:id
 * Get a destination by MongoDB ID for admin (requires auth + permission).
 */
export async function getDestinationById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params['id'] as string;
    const destination = await destinationService.getDestinationById(id);
    sendSuccess(res, destination, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations
 * Create a new destination (requires auth + DESTINATIONS_CREATE permission).
 */
export async function createDestination(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destination = await destinationService.createDestination(req.body);
    sendSuccess(res, destination, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/destinations/:id
 * Partially update a destination (requires auth + DESTINATIONS_UPDATE permission).
 */
export async function updateDestination(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params['id'] as string;
    const destination = await destinationService.updateDestination(id, req.body);
    sendSuccess(res, destination, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/destinations/:id
 * Archive a destination (soft delete — preserves referential integrity).
 * Requires auth + DESTINATIONS_DELETE permission.
 */
export async function archiveDestination(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params['id'] as string;
    await destinationService.archiveDestination(id);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/countries
 * Create a new country (requires auth + DESTINATIONS_CREATE permission).
 */
export async function createCountry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const country = await destinationService.createCountry(req.body);
    sendSuccess(res, country, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/regions
 * Create a new region under a country (requires auth + DESTINATIONS_CREATE permission).
 */
export async function createRegion(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const region = await destinationService.createRegion(req.body);
    sendSuccess(res, region, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

// ─── Media Controllers ─────────────────────────────────────

/**
 * GET /api/v1/destinations/:destinationId/media
 * List all media for a destination.
 */
export async function listDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const media = await destinationService.listDestinationMedia(destinationId);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media/upload
 * Upload an image file to a destination.
 */
export async function uploadDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    
    if (!req.file) {
      throw new ValidationError('Validation failed', [
        { field: 'file', message: 'No image file provided' },
      ]);
    }

    const { buffer, mimetype, originalname } = req.file;
    const media = await destinationService.uploadDestinationMedia(
      destinationId,
      buffer,
      mimetype,
      originalname,
    );
    
    sendSuccess(res, media, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media/upload-multiple
 * Upload multiple images or videos directly to a destination.
 */
export async function uploadMultipleDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const files = req.files as Express.Multer.File[] | undefined;

    if (!files || files.length === 0) {
      throw new ValidationError('Validation failed', [
        { field: 'files', message: 'No media files provided' },
      ]);
    }

    const payload = files.map((f) => ({
      buffer: f.buffer,
      mimetype: f.mimetype,
      originalname: f.originalname,
    }));

    const mediaItems = await destinationService.uploadMultipleDestinationMedia(
      destinationId,
      payload,
    );

    sendSuccess(res, mediaItems, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media
 * Add a media item to a destination (by URL).
 */
export async function addDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const media = await destinationService.addDestinationMedia(destinationId, req.body);
    sendSuccess(res, media, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/destinations/:destinationId/media/:mediaId
 * Update a media item (alt, isPrimary, order, url).
 */
export async function updateDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const mediaId = req.params['mediaId'] as string;
    const media = await destinationService.updateDestinationMedia(destinationId, mediaId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/destinations/:destinationId/media/:mediaId
 * Remove a media item from a destination.
 */
export async function deleteDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const mediaId = req.params['mediaId'] as string;
    await destinationService.deleteDestinationMedia(destinationId, mediaId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media/reorder
 * Reorder media items by providing ordered array of media IDs.
 */
export async function reorderDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const media = await destinationService.reorderDestinationMedia(destinationId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media/sign-upload
 * Generate signed authorization parameters for direct client-to-cloud upload.
 */
export async function signDestinationMediaUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const result = await destinationService.getSignedUploadParams(destinationId, req.body);
    sendSuccess(res, result, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/destinations/:destinationId/media/finalize
 * Verify a direct Cloudinary upload server-side and attach its metadata atomically.
 */
export async function finalizeDestinationMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string;
    const media = await destinationService.finalizeDestinationMedia(destinationId, req.body);
    sendSuccess(res, media, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

