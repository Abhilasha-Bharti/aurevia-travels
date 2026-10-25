import mongoose from 'mongoose';
import { Country, Region, Destination } from './destination.model.js';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from '../../core/errors/index.js';
import { logger } from '../../core/logger/index.js';
import type {
  CreateDestinationInput,
  UpdateDestinationInput,
  DestinationQueryInput,
  CreateCountryInput,
  CreateRegionInput,
} from '@aurevia/validation';

// ─── Helpers ───────────────────────────────────────────────

/**
 * Generate a URL-safe slug from a name string.
 * e.g. "Nubra Valley" → "nubra-valley"
 */
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')   // remove special chars except spaces/hyphens
    .replace(/[\s_]+/g, '-')    // spaces/underscores → hyphens
    .replace(/-+/g, '-')        // collapse multiple hyphens
    .replace(/^-|-$/g, '');     // strip leading/trailing hyphens
}

// ─── Country Service ───────────────────────────────────────

/**
 * Return all active countries, sorted by name.
 */
export async function listCountries() {
  return Country.find({ isActive: true }).sort({ name: 1 }).lean();
}

/**
 * Create a new country. Slug must be globally unique.
 */
export async function createCountry(data: CreateCountryInput) {
  const existing = await Country.findOne({
    $or: [{ slug: data.slug }, { code: data.code.toUpperCase() }],
  });
  if (existing) {
    throw new ConflictError(
      `A country with slug "${data.slug}" or code "${data.code}" already exists`,
    );
  }

  try {
    const country = await Country.create({
      name: data.name,
      code: data.code.toUpperCase(),
      slug: data.slug,
    });

    logger.info({ countryId: country._id }, 'Country created');
    return country.toJSON();
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ConflictError(
        `A country with slug "${data.slug}" or code "${data.code}" already exists`,
      );
    }
    throw error;
  }
}

// ─── Region Service ────────────────────────────────────────

/**
 * Return active regions, optionally filtered by country.
 */
export async function listRegions(countryId?: string) {
  const filter: Record<string, unknown> = { isActive: true };
  if (countryId) {
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Invalid country ID format' },
      ]);
    }
    filter.country = new mongoose.Types.ObjectId(countryId);
  }
  return Region.find(filter).sort({ name: 1 }).lean();
}

/**
 * Create a new region under a country.
 */
export async function createRegion(data: CreateRegionInput) {
  if (!mongoose.Types.ObjectId.isValid(data.countryId)) {
    throw new ValidationError('Validation failed', [
      { field: 'countryId', message: 'Invalid country ID format' },
    ]);
  }

  const country = await Country.findById(data.countryId);
  if (!country) {
    throw new NotFoundError('Country');
  }

  const existing = await Region.findOne({ slug: data.slug });
  if (existing) {
    throw new ConflictError(`A region with slug "${data.slug}" already exists`);
  }

  try {
    const region = await Region.create({
      name: data.name,
      slug: data.slug,
      country: new mongoose.Types.ObjectId(data.countryId),
      description: data.description,
    });

    logger.info({ regionId: region._id, countryId: data.countryId }, 'Region created');
    return region.toJSON();
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ConflictError(`A region with slug "${data.slug}" already exists`);
    }
    throw error;
  }
}

// ─── Destination Service ───────────────────────────────────

/**
 * Public destination listing — only published destinations.
 * Supports pagination, search, and filters.
 */
export async function listDestinations(query: DestinationQueryInput) {
  const {
    page,
    limit,
    search,
    regionId,
    countryId,
    isFeatured,
    sortBy = 'sortOrder',
    sortOrder: sortDir = 'asc',
  } = query;

  // Public always filters to published only
  const filter: Record<string, unknown> = { status: 'published' };

  if (search) {
    filter.$text = { $search: search };
  }
  if (regionId) {
    if (!mongoose.Types.ObjectId.isValid(regionId)) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Invalid region ID format' },
      ]);
    }
    filter.region = new mongoose.Types.ObjectId(regionId);
  }
  if (countryId) {
    // Must join through Region — find region IDs for the country first
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Invalid country ID format' },
      ]);
    }
    const regionIds = await Region.find({
      country: new mongoose.Types.ObjectId(countryId),
      isActive: true,
    }).distinct('_id');
    filter.region = { $in: regionIds };
  }
  if (isFeatured !== undefined) {
    filter.isFeatured = isFeatured;
  }

  const skip = (page - 1) * limit;
  const sortField = sortBy === 'sortOrder' ? 'sortOrder' : sortBy === 'name' ? 'name' : 'createdAt';
  const sortValue = sortDir === 'asc' ? 1 : -1;

  const [data, total] = await Promise.all([
    Destination.find(filter)
      .sort({ [sortField]: sortValue })
      .skip(skip)
      .limit(limit)
      .lean(),
    Destination.countDocuments(filter),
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

/**
 * Admin destination listing — all statuses.
 */
export async function listDestinationsAdmin(query: DestinationQueryInput) {
  const {
    page,
    limit,
    search,
    regionId,
    countryId,
    status,
    isFeatured,
    sortBy = 'createdAt',
    sortOrder: sortDir = 'desc',
  } = query;

  const filter: Record<string, unknown> = {};

  if (search) {
    filter.$text = { $search: search };
  }
  if (status) {
    filter.status = status;
  }
  if (regionId) {
    if (!mongoose.Types.ObjectId.isValid(regionId)) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Invalid region ID format' },
      ]);
    }
    filter.region = new mongoose.Types.ObjectId(regionId);
  }
  if (countryId) {
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Invalid country ID format' },
      ]);
    }
    const regionIds = await Region.find({
      country: new mongoose.Types.ObjectId(countryId),
    }).distinct('_id');
    filter.region = { $in: regionIds };
  }
  if (isFeatured !== undefined) {
    filter.isFeatured = isFeatured;
  }

  const skip = (page - 1) * limit;
  const sortField = sortBy === 'sortOrder' ? 'sortOrder' : sortBy === 'name' ? 'name' : 'createdAt';
  const sortValue = sortDir === 'asc' ? 1 : -1;

  const [data, total] = await Promise.all([
    Destination.find(filter)
      .sort({ [sortField]: sortValue })
      .skip(skip)
      .limit(limit)
      .lean(),
    Destination.countDocuments(filter),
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

/**
 * Public: get a single published destination by slug.
 */
export async function getDestinationBySlug(slug: string) {
  const destination = await Destination.findOne({ slug, status: 'published' }).lean();
  if (!destination) {
    throw new NotFoundError('Destination');
  }
  return destination;
}

/**
 * Admin: get a destination by ID regardless of status.
 */
export async function getDestinationById(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError('Validation failed', [
      { field: 'id', message: 'Invalid destination ID format' },
    ]);
  }
  const destination = await Destination.findById(id).lean();
  if (!destination) {
    throw new NotFoundError('Destination');
  }
  return destination;
}

/**
 * Create a new destination.
 * Auto-generates slug from name if not provided.
 * Validates slug uniqueness.
 */
export async function createDestination(data: CreateDestinationInput) {
  if (!mongoose.Types.ObjectId.isValid(data.regionId)) {
    throw new ValidationError('Validation failed', [
      { field: 'regionId', message: 'Invalid region ID format' },
    ]);
  }

  const region = await Region.findById(data.regionId);
  if (!region) {
    throw new NotFoundError('Region');
  }

  // Auto-generate slug from name if not provided
  const slug = data.slug ?? generateSlug(data.name);

  // Enforce slug uniqueness
  const existing = await Destination.findOne({ slug });
  if (existing) {
    throw new ConflictError(`A destination with slug "${slug}" already exists`);
  }

  try {
    const destination = await Destination.create({
      name: data.name,
      slug,
      region: new mongoose.Types.ObjectId(data.regionId),
      description: data.description,
      shortDescription: data.shortDescription,
      coordinates: data.coordinates,
      coverImage: data.coverImage,
      images: data.images ?? [],
      status: data.status ?? 'draft',
      isFeatured: data.isFeatured ?? false,
      sortOrder: data.sortOrder ?? 0,
      bestTimeToVisit: data.bestTimeToVisit ?? [],
      altitude: data.altitude,
      tags: data.tags ?? [],
      seoTitle: data.seoTitle,
      seoDescription: data.seoDescription,
    });

    logger.info({ destinationId: destination._id, slug }, 'Destination created');
    return destination.toJSON();
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ConflictError(`A destination with slug "${slug}" already exists`);
    }
    throw error;
  }
}

/**
 * Partially update a destination (PATCH).
 * If slug is being changed, validates uniqueness.
 */
export async function updateDestination(id: string, data: UpdateDestinationInput) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError('Validation failed', [
      { field: 'id', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(id);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  // If region is being updated, verify it exists
  if (data.regionId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(data.regionId)) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Invalid region ID format' },
      ]);
    }
    const region = await Region.findById(data.regionId);
    if (!region) {
      throw new NotFoundError('Region');
    }
  }

  // If slug is being changed, check it's still unique
  let newSlug = data.slug;
  if (data.name && !data.slug) {
    // Name changed but no explicit slug — auto-generate
    newSlug = generateSlug(data.name);
  }
  if (newSlug && newSlug !== destination.slug) {
    const conflict = await Destination.findOne({ slug: newSlug, _id: { $ne: id } });
    if (conflict) {
      throw new ConflictError(`A destination with slug "${newSlug}" already exists`);
    }
  }

  const updatePayload: Record<string, unknown> = {
    ...(data.name !== undefined && { name: data.name }),
    ...(newSlug !== undefined && { slug: newSlug }),
    ...(data.regionId !== undefined && {
      region: new mongoose.Types.ObjectId(data.regionId),
    }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.shortDescription !== undefined && { shortDescription: data.shortDescription }),
    ...(data.coordinates !== undefined && { coordinates: data.coordinates }),
    ...(data.coverImage !== undefined && { coverImage: data.coverImage }),
    ...(data.images !== undefined && { images: data.images }),
    ...(data.status !== undefined && { status: data.status }),
    ...(data.isFeatured !== undefined && { isFeatured: data.isFeatured }),
    ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
    ...(data.bestTimeToVisit !== undefined && { bestTimeToVisit: data.bestTimeToVisit }),
    ...(data.altitude !== undefined && { altitude: data.altitude }),
    ...(data.tags !== undefined && { tags: data.tags }),
    ...(data.seoTitle !== undefined && { seoTitle: data.seoTitle }),
    ...(data.seoDescription !== undefined && { seoDescription: data.seoDescription }),
  };

  try {
    const updated = await Destination.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { new: true, runValidators: true },
    ).lean();

    logger.info({ destinationId: id }, 'Destination updated');
    return updated;
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ConflictError(`A destination with slug "${newSlug || destination.slug}" already exists`);
    }
    throw error;
  }
}

/**
 * Archive a destination (soft delete).
 *
 * Sets status = 'archived'.
 * Does NOT hard-delete the record — preserves referential integrity
 * for future hotel, package, booking, and trip references.
 *
 * Admin UI should label this action as "Delete" for simplicity,
 * but the data is retained in the database.
 */
export async function archiveDestination(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError('Validation failed', [
      { field: 'id', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(id);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  if (destination.status === 'archived') {
    throw new ConflictError('Destination is already archived');
  }

  await Destination.findByIdAndUpdate(id, {
    $set: { status: 'archived' },
  });

  logger.info({ destinationId: id }, 'Destination archived');
}

// ─── Destination Media Service ─────────────────────────────

import type {
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from '@aurevia/validation';

/**
 * List all media for a destination.
 */
export async function listDestinationMedia(destinationId: string) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId)
    .select('media')
    .lean();

  if (!destination) {
    throw new NotFoundError('Destination');
  }

  // Return media sorted by order
  const media = (destination.media ?? []).map((m: any) => ({
    id: m._id.toString(),
    url: m.url,
    type: m.type,
    alt: m.alt ?? '',
    order: m.order ?? 0,
    isPrimary: m.isPrimary ?? false,
  }));

  return media.sort((a: any, b: any) => a.order - b.order);
}

import path from 'path';
import { getMediaStorageProvider } from '../../core/media/index.js';

/**
 * Upload and add a media item to a destination.
 */
export async function uploadDestinationMedia(
  destinationId: string,
  buffer: Buffer,
  mimetype: string,
  originalname: string,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  const storageProvider = getMediaStorageProvider();

  // Upload to configured storage provider
  const uploaded = await storageProvider.upload({
    buffer,
    mimetype,
    originalname,
    folder: `aurevia/destinations/${destinationId}`,
  });

  // Determine order — append at end
  const maxOrder = destination.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is the first media item, make it primary by default
  const shouldBePrimary = destination.media.length === 0;

  const cleanAlt = path.parse(originalname).name.replace(/[-_]/g, ' ').trim();

  destination.media.push({
    url: uploaded.url,
    providerId: uploaded.providerId,
    type: uploaded.type,
    thumbnailUrl: uploaded.thumbnailUrl,
    alt: cleanAlt,
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  try {
    await destination.save();
  } catch (err) {
    // Clean up uploaded asset if DB save fails
    try {
      await storageProvider.delete(uploaded.providerId);
    } catch (cleanupErr) {
      logger.warn({ cleanupErr, providerId: uploaded.providerId }, 'Failed to delete orphaned asset during DB error recovery');
    }
    throw err;
  }

  const added = destination.media[destination.media.length - 1]!;
  logger.info(
    { destinationId, mediaId: added._id, providerId: uploaded.providerId, provider: storageProvider.name },
    'Destination media uploaded and added',
  );

  return {
    id: added._id.toString(),
    url: added.url,
    type: added.type,
    alt: added.alt,
    order: added.order,
    isPrimary: added.isPrimary,
    thumbnailUrl: added.thumbnailUrl,
  };
}

/**
 * Upload multiple media items directly to a destination.
 */
export async function uploadMultipleDestinationMedia(
  destinationId: string,
  files: Array<{ buffer: Buffer; mimetype: string; originalname: string }>,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  if (!files || files.length === 0) {
    throw new ValidationError('Validation failed', [
      { field: 'files', message: 'At least one file is required for upload' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  const storageProvider = getMediaStorageProvider();
  const uploadedAssets: Array<{
    url: string;
    providerId: string;
    type: 'image' | 'video';
    thumbnailUrl?: string;
    originalname: string;
  }> = [];

  let nextOrder =
    destination.media.reduce((max, m) => Math.max(max, m.order ?? 0), -1) + 1;

  try {
    for (const file of files) {
      const uploaded = await storageProvider.upload({
        buffer: file.buffer,
        mimetype: file.mimetype,
        originalname: file.originalname,
        folder: `aurevia/destinations/${destinationId}`,
      });

      uploadedAssets.push({
        url: uploaded.url,
        providerId: uploaded.providerId,
        type: uploaded.type,
        thumbnailUrl: uploaded.thumbnailUrl,
        originalname: file.originalname,
      });
    }

    const hasExistingPrimary = destination.media.some((m) => m.isPrimary);
    let primaryAssigned = hasExistingPrimary;

    for (const asset of uploadedAssets) {
      const isPrimary = !primaryAssigned;
      if (isPrimary) primaryAssigned = true;

      const cleanAlt = path.parse(asset.originalname).name.replace(/[-_]/g, ' ').trim();

      destination.media.push({
        url: asset.url,
        providerId: asset.providerId,
        type: asset.type,
        thumbnailUrl: asset.thumbnailUrl,
        alt: cleanAlt,
        order: nextOrder++,
        isPrimary,
      } as any);
    }

    await destination.save();

    logger.info(
      { destinationId, count: uploadedAssets.length, provider: storageProvider.name },
      'Multiple destination media files uploaded and persisted',
    );

    return destination.media.slice(-uploadedAssets.length).map((m) => ({
      id: m._id.toString(),
      url: m.url,
      type: m.type,
      alt: m.alt,
      order: m.order,
      isPrimary: m.isPrimary,
      thumbnailUrl: m.thumbnailUrl,
    }));
  } catch (error) {
    logger.error({ error, destinationId }, 'Upload batch failed; cleaning up uploaded assets to prevent orphans');
    for (const asset of uploadedAssets) {
      try {
        await storageProvider.delete(asset.providerId);
      } catch (cleanupErr) {
        logger.warn({ cleanupErr, providerId: asset.providerId }, 'Failed to delete orphaned asset during error recovery');
      }
    }
    throw error;
  }
}

/**
 * Add a media item to a destination (from existing URL).
 * If isPrimary=true, clears primary from all existing items first.
 */
export async function addDestinationMedia(
  destinationId: string,
  data: AddDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  // Determine order — append at end
  const maxOrder = destination.media.reduce(
    (max, m) => Math.max(max, m.order ?? 0),
    -1,
  );

  // If this is primary, clear existing primary
  if (data.isPrimary) {
    destination.media.forEach((m) => {
      m.isPrimary = false;
    });
  }

  // If this is the first media item, make it primary by default
  const shouldBePrimary = data.isPrimary || destination.media.length === 0;

  destination.media.push({
    url: data.url,
    type: data.type ?? 'image',
    alt: data.alt ?? '',
    order: maxOrder + 1,
    isPrimary: shouldBePrimary,
  } as any);

  await destination.save();

  const added = destination.media[destination.media.length - 1]!;
  logger.info(
    { destinationId, mediaId: added._id },
    'Destination media added',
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
export async function updateDestinationMedia(
  destinationId: string,
  mediaId: string,
  data: UpdateDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  const mediaItem = destination.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  if (data.url !== undefined) mediaItem.url = data.url;
  if (data.alt !== undefined) mediaItem.alt = data.alt;
  if (data.order !== undefined) mediaItem.order = data.order;

  if (data.isPrimary === true) {
    // Clear all, then set this one
    destination.media.forEach((m) => {
      m.isPrimary = false;
    });
    mediaItem.isPrimary = true;
  } else if (data.isPrimary === false) {
    mediaItem.isPrimary = false;
  }

  await destination.save();
  logger.info({ destinationId, mediaId }, 'Destination media updated');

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
 * Delete a media item from a destination.
 * Also deletes the asset from the storage provider if a providerId exists.
 */
export async function deleteDestinationMedia(
  destinationId: string,
  mediaId: string,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  const mediaItem = destination.media.id(mediaId);
  if (!mediaItem) {
    throw new NotFoundError('Media item');
  }

  const wasPrimary = mediaItem.isPrimary;
  const providerId = mediaItem.providerId;

  // 1. Remove from destination document
  destination.media.pull({ _id: mediaId });

  // If the deleted asset was primary and other items remain, promote the first remaining item
  if (wasPrimary && destination.media.length > 0) {
    destination.media[0]!.isPrimary = true;
  }

  await destination.save();

  logger.info({ destinationId, mediaId }, 'Destination media removed from database');

  // 2. Delete from external provider if applicable
  if (providerId) {
    try {
      const storageProvider = getMediaStorageProvider();
      await storageProvider.delete(providerId);
      logger.info({ providerId, provider: storageProvider.name }, 'Destination media deleted from storage provider');
    } catch (error) {
      // Don't fail the request if the provider deletion fails, as the DB is already updated
      logger.error({ error, providerId }, 'Failed to delete media from storage provider');
    }
  }
}

/**
 * Generate short-lived signed upload authorization for direct client-to-cloud upload.
 */
export async function getSignedUploadParams(
  destinationId: string,
  resourceType: 'image' | 'video' = 'image',
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  const provider = getMediaStorageProvider();
  if (provider.name === 'cloudinary' && provider.signUpload && provider.isConfigured()) {
    const signed = await provider.signUpload(destinationId, resourceType);
    return {
      directUploadAvailable: true,
      ...signed,
    };
  }

  return {
    directUploadAvailable: false,
    message:
      'Direct-to-cloud signed upload is only active when Cloudinary credentials are configured. Use standard server upload endpoint.',
  };
}

/**
 * Reorder media items by specifying the desired order of media IDs.
 * Each media item gets its `order` set to its index in the array.
 */
export async function reorderDestinationMedia(
  destinationId: string,
  data: ReorderDestinationMediaInput,
) {
  if (!mongoose.Types.ObjectId.isValid(destinationId)) {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Invalid destination ID format' },
    ]);
  }

  const destination = await Destination.findById(destinationId);
  if (!destination) {
    throw new NotFoundError('Destination');
  }

  // Validate all IDs exist
  for (const id of data.mediaIds) {
    const found = destination.media.id(id);
    if (!found) {
      throw new NotFoundError(`Media item ${id}`);
    }
  }

  // Update order
  data.mediaIds.forEach((id, index) => {
    const item = destination.media.id(id);
    if (item) {
      item.order = index;
    }
  });

  await destination.save();
  logger.info({ destinationId }, 'Destination media reordered');

  return destination.media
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
