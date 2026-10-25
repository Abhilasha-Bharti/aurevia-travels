import type { IDestination, IMedia } from '@aurevia/shared-types';

export interface ResolvedCoverMedia {
  url: string;
  alt: string;
  type: 'image' | 'video';
  thumbnailUrl?: string;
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
        url: primary.url,
        alt: primary.alt || destination.name,
        type: primary.type || 'image',
        thumbnailUrl: primary.thumbnailUrl,
      };
    }
    // No explicit primary — use first by order
    const sorted = [...destination.media].sort((a, b) => a.order - b.order);
    const first = sorted[0];
    if (first) {
      return {
        url: first.url,
        alt: first.alt || destination.name,
        type: first.type || 'image',
        thumbnailUrl: first.thumbnailUrl,
      };
    }
  }

  // 2. Legacy coverImage
  if (destination.coverImage) {
    return {
      url: destination.coverImage,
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
  return [...destination.media].sort((a, b) => a.order - b.order);
}
