import { logger } from '../../core/logger/index.js';
import mongoose from 'mongoose';
import { Place, type IPlaceDocument } from './place.model.js';
import { Destination } from '../destinations/destination.model.js';
import { NotFoundError, ValidationError } from '../../core/errors/index.js';
import type { CreatePlaceInput, UpdatePlaceInput, PlaceQueryInput } from '@aurevia/validation';

async function queryPlaces(query: PlaceQueryInput, { publicOnly }: { publicOnly: boolean }) {
  const { page, limit, search, destinationId, type, status, sortBy, sortOrder } = query;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (publicOnly) {
    // Public routes always expose published places regardless of query params
    filter.status = 'published';
  } else if (status) {
    filter.status = status;
  }
  if (destinationId) filter.destinationId = destinationId;
  if (type) filter.type = type;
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
    Place.find(filter).sort(sort).skip(skip).limit(limit).exec(),
    Place.countDocuments(filter).exec(),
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

export async function listPlaces(query: PlaceQueryInput) {
  return queryPlaces(query, { publicOnly: true });
}

export async function listPlacesAdmin(query: PlaceQueryInput) {
  return queryPlaces(query, { publicOnly: false });
}

export async function getPlaceBySlug(slug: string): Promise<IPlaceDocument> {
  const place = await Place.findOne({ slug, status: 'published' }).exec();
  if (!place) throw new NotFoundError('Place');
  return place;
}

export async function getPlaceById(id: string): Promise<IPlaceDocument> {
  const place = await Place.findById(id).exec();
  if (!place) throw new NotFoundError('Place');
  return place;
}

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

export async function createPlace(data: CreatePlaceInput): Promise<IPlaceDocument> {
  const destination = await Destination.findById(data.destinationId).exec();
  if (!destination) throw new ValidationError('Invalid destinationId', [{ field: 'destinationId', message: 'Destination not found' }]);

  const slug = data.slug || slugify(data.name);
  const existing = await Place.findOne({ slug }).exec();
  if (existing) throw new ValidationError('Slug must be unique', [{ field: 'slug', message: 'Slug already in use' }]);

  const place = new Place({ ...data, slug });
  return place.save();
}

export async function updatePlace(id: string, data: UpdatePlaceInput): Promise<IPlaceDocument> {
  const place = await Place.findById(id).exec();
  if (!place) throw new NotFoundError('Place');

  if (data.destinationId && data.destinationId !== place.destinationId.toString()) {
    const destination = await Destination.findById(data.destinationId).exec();
    if (!destination) throw new ValidationError('Invalid destinationId', [{ field: 'destinationId', message: 'Destination not found' }]);
  }

  if (data.slug && data.slug !== place.slug) {
    const existing = await Place.findOne({ slug: data.slug }).exec();
    if (existing) throw new ValidationError('Slug must be unique', [{ field: 'slug', message: 'Slug already in use' }]);
  }

  Object.assign(place, data);
  return place.save();
}

export async function archivePlace(id: string): Promise<void> {
  const place = await Place.findById(id).exec();
  if (!place) throw new NotFoundError('Place');
  place.status = 'archived';
  await place.save();
}


import { getMediaStorageProvider } from '../../core/media/index.js';
// ─── Place Media Service ─────────────────────────────

import type {
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from '@aurevia/validation';

/**
 * List all media for a place.
 */
export async function listPlaceMedia(placeId: string) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId)
    .select('media')
    .lean();

  if (!place) {
    throw new NotFoundError('Place');
  }

  // Return media sorted by order
  const media = (place.media ?? []).map((m: any) => ({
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
 * Upload and add a media item to a place.
 */
export async function uploadPlaceMedia(
  placeId: string,
  buffer: Buffer,
  mimetype: string,
  originalname: string,
) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId);
  if (!place) {
    throw new NotFoundError('Place');
  }

  const storageProvider = getMediaStorageProvider();

  // Upload to configured storage provider
  const uploaded = await storageProvider.upload({
    buffer,
    mimetype,
    originalname,
    folder: `aurevia/places/${placeId}`,
  });

  // Determine order — append at end
  const maxOrder = place.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is the first media item, make it primary by default
  const shouldBePrimary = place.media.length === 0;

  place.media.push({
    url: uploaded.url,
    providerId: uploaded.providerId,
    type: uploaded.type || 'image',
    thumbnailUrl: uploaded.thumbnailUrl,
    alt: '', // Will be updated by user later
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  try {
    await place.save();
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

  const added = place.media[place.media.length - 1]!;
  logger.info(
    { placeId, mediaId: added._id, providerId: uploaded.providerId, provider: storageProvider.name },
    'Place media uploaded and added',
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
 * Add a media item to a place (from existing URL).
 * If isPrimary=true, clears primary from all existing items first.
 */
export async function addPlaceMedia(
  placeId: string,
  data: AddDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId);
  if (!place) {
    throw new NotFoundError('Place');
  }

  // Determine order — append at end
  const maxOrder = place.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is primary, clear existing primary
  if (data.isPrimary) {
    place.media.forEach((m) => {
      m.isPrimary = false;
    });
  }

  // If this is the first media item, make it primary by default
  const shouldBePrimary = data.isPrimary || place.media.length === 0;

  place.media.push({
    url: data.url,
    type: data.type ?? 'image',
    alt: data.alt ?? '',
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  await place.save();

  const added = place.media[place.media.length - 1]!;
  logger.info(
    { placeId, mediaId: added._id },
    'Place media added',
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
export async function updatePlaceMedia(
  placeId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId);
  if (!place) {
    throw new NotFoundError('Place');
  }

  const mediaItem = place.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  if (data.url !== undefined) mediaItem.url = data.url;
  if (data.alt !== undefined) mediaItem.alt = data.alt;
  if (data.order !== undefined) mediaItem.order = data.order;

  if (data.isPrimary === true) {
    // Clear all, then set this one
    place.media.forEach((m) => {
      m.isPrimary = false;
    });
    mediaItem.isPrimary = true;
  } else if (data.isPrimary === false) {
    mediaItem.isPrimary = false;
  }

  await place.save();
  logger.info({ placeId, mediaId }, 'Place media updated');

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
 * Delete a media item from a place.
 * Also deletes the asset from the storage provider if a providerId exists.
 */
export async function deletePlaceMedia(
  placeId: string,
  mediaId: string,
) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId);
  if (!place) {
    throw new NotFoundError('Place');
  }

  const mediaItem = place.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  const providerId = mediaItem.providerId;

  // 1. Remove from place document
  place.media.pull({ _id: mediaId });
  await place.save();

  logger.info({ placeId, mediaId }, 'Place media removed from database');

  // 2. Delete from storage provider if applicable
  if (providerId) {
    try {
      const storageProvider = getMediaStorageProvider();
      await storageProvider.delete(providerId);
      logger.info({ providerId, provider: storageProvider.name }, 'Place media deleted from storage provider');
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
export async function reorderPlaceMedia(
  placeId: string,
  data: ReorderDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(placeId)) {
    throw new ValidationError('Validation failed', [
      { field: 'placeId', message: 'Invalid place ID format' },
    ]);
  }

  const place = await Place.findById(placeId);
  if (!place) {
    throw new NotFoundError('Place');
  }

  // Validate all IDs exist
  for (const id of data.mediaIds) {
    const found = place.media.id(id);
    if (!found) {
      throw new NotFoundError(`Media item ${id}`);
    }
  }

  // Update order
  data.mediaIds.forEach((id: string, index: number) => {
    const item = place.media.id(id);
    if (item) {
      item.order = index;
    }
  });

  await place.save();
  logger.info({ placeId }, 'Place media reordered');

  return place.media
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
