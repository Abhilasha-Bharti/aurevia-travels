// ─── Geographic Hierarchy Types ─────────────────────────────
// Country → Region → Destination → Place
// Global-ready: no hard-coding of specific locations.
// Adding new destinations requires only data — no code changes.
// Entities reference each other by ID — no nested embedding.
// ─────────────────────────────────────────────────────────────

// ─── Destination Status ─────────────────────────────────────

/**
 * Lifecycle status for a Destination.
 *
 * - draft:     Created but not visible to customers. Work-in-progress.
 * - published: Visible to customers (also requires isActive=true on linked Region/Country).
 * - archived:  Soft-deleted. Not visible anywhere. Preserves referential integrity
 *              for future hotel/package/booking references.
 */
export const DestinationStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export type DestinationStatusValue = (typeof DestinationStatus)[keyof typeof DestinationStatus];

// ─── Country ────────────────────────────────────────────────

export interface ICountry {
  id: string;
  name: string;
  code: string; // ISO 3166-1 alpha-2 (e.g. "IN", "AE")
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Region ─────────────────────────────────────────────────

export interface IRegion {
  id: string;
  name: string;
  slug: string;
  country: string; // ICountry.id — reference only, no nesting
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Media ──────────────────────────────────────────────────
// Provider-agnostic media contract.
// Domain layer works with these types — no Cloudinary/S3 specifics.
// Reusable across Destinations, Hotels, Experiences, etc.

export const MediaType = {
  IMAGE: 'image',
  VIDEO: 'video',
} as const;

export type MediaTypeValue = (typeof MediaType)[keyof typeof MediaType];

/**
 * A single media item attached to a domain entity.
 *
 * - Provider-agnostic: `url` is the public access URL regardless of storage backend.
 * - `id` provides stable identity for reordering, deletion, and cover designation.
 * - `isPrimary` designates the cover/hero image. Exactly zero or one item should be primary.
 * - `order` determines gallery display sequence (ascending).
 * - `thumbnailUrl` provides optimized poster/thumbnail for videos or high-res images.
 * - `providerId` stores storage provider reference for cleanup.
 */
export interface IMedia {
  id: string;
  url: string;
  type: MediaTypeValue;
  alt: string;
  order: number;
  isPrimary: boolean;
  thumbnailUrl?: string;
  providerId?: string;
}

// ─── Destination ────────────────────────────────────────────

export interface IDestination {
  id: string;
  name: string;
  slug: string;
  region: string; // IRegion.id — reference only, no nesting
  description?: string;
  shortDescription?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  /** @deprecated Use media array with isPrimary instead */
  coverImage?: string;
  /** @deprecated Use media array instead */
  images?: string[];
  /**
   * Structured media gallery. Provider-agnostic.
   * Primary image (isPrimary=true) replaces coverImage responsibility.
   * Ordered by `order` field ascending.
   */
  media: IMedia[];
  /**
   * Lifecycle status.
   * Public APIs only return destinations where status = 'published'.
   */
  status: DestinationStatusValue;
  isFeatured: boolean;
  sortOrder: number;
  bestTimeToVisit?: string[];
  altitude?: number;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Destination Filters ────────────────────────────────────

/**
 * Query parameters for destination listing APIs.
 * Used by both public and admin listing endpoints.
 */
export interface IDestinationFilters {
  page?: number;
  limit?: number;
  search?: string;
  regionId?: string;
  countryId?: string;
  status?: DestinationStatusValue;
  isFeatured?: boolean;
  sortBy?: 'name' | 'sortOrder' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}


