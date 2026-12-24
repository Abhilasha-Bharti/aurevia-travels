import mongoose from 'mongoose';
import { Country, Region, Destination } from './destination.model.js';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  InternalError,
} from '../../core/errors/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../core/logger/index.js';
import {
  DESTINATION_MEDIA_IMAGE_FORMATS,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_VIDEO_FORMATS,
  type CreateDestinationInput,
  type UpdateDestinationInput,
  type DestinationQueryInput,
  type CreateCountryInput,
  type CreateRegionInput,
  type SignDestinationMediaUploadInput,
  type FinalizeDestinationMediaInput,
} from '@aurevia/validation';

// ─── Serialization Helper ───────────────────────────────────

/**
 * Normalize `.lean()` Mongoose documents so consumers always receive `id`
 * alongside stringified reference IDs matching `toJSON()` schema output.
 */
function serializeLeanEntity<T extends object>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc;
  const out: Record<string, unknown> = { ...(doc as Record<string, unknown>) };

  if (typeof out.id !== 'string' && out._id !== undefined && out._id !== null) {
    out.id = String(out._id);
  }
  if (out.country !== undefined && out.country !== null) {
    out.country =
      typeof out.country === 'object' && '_id' in (out.country as object)
        ? String((out.country as { _id: unknown })._id)
        : String(out.country);
  }
  if (out.region !== undefined && out.region !== null) {
    out.region =
      typeof out.region === 'object' && '_id' in (out.region as object)
        ? String((out.region as { _id: unknown })._id)
        : String(out.region);
  }
  if (Array.isArray(out.media)) {
    out.media = out.media.map((m) => {
      if (!m || typeof m !== 'object') return m;
      const item = m as Record<string, unknown>;
      return {
        ...item,
        id:
          typeof item.id === 'string'
            ? item.id
            : item._id !== undefined && item._id !== null
              ? String(item._id)
              : '',
      };
    });
  }

  return out as T;
}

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
 * Return all active countries, ordered by display order then name.
 */
export async function listCountries() {
  const countries = await Country.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  return countries.map((c) => serializeLeanEntity(c));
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
      alpha3Code: data.alpha3Code?.toUpperCase(),
      slug: data.slug,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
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
 * Return active regions, optionally filtered by country, ordered by sortOrder then name.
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
  const regions = await Region.find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  return regions.map((r) => serializeLeanEntity(r));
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

  const normalizedCode = data.code?.trim().toUpperCase();
  const conflictOr: Record<string, unknown>[] = [{ slug: data.slug }];
  if (normalizedCode) {
    conflictOr.push({
      country: new mongoose.Types.ObjectId(data.countryId),
      code: normalizedCode,
    });
  }

  const existing = await Region.findOne({ $or: conflictOr });
  if (existing) {
    throw new ConflictError(
      existing.slug === data.slug
        ? `A region with slug "${data.slug}" already exists`
        : `A region with code "${normalizedCode}" already exists for this country`,
    );
  }

  try {
    const region = await Region.create({
      name: data.name,
      slug: data.slug,
      country: new mongoose.Types.ObjectId(data.countryId),
      code: normalizedCode,
      type: data.type ?? 'REGION',
      description: data.description,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
    });

    logger.info({ regionId: region._id, countryId: data.countryId }, 'Region created');
    return region.toJSON();
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ConflictError(
        `A region with slug "${data.slug}" or code "${normalizedCode ?? ''}" already exists`,
      );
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
    // Match destinations linked via active regions OR directly to a subdivision-free country
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Invalid country ID format' },
      ]);
    }
    const countryObjId = new mongoose.Types.ObjectId(countryId);
    const regionIds = await Region.find({
      country: countryObjId,
      isActive: true,
    }).distinct('_id');
    filter.$or = [{ region: { $in: regionIds } }, { country: countryObjId }];
  }
  if (isFeatured !== undefined) {
    filter.isFeatured = isFeatured;
  }

  const skip = (page - 1) * limit;
  const sortField = sortBy === 'sortOrder' ? 'sortOrder' : sortBy === 'name' ? 'name' : 'createdAt';
  const sortValue = sortDir === 'asc' ? 1 : -1;

  const [rawData, total] = await Promise.all([
    Destination.find(filter)
      .sort({ [sortField]: sortValue })
      .skip(skip)
      .limit(limit)
      .lean(),
    Destination.countDocuments(filter),
  ]);

  return {
    data: rawData.map((d) => serializeLeanEntity(d)),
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
    const countryObjId = new mongoose.Types.ObjectId(countryId);
    const regionIds = await Region.find({
      country: countryObjId,
    }).distinct('_id');
    filter.$or = [{ region: { $in: regionIds } }, { country: countryObjId }];
  }
  if (isFeatured !== undefined) {
    filter.isFeatured = isFeatured;
  }

  const skip = (page - 1) * limit;
  const sortField = sortBy === 'sortOrder' ? 'sortOrder' : sortBy === 'name' ? 'name' : 'createdAt';
  const sortValue = sortDir === 'asc' ? 1 : -1;

  const [rawData, total] = await Promise.all([
    Destination.find(filter)
      .sort({ [sortField]: sortValue })
      .skip(skip)
      .limit(limit)
      .lean(),
    Destination.countDocuments(filter),
  ]);

  return {
    data: rawData.map((d) => serializeLeanEntity(d)),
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
  return serializeLeanEntity(destination);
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
  return serializeLeanEntity(destination);
}

/**
 * Create a new destination.
 * Auto-generates slug from name if not provided.
 * Supports Region-linked destinations as well as direct Country links
 * when a Country has zero active Region subdivisions.
 */
export async function createDestination(data: CreateDestinationInput) {
  if (!data.countryId || !mongoose.Types.ObjectId.isValid(data.countryId)) {
    throw new ValidationError('Validation failed', [
      {
        field: 'countryId',
        message: data.countryId ? 'Invalid country ID format' : 'Country is required',
      },
    ]);
  }

  const country = await Country.findById(data.countryId);
  if (!country) {
    throw new NotFoundError('Country');
  }
  if (country.isActive === false) {
    throw new ValidationError('Validation failed', [
      { field: 'countryId', message: 'Selected country is inactive' },
    ]);
  }

  const resolvedCountryObjId = new mongoose.Types.ObjectId(data.countryId);
  let resolvedRegionObjId: mongoose.Types.ObjectId | undefined;

  if (data.regionId) {
    if (!mongoose.Types.ObjectId.isValid(data.regionId)) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Invalid region ID format' },
      ]);
    }

    const region = await Region.findById(data.regionId);
    if (!region) {
      throw new NotFoundError('Region');
    }
    if (region.isActive === false) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Selected region is inactive' },
      ]);
    }

    if (!region.country || String(region.country) !== data.countryId) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Selected region does not belong to the chosen country' },
      ]);
    }

    resolvedRegionObjId = new mongoose.Types.ObjectId(data.regionId);
  } else {
    const activeRegionCount = await Region.countDocuments({
      country: resolvedCountryObjId,
      isActive: true,
    });
    if (activeRegionCount > 0) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Region is required for countries with subdivisions' },
      ]);
    }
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
      ...(resolvedRegionObjId && { region: resolvedRegionObjId }),
      ...(resolvedCountryObjId && { country: resolvedCountryObjId }),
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

  let updatedRegionObjId: mongoose.Types.ObjectId | undefined;
  let updatedCountryObjId: mongoose.Types.ObjectId | undefined;
  let unsetRegion = false;

  if (data.countryId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(data.countryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Invalid country ID format' },
      ]);
    }
    const country = await Country.findById(data.countryId);
    if (!country) {
      throw new NotFoundError('Country');
    }
    if (country.isActive === false) {
      throw new ValidationError('Validation failed', [
        { field: 'countryId', message: 'Selected country is inactive' },
      ]);
    }
    updatedCountryObjId = new mongoose.Types.ObjectId(data.countryId);
  }

  // If region is being updated, verify it exists and stays aligned with countryId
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
    if (region.isActive === false) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Selected region is inactive' },
      ]);
    }

    const expectedCountryId =
      data.countryId !== undefined
        ? data.countryId
        : destination.country
          ? String(destination.country)
          : undefined;

    if (expectedCountryId && (!region.country || String(region.country) !== expectedCountryId)) {
      throw new ValidationError('Validation failed', [
        { field: 'regionId', message: 'Selected region does not belong to the chosen country' },
      ]);
    }

    updatedRegionObjId = new mongoose.Types.ObjectId(data.regionId);
    if (!updatedCountryObjId && region.country && mongoose.Types.ObjectId.isValid(String(region.country))) {
      updatedCountryObjId = new mongoose.Types.ObjectId(String(region.country));
    }
  } else if (data.countryId !== undefined && updatedCountryObjId) {
    const activeRegionCount = await Region.countDocuments({
      country: updatedCountryObjId,
      isActive: true,
    });
    if (activeRegionCount > 0) {
      const currentRegion = destination.region ? await Region.findById(destination.region) : null;
      if (!currentRegion || String(currentRegion.country) !== data.countryId) {
        throw new ValidationError('Validation failed', [
          { field: 'regionId', message: 'Region is required for countries with subdivisions' },
        ]);
      }
    } else if (destination.region) {
      unsetRegion = true;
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
    ...(updatedRegionObjId !== undefined && { region: updatedRegionObjId }),
    ...(updatedCountryObjId !== undefined && { country: updatedCountryObjId }),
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

  const updateOps: Record<string, unknown> = { $set: updatePayload };
  if (unsetRegion) {
    updateOps.$unset = { region: 1 };
  }

  try {
    const updated = await Destination.findByIdAndUpdate(
      id,
      updateOps,
      { new: true, runValidators: true },
    ).lean();

    logger.info({ destinationId: id }, 'Destination updated');
    return updated ? serializeLeanEntity(updated) : updated;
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

  // Return media sorted by order (preserving thumbnailUrl for video assets)
  const media = (destination.media ?? []).map((m: any) => ({
    id: m._id.toString(),
    url: m.url,
    type: m.type,
    alt: m.alt ?? '',
    order: m.order ?? 0,
    isPrimary: m.isPrimary ?? false,
    ...(m.thumbnailUrl ? { thumbnailUrl: m.thumbnailUrl } : {}),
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
  input: SignDestinationMediaUploadInput | 'image' | 'video' = { resourceType: 'image' },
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
  if (destination.status === 'archived') {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Cannot upload media to an archived destination' },
    ]);
  }

  const resourceType: 'image' | 'video' =
    typeof input === 'string' ? input : input.resourceType ?? 'image';

  if (typeof input === 'object' && input.bytes !== undefined) {
    const maxBytes =
      resourceType === 'image'
        ? DESTINATION_MEDIA_MAX_IMAGE_BYTES
        : DESTINATION_MEDIA_MAX_VIDEO_BYTES;
    const maxMiB =
      resourceType === 'image'
        ? DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB
        : DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB;
    if (input.bytes > maxBytes) {
      throw new ValidationError('Validation failed', [
        {
          field: 'bytes',
          message: `Selected ${resourceType} exceeds maximum allowed size of ${maxMiB} MB`,
        },
      ]);
    }
  }

  const provider = getMediaStorageProvider();
  if (provider.name === 'cloudinary' && provider.signUpload && provider.isConfigured()) {
    const signed = await provider.signUpload(destinationId, resourceType);
    return {
      directUploadAvailable: true as const,
      ...signed,
    };
  }

  // Never silently fall back to ephemeral local uploads in production/staging
  if (env.isProduction) {
    throw new InternalError(
      'Direct Cloudinary upload requires valid Cloudinary credentials in production.',
    );
  }

  return {
    directUploadAvailable: false as const,
    message:
      'Direct-to-cloud signed upload is only active when Cloudinary credentials are configured. Use standard server upload endpoint.',
  };
}

function assertValidCloudinaryDeliveryUrl(
  rawUrl: string,
  expectedCloudName: string,
  field: 'url' | 'thumbnailUrl' = 'url',
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ValidationError('Validation failed', [
      { field, message: 'Media URL must be a valid URL' },
    ]);
  }

  if (parsed.protocol !== 'https:') {
    throw new ValidationError('Validation failed', [
      { field, message: 'Cloudinary delivery URL must use HTTPS' },
    ]);
  }

  if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
    throw new ValidationError('Validation failed', [
      { field, message: 'Media URL host must be res.cloudinary.com' },
    ]);
  }

  const firstSegment = parsed.pathname.split('/').filter(Boolean)[0];
  if (!firstSegment || firstSegment !== expectedCloudName) {
    throw new ValidationError('Validation failed', [
      { field, message: 'Media URL cloud name does not match configured Cloudinary account' },
    ]);
  }

  return parsed;
}

/**
 * Verify a directly uploaded Cloudinary asset against Cloudinary Admin API
 * and attach it atomically to the Destination media array.
 */
export async function finalizeDestinationMedia(
  destinationId: string,
  data: FinalizeDestinationMediaInput,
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
  if (destination.status === 'archived') {
    throw new ValidationError('Validation failed', [
      { field: 'destinationId', message: 'Cannot attach media to an archived destination' },
    ]);
  }

  const provider = getMediaStorageProvider();
  const configuredCloudName = env.cloudinary.cloudName?.trim();
  if (
    provider.name !== 'cloudinary' ||
    !provider.isConfigured() ||
    !provider.verifyUploadedAsset ||
    !configuredCloudName
  ) {
    throw new InternalError(
      'Direct Cloudinary upload finalization requires configured Cloudinary credentials.',
    );
  }

  // Validate delivery URL host and configured account cloud name
  assertValidCloudinaryDeliveryUrl(data.url, configuredCloudName, 'url');
  if (data.thumbnailUrl) {
    assertValidCloudinaryDeliveryUrl(data.thumbnailUrl, configuredCloudName, 'thumbnailUrl');
  }

  // Validate destination-scoped providerId prefix
  const scopedPrefix = `${data.type}:aurevia/destinations/${destinationId}/`;
  if (!data.providerId.startsWith(scopedPrefix)) {
    throw new ValidationError('Validation failed', [
      {
        field: 'providerId',
        message: 'Provider ID does not belong to the target destination folder',
      },
    ]);
  }
  const expectedPublicId = data.providerId.slice(data.type.length + 1);

  // Reject duplicate finalization early
  if (destination.media.some((m) => m.providerId === data.providerId)) {
    throw new ConflictError('This media asset has already been finalized for this destination');
  }

  // Verify authoritative asset metadata directly from Cloudinary API (never trust client bytes/format blindly)
  const verified = await provider.verifyUploadedAsset(expectedPublicId, data.type);

  if (
    verified.publicId !== expectedPublicId ||
    !verified.publicId.startsWith(`aurevia/destinations/${destinationId}/`)
  ) {
    throw new ValidationError('Upload verification failed', [
      { field: 'providerId', message: 'Verified Cloudinary asset public ID does not match scope' },
    ]);
  }

  if (verified.resourceType !== data.type) {
    throw new ValidationError('Upload verification failed', [
      { field: 'type', message: 'Verified Cloudinary resource type does not match declared media type' },
    ]);
  }

  const allowedFormats: readonly string[] =
    verified.resourceType === 'video'
      ? DESTINATION_MEDIA_VIDEO_FORMATS
      : DESTINATION_MEDIA_IMAGE_FORMATS;
  if (!allowedFormats.includes(verified.format)) {
    throw new ValidationError('Upload verification failed', [
      {
        field: 'format',
        message: `Verified Cloudinary format "${verified.format}" is not allowed for ${verified.resourceType}`,
      },
    ]);
  }

  const maxBytes =
    verified.resourceType === 'video'
      ? DESTINATION_MEDIA_MAX_VIDEO_BYTES
      : DESTINATION_MEDIA_MAX_IMAGE_BYTES;
  if (!Number.isFinite(verified.bytes) || verified.bytes <= 0 || verified.bytes > maxBytes) {
    const maxMiB =
      verified.resourceType === 'video'
        ? DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB
        : DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB;
    throw new ValidationError('Upload verification failed', [
      {
        field: 'bytes',
        message: `Verified Cloudinary ${verified.resourceType} size exceeds limit of ${maxMiB} MB`,
      },
    ]);
  }

  assertValidCloudinaryDeliveryUrl(verified.secureUrl, configuredCloudName, 'url');
  if (verified.thumbnailUrl) {
    assertValidCloudinaryDeliveryUrl(verified.thumbnailUrl, configuredCloudName, 'thumbnailUrl');
  }

  const canonicalProviderId = `${verified.resourceType}:${verified.publicId}`;
  const nextOrder =
    destination.media.reduce((max, m) => Math.max(max, m.order ?? 0), -1) + 1;
  const shouldBePrimary = Boolean(data.isPrimary) || destination.media.length === 0;
  const newMediaId = new mongoose.Types.ObjectId();

  if (data.isPrimary) {
    await Destination.updateOne(
      { _id: destinationId },
      { $set: { 'media.$[].isPrimary': false } },
    );
  }

  const newSubdoc = {
    _id: newMediaId,
    url: verified.secureUrl,
    providerId: canonicalProviderId,
    type: verified.resourceType,
    thumbnailUrl: verified.thumbnailUrl,
    alt: data.alt ?? '',
    order: nextOrder,
    isPrimary: shouldBePrimary,
  };

  let updated: typeof destination | null = null;
  try {
    updated = await Destination.findOneAndUpdate(
      {
        _id: destinationId,
        status: { $ne: 'archived' },
        'media.providerId': { $ne: canonicalProviderId },
      },
      { $push: { media: newSubdoc } },
      { new: true },
    );
  } catch (err) {
    try {
      await provider.delete(canonicalProviderId);
    } catch (cleanupErr) {
      logger.warn(
        { cleanupErr, providerId: canonicalProviderId },
        'Failed to roll back unpersisted Cloudinary asset after database error',
      );
    }
    throw err;
  }

  if (!updated) {
    const duplicateExists = await Destination.findOne({
      _id: destinationId,
      'media.providerId': canonicalProviderId,
    })
      .select('_id')
      .lean();
    if (duplicateExists) {
      throw new ConflictError('This media asset has already been finalized for this destination');
    }

    try {
      await provider.delete(canonicalProviderId);
    } catch (cleanupErr) {
      logger.warn(
        { cleanupErr, providerId: canonicalProviderId },
        'Failed to roll back orphaned Cloudinary asset when destination update returned null',
      );
    }
    throw new NotFoundError('Destination');
  }

  const savedItem =
    updated.media.find((m) => String(m._id) === newMediaId.toString()) ??
    updated.media[updated.media.length - 1]!;

  logger.info(
    { destinationId, mediaId: savedItem._id, providerId: canonicalProviderId },
    'Direct Cloudinary destination media verified and finalized',
  );

  return {
    id: savedItem._id.toString(),
    url: savedItem.url,
    type: savedItem.type,
    alt: savedItem.alt,
    order: savedItem.order,
    isPrimary: savedItem.isPrimary,
    thumbnailUrl: savedItem.thumbnailUrl,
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
