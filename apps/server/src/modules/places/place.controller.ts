import { ValidationError } from '../../core/errors/index.js';
import { sendSuccess, sendNoContent } from '../../shared/utils/response.js';
import type { Request, Response, NextFunction } from 'express';
import * as placeService from './place.service.js';

export const listPlaces = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await placeService.listPlaces(req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const listPlacesAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await placeService.listPlacesAdmin(req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const getPlaceBySlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = await placeService.getPlaceBySlug(req.params.slug as string);
    res.json({ success: true, data: place });
  } catch (error) {
    next(error);
  }
};

export const getPlaceById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = await placeService.getPlaceById(req.params.id as string);
    res.json({ success: true, data: place });
  } catch (error) {
    next(error);
  }
};

export const createPlace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = await placeService.createPlace(req.body);
    res.status(201).json({ success: true, data: place });
  } catch (error) {
    next(error);
  }
};

export const updatePlace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = await placeService.updatePlace(req.params.id as string, req.body);
    res.json({ success: true, data: place });
  } catch (error) {
    next(error);
  }
};

export const archivePlace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await placeService.archivePlace(req.params.id as string);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};


// ─── Media Controllers ─────────────────────────────────────

/**
 * GET /api/v1/places/:placeId/media
 * List all media for a place.
 */
export async function listPlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    const media = await placeService.listPlaceMedia(placeId);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/places/:placeId/media/upload
 * Upload an image file to a place.
 */
export async function uploadPlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    
    if (!req.file) {
      throw new ValidationError('Validation failed', [
        { field: 'file', message: 'No image file provided' },
      ]);
    }

    const { buffer, mimetype, originalname } = req.file;
    const media = await placeService.uploadPlaceMedia(
      placeId,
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
 * POST /api/v1/places/:placeId/media
 * Add a media item to a place (by URL).
 */
export async function addPlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    const media = await placeService.addPlaceMedia(placeId, req.body);
    sendSuccess(res, media, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/places/:placeId/media/:mediaId
 * Update a media item (alt, isPrimary, order, url).
 */
export async function updatePlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    const mediaId = req.params['mediaId'] as string;
    const media = await placeService.updatePlaceMedia(placeId, mediaId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/places/:placeId/media/:mediaId
 * Remove a media item from a place.
 */
export async function deletePlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    const mediaId = req.params['mediaId'] as string;
    await placeService.deletePlaceMedia(placeId, mediaId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/places/:placeId/media/reorder
 * Reorder media items by providing ordered array of media IDs.
 */
export async function reorderPlaceMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const placeId = req.params['placeId'] as string;
    const media = await placeService.reorderPlaceMedia(placeId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}
