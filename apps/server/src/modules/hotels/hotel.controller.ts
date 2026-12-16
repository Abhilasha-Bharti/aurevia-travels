import { ValidationError } from '../../core/errors/index.js';
import { sendSuccess, sendNoContent } from '../../shared/utils/response.js';
import type { Request, Response, NextFunction } from 'express';
import * as hotelService from './hotel.service.js';

export const listHotels = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await hotelService.listHotels(req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const listHotelsAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await hotelService.listHotelsAdmin(req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const getHotelBySlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotel = await hotelService.getHotelBySlug(req.params.slug as string);
    res.json({ success: true, data: hotel });
  } catch (error) {
    next(error);
  }
};

export const getHotelById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotel = await hotelService.getHotelById(req.params.id as string);
    res.json({ success: true, data: hotel });
  } catch (error) {
    next(error);
  }
};

export const createHotel = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotel = await hotelService.createHotel(req.body);
    res.status(201).json({ success: true, data: hotel });
  } catch (error) {
    next(error);
  }
};

export const updateHotel = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotel = await hotelService.updateHotel(req.params.id as string, req.body);
    res.json({ success: true, data: hotel });
  } catch (error) {
    next(error);
  }
};

export const archiveHotel = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await hotelService.archiveHotel(req.params.id as string);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

// Rooms

export const listRooms = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await hotelService.listRooms(req.params.hotelId as string, req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const listRoomsAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await hotelService.listRoomsAdmin(req.params.hotelId as string, req.query as any);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const getRoomById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await hotelService.getRoomById(req.params.id as string);
    res.json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

export const getRoomByIdAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await hotelService.getRoomByIdAdmin(req.params.id as string);
    res.json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

export const createRoom = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await hotelService.createRoom(req.params.hotelId as string, req.body);
    res.status(201).json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

export const updateRoom = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await hotelService.updateRoom(req.params.id as string, req.body);
    res.json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

export const archiveRoom = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await hotelService.archiveRoom(req.params.id as string);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};


// ─── Media Controllers ─────────────────────────────────────

/**
 * GET /api/v1/hotels/:hotelId/media
 * List all media for a hotel.
 */
export async function listHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    const media = await hotelService.listHotelMedia(hotelId);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/hotels/:hotelId/media/upload
 * Upload an image file to a hotel.
 */
export async function uploadHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    
    if (!req.file) {
      throw new ValidationError('Validation failed', [
        { field: 'file', message: 'No image file provided' },
      ]);
    }

    const { buffer, mimetype, originalname } = req.file;
    const media = await hotelService.uploadHotelMedia(
      hotelId,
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
 * POST /api/v1/hotels/:hotelId/media
 * Add a media item to a hotel (by URL).
 */
export async function addHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    const media = await hotelService.addHotelMedia(hotelId, req.body);
    sendSuccess(res, media, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/hotels/:hotelId/media/:mediaId
 * Update a media item (alt, isPrimary, order, url).
 */
export async function updateHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    const mediaId = req.params['mediaId'] as string;
    const media = await hotelService.updateHotelMedia(hotelId, mediaId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/hotels/:hotelId/media/:mediaId
 * Remove a media item from a hotel.
 */
export async function deleteHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    const mediaId = req.params['mediaId'] as string;
    await hotelService.deleteHotelMedia(hotelId, mediaId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/hotels/:hotelId/media/reorder
 * Reorder media items by providing ordered array of media IDs.
 */
export async function reorderHotelMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const hotelId = req.params['hotelId'] as string;
    const media = await hotelService.reorderHotelMedia(hotelId, req.body);
    sendSuccess(res, media, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}
