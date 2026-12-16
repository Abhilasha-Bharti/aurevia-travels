import { logger } from '../../core/logger/index.js';
import mongoose from 'mongoose';
import { Hotel, type IHotelDocument } from './hotel.model.js';
import { Room, type IRoomDocument } from './room.model.js';
import { Destination } from '../destinations/destination.model.js';
import { Place } from '../places/place.model.js';
import { NotFoundError, ValidationError } from '../../core/errors/index.js';
import type { CreateHotelInput, UpdateHotelInput, HotelQueryInput, CreateRoomInput, UpdateRoomInput, RoomQueryInput } from '@aurevia/validation';

async function queryHotels(query: HotelQueryInput, { publicOnly }: { publicOnly: boolean }) {
  const { page, limit, search, destinationId, placeId, category, status, sortBy, sortOrder } = query;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (publicOnly) {
    // Public routes always expose published hotels regardless of query params
    filter.status = 'published';
  } else if (status) {
    filter.status = status;
  }
  if (destinationId) filter.destinationId = destinationId;
  if (placeId) filter.placeId = placeId;
  if (category) filter.category = category;
  if (search) {
    filter.$text = { $search: search };
  }

  const sort: Record<string, 1 | -1> = {};
  if (search) {
    sort.score = { $meta: 'textScore' } as any;
  } else {
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
  }

  const [data, total] = await Promise.all([
    Hotel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
    Hotel.countDocuments(filter).exec(),
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  };
}

export async function listHotels(query: HotelQueryInput) {
  return queryHotels(query, { publicOnly: true });
}

export async function listHotelsAdmin(query: HotelQueryInput) {
  return queryHotels(query, { publicOnly: false });
}

export async function getHotelBySlug(slug: string): Promise<IHotelDocument> {
  const hotel = await Hotel.findOne({ slug, status: 'published' }).exec();
  if (!hotel) throw new NotFoundError('Hotel');
  return hotel;
}

export async function getHotelById(id: string): Promise<IHotelDocument> {
  const hotel = await Hotel.findById(id).exec();
  if (!hotel) throw new NotFoundError('Hotel');
  return hotel;
}

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

export async function createHotel(data: CreateHotelInput): Promise<IHotelDocument> {
  const destination = await Destination.findById(data.destinationId).exec();
  if (!destination) throw new ValidationError('Invalid destinationId', [{ field: 'destinationId', message: 'Destination not found' }]);

  if (data.placeId) {
    const place = await Place.findById(data.placeId).exec();
    if (!place) throw new ValidationError('Invalid placeId', [{ field: 'placeId', message: 'Place not found' }]);
    if (place.destinationId.toString() !== data.destinationId) {
      throw new ValidationError('Place mismatch', [{ field: 'placeId', message: 'Place does not belong to destination' }]);
    }
  }

  const slug = data.slug || slugify(data.name);
  const existing = await Hotel.findOne({ slug }).exec();
  if (existing) throw new ValidationError('Slug must be unique', [{ field: 'slug', message: 'Slug already in use' }]);

  const hotel = new Hotel({ ...data, slug });
  return hotel.save();
}

export async function updateHotel(id: string, data: UpdateHotelInput): Promise<IHotelDocument> {
  const hotel = await Hotel.findById(id).exec();
  if (!hotel) throw new NotFoundError('Hotel');

  if (data.destinationId && data.destinationId !== hotel.destinationId.toString()) {
    const destination = await Destination.findById(data.destinationId).exec();
    if (!destination) throw new ValidationError('Invalid destinationId', [{ field: 'destinationId', message: 'Destination not found' }]);
  }

  if (data.placeId && data.placeId !== hotel.placeId?.toString()) {
    const place = await Place.findById(data.placeId).exec();
    if (!place) throw new ValidationError('Invalid placeId', [{ field: 'placeId', message: 'Place not found' }]);
    const destId = data.destinationId || hotel.destinationId.toString();
    if (place.destinationId.toString() !== destId) {
      throw new ValidationError('Place mismatch', [{ field: 'placeId', message: 'Place does not belong to destination' }]);
    }
  }

  if (data.slug && data.slug !== hotel.slug) {
    const existing = await Hotel.findOne({ slug: data.slug }).exec();
    if (existing) throw new ValidationError('Slug must be unique', [{ field: 'slug', message: 'Slug already in use' }]);
  }

  Object.assign(hotel, data);
  return hotel.save();
}

export async function archiveHotel(id: string): Promise<void> {
  const hotel = await Hotel.findById(id).exec();
  if (!hotel) throw new NotFoundError('Hotel');
  hotel.status = 'archived';
  await hotel.save();
}

// ─── Rooms ──────────────────────────────────────────────────

async function queryRooms(hotelId: string, query: RoomQueryInput, { publicOnly }: { publicOnly: boolean }) {
  if (publicOnly) {
    const parentHotel = await Hotel.findOne({ _id: hotelId, status: 'published' }).exec();
    if (!parentHotel) {
      throw new NotFoundError('Hotel');
    }
  }

  const { page, limit, status } = query;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { hotelId };
  if (publicOnly) {
    filter.status = 'published';
  } else if (status) {
    filter.status = status;
  }

  const [data, total] = await Promise.all([
    Room.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
    Room.countDocuments(filter).exec(),
  ]);

  return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNext: page * limit < total, hasPrev: page > 1 } };
}

export async function listRooms(hotelId: string, query: RoomQueryInput) {
  return queryRooms(hotelId, query, { publicOnly: true });
}

export async function listRoomsAdmin(hotelId: string, query: RoomQueryInput) {
  return queryRooms(hotelId, query, { publicOnly: false });
}

export async function getRoomById(id: string): Promise<IRoomDocument> {
  const room = await Room.findOne({ _id: id, status: 'published' }).exec();
  if (!room) throw new NotFoundError('Room');

  const parentHotel = await Hotel.findOne({ _id: room.hotelId, status: 'published' }).exec();
  if (!parentHotel) throw new NotFoundError('Room');

  return room;
}

export async function getRoomByIdAdmin(id: string): Promise<IRoomDocument> {
  const room = await Room.findById(id).exec();
  if (!room) throw new NotFoundError('Room');
  return room;
}

export async function createRoom(hotelId: string, data: CreateRoomInput): Promise<IRoomDocument> {
  const hotel = await Hotel.findById(hotelId).exec();
  if (!hotel) throw new ValidationError('Invalid hotelId', [{ field: 'hotelId', message: 'Hotel not found' }]);

  const room = new Room({ ...data, hotelId });
  return room.save();
}

export async function updateRoom(id: string, data: UpdateRoomInput): Promise<IRoomDocument> {
  const room = await Room.findById(id).exec();
  if (!room) throw new NotFoundError('Room');

  Object.assign(room, data);
  return room.save();
}

export async function archiveRoom(id: string): Promise<void> {
  const room = await Room.findById(id).exec();
  if (!room) throw new NotFoundError('Room');
  room.status = 'archived';
  await room.save();
}


import { getMediaStorageProvider } from '../../core/media/index.js';
// ─── Hotel Media Service ─────────────────────────────

import type {
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from '@aurevia/validation';

/**
 * List all media for a hotel.
 */
export async function listHotelMedia(hotelId: string) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId)
    .select('media')
    .lean();

  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  // Return media sorted by order
  const media = (hotel.media ?? []).map((m: any) => ({
    id: m._id.toString(),
    url: m.url,
    type: m.type,
    alt: m.alt ?? '',
    order: m.order ?? 0,
    isPrimary: m.isPrimary ?? false,
  }));

  return media.sort((a: any, b: any) => a.order - b.order);
}



/**
 * Upload and add a media item to a hotel.
 */
export async function uploadHotelMedia(
  hotelId: string,
  buffer: Buffer,
  mimetype: string,
  originalname: string,
) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  const storageProvider = getMediaStorageProvider();

  // Upload to configured storage provider
  const uploaded = await storageProvider.upload({
    buffer,
    mimetype,
    originalname,
    folder: `aurevia/hotels/${hotelId}`,
  });

  // Determine order — append at end
  const maxOrder = hotel.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is the first media item, make it primary by default
  const shouldBePrimary = hotel.media.length === 0;

  hotel.media.push({
    url: uploaded.url,
    providerId: uploaded.providerId,
    type: uploaded.type || 'image',
    thumbnailUrl: uploaded.thumbnailUrl,
    alt: '', // Will be updated by user later
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  try {
    await hotel.save();
  } catch (err) {
    try {
      await storageProvider.delete(uploaded.providerId);
    } catch (cleanupErr) {
      logger.warn(
        { cleanupErr, providerId: uploaded.providerId },
        'Failed to delete orphaned asset during DB error recovery',
      );
    }
    throw err;
  }

  const added = hotel.media[hotel.media.length - 1]!;
  logger.info(
    { hotelId, mediaId: added._id, providerId: uploaded.providerId, provider: storageProvider.name },
    'Hotel media uploaded and added',
  );

  return {
    id: added._id.toString(),
    url: added.url,
    type: added.type,
    alt: added.alt,
    order: added.order,
    isPrimary: added.isPrimary,
  };
}

/**
 * Add a media item to a hotel (from existing URL).
 * If isPrimary=true, clears primary from all existing items first.
 */
export async function addHotelMedia(
  hotelId: string,
  data: AddDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  // Determine order — append at end
  const maxOrder = hotel.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is primary, clear existing primary
  if (data.isPrimary) {
    hotel.media.forEach((m) => {
      m.isPrimary = false;
    });
  }

  // If this is the first media item, make it primary by default
  const shouldBePrimary = data.isPrimary || hotel.media.length === 0;

  hotel.media.push({
    url: data.url,
    type: data.type ?? 'image',
    alt: data.alt ?? '',
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  await hotel.save();

  const added = hotel.media[hotel.media.length - 1]!;
  logger.info(
    { hotelId, mediaId: added._id },
    'Hotel media added',
  );

  return {
    id: added._id.toString(),
    url: added.url,
    type: added.type,
    alt: added.alt,
    order: added.order,
    isPrimary: added.isPrimary,
  };
}

/**
 * Update a media item (PATCH). Supports url, alt, isPrimary, order.
 * Setting isPrimary=true clears primary from all other items.
 */
export async function updateHotelMedia(
  hotelId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  const mediaItem = hotel.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  if (data.url !== undefined) mediaItem.url = data.url;
  if (data.alt !== undefined) mediaItem.alt = data.alt;
  if (data.order !== undefined) mediaItem.order = data.order;

  if (data.isPrimary === true) {
    // Clear all, then set this one
    hotel.media.forEach((m) => {
      m.isPrimary = false;
    });
    mediaItem.isPrimary = true;
  } else if (data.isPrimary === false) {
    mediaItem.isPrimary = false;
  }

  await hotel.save();
  logger.info({ hotelId, mediaId }, 'Hotel media updated');

  return {
    id: mediaItem._id.toString(),
    url: mediaItem.url,
    type: mediaItem.type,
    alt: mediaItem.alt,
    order: mediaItem.order,
    isPrimary: mediaItem.isPrimary,
  };
}

/**
 * Delete a media item from a hotel.
 * Also deletes the asset from the storage provider if a providerId exists.
 */
export async function deleteHotelMedia(
  hotelId: string,
  mediaId: string,
) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  const mediaItem = hotel.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  const providerId = mediaItem.providerId;

  // 1. Remove from hotel document
  hotel.media.pull({ _id: mediaId });
  await hotel.save();

  logger.info({ hotelId, mediaId }, 'Hotel media removed from database');

  // 2. Delete from storage provider if applicable
  if (providerId) {
    try {
      const storageProvider = getMediaStorageProvider();
      await storageProvider.delete(providerId);
      logger.info({ providerId, provider: storageProvider.name }, 'Hotel media deleted from storage provider');
    } catch (error) {
      // Don't fail the request if the provider deletion fails, as the DB is already updated
      logger.error({ error, providerId }, 'Failed to delete media from storage provider');
    }
  }
}

/**
 * Reorder media items by specifying the desired order of media IDs.
 * Each media item gets its `order` set to its index in the array.
 */
export async function reorderHotelMedia(
  hotelId: string,
  data: ReorderDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(hotelId)) {
    throw new ValidationError('Validation failed', [
      { field: 'hotelId', message: 'Invalid hotel ID format' },
    ]);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new NotFoundError('Hotel');
  }

  // Validate all IDs exist
  for (const id of data.mediaIds) {
    const found = hotel.media.id(id);
    if (!found) {
      throw new NotFoundError(`Media item ${id}`);
    }
  }

  // Update order
  data.mediaIds.forEach((id: string, index: number) => {
    const item = hotel.media.id(id);
    if (item) {
      item.order = index;
    }
  });

  await hotel.save();
  logger.info({ hotelId }, 'Hotel media reordered');

  return hotel.media
    .map((m) => ({
      id: m._id.toString(),
      url: m.url,
      type: m.type,
      alt: m.alt,
      order: m.order,
      isPrimary: m.isPrimary,
    }))
    .sort((a, b) => a.order - b.order);
}
