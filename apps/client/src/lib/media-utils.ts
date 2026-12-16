import type { IDestination, IMedia } from '@aurevia/shared-types';

export interface ResolvedCoverMedia {
  url: string;
  alt: string;
  type: 'image' | 'video';
  thumbnailUrl?: string;
}

/**
 * Extracts backend HTTP(S) origin from VITE_API_BASE_URL when configured as an absolute URL.
 * Returns null in relative/proxy mode (e.g. '/api/v1').
 */
export function resolveApiOrigin(rawApiBaseUrl?: string): string | null {
  const trimmed = rawApiBaseUrl?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

/**
 * Resolves a stored media URL safely across local Vite proxy mode and separated
 * production deployments (where VITE_API_BASE_URL points to the API host).
 * Absolute URLs (Cloudinary HTTPS, external CDNs, blob/data URIs) pass through unchanged.
 */
export function resolveMediaUrl(
  url?: string | null,
  apiBaseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL,
): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:|blob:|\/\/)/i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/uploads')) {
    const origin = resolveApiOrigin(apiBaseUrl);
    if (origin) {
      return `${origin}${trimmed}`;
    }
  }

  return trimmed;
}

/**
 * Resolve the cover/primary media for a destination.
 *
 * Priority:
 * 1. media[] → item where isPrimary === true
 * 2. media[] → first item by order (if no primary designated)
 * 3. Legacy coverImage field (backward compatibility)
 * 4. null (no media available)
 */
export function getDestinationCoverImage(
  destination: IDestination,
): ResolvedCoverMedia | null {
  // 1. Check media array
  if (destination.media && destination.media.length > 0) {
    const primary = destination.media.find((m) => m.isPrimary);
    if (primary) {
      return {
        url: resolveMediaUrl(primary.url),
        alt: primary.alt || destination.name,
        type: primary.type || 'image',
        thumbnailUrl: primary.thumbnailUrl ? resolveMediaUrl(primary.thumbnailUrl) : undefined,
      };
    }
    // No explicit primary — use first by order
    const sorted = [...destination.media].sort((a, b) => a.order - b.order);
    const first = sorted[0];
    if (first) {
      return {
        url: resolveMediaUrl(first.url),
        alt: first.alt || destination.name,
        type: first.type || 'image',
        thumbnailUrl: first.thumbnailUrl ? resolveMediaUrl(first.thumbnailUrl) : undefined,
      };
    }
  }

  // 2. Legacy coverImage
  if (destination.coverImage) {
    return {
      url: resolveMediaUrl(destination.coverImage),
      alt: destination.name,
      type: 'image',
    };
  }

  // 3. No image
  return null;
}

/**
 * Get all gallery media for a destination detail page.
 * Returns media array sorted by order ascending.
 */
export function getDestinationGallery(destination: IDestination): IMedia[] {
  if (!destination.media || destination.media.length === 0) {
    return [];
  }
  return [...destination.media]
    .sort((a, b) => a.order - b.order)
    .map((m) => ({
      ...m,
      url: resolveMediaUrl(m.url),
      thumbnailUrl: m.thumbnailUrl ? resolveMediaUrl(m.thumbnailUrl) : undefined,
    }));
}
