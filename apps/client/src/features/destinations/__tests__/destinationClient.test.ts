import { describe, it, expect } from 'vitest';
import {
  getDestinationCoverImage,
  getDestinationGallery,
  resolveMediaUrl,
} from '../../../lib/media-utils';
import { createInquirySchema } from '@aurevia/validation';
import type { IDestination } from '@aurevia/shared-types';

describe('Customer Destination Media & Presentation Logic', () => {
  const baseDestination: IDestination = {
    id: '6acdc7a0d82019fc776a937b',
    name: 'Auli',
    slug: 'auli',
    region: '6acdc79ed82019fc776a9375',
    status: 'published',
    isFeatured: true,
    sortOrder: 1,
    media: [],
    createdAt: '2026-10-13T00:00:00.000Z',
    updatedAt: '2026-10-13T00:00:00.000Z',
  };

  it('resolves primary cover image when marked with isPrimary: true', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [
        {
          id: 'm1',
          url: 'https://images.unsplash.com/photo-gallery-1.jpg',
          type: 'image',
          alt: 'Gallery 1',
          order: 1,
          isPrimary: false,
        },
        {
          id: 'm2',
          url: 'https://images.unsplash.com/photo-cover.jpg',
          type: 'image',
          alt: 'Snowy Peak Cover',
          order: 2,
          isPrimary: true,
        },
      ],
    };

    const cover = getDestinationCoverImage(dest);
    expect(cover).not.toBeNull();
    expect(cover?.url).toBe('https://images.unsplash.com/photo-cover.jpg');
    expect(cover?.alt).toBe('Snowy Peak Cover');
    expect(cover?.type).toBe('image');
  });

  it('resolves video primary cover and returns video type and poster thumbnail', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [
        {
          id: 'v1',
          url: 'https://res.cloudinary.com/demo/video/upload/auli-skiing.mp4',
          thumbnailUrl: 'https://res.cloudinary.com/demo/video/upload/auli-skiing.jpg',
          type: 'video',
          alt: 'Cinematic Auli Ski Slopes',
          order: 1,
          isPrimary: true,
        },
      ],
    };

    const cover = getDestinationCoverImage(dest);
    expect(cover).not.toBeNull();
    expect(cover?.url).toContain('auli-skiing.mp4');
    expect(cover?.type).toBe('video');
    expect(cover?.thumbnailUrl).toContain('auli-skiing.jpg');
  });

  it('falls back to first media by order when no primary is explicitly flagged', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [
        {
          id: 'm2',
          url: 'https://images.unsplash.com/photo-second.jpg',
          type: 'image',
          alt: 'Second view',
          order: 2,
          isPrimary: false,
        },
        {
          id: 'm1',
          url: 'https://images.unsplash.com/photo-first.jpg',
          type: 'image',
          alt: 'First view',
          order: 1,
          isPrimary: false,
        },
      ],
    };

    const cover = getDestinationCoverImage(dest);
    expect(cover).not.toBeNull();
    expect(cover?.url).toBe('https://images.unsplash.com/photo-first.jpg');
    expect(cover?.alt).toBe('First view');
  });

  it('falls back to legacy coverImage string when media array is empty', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [],
      coverImage: 'https://images.unsplash.com/photo-legacy.jpg',
    };

    const cover = getDestinationCoverImage(dest);
    expect(cover).not.toBeNull();
    expect(cover?.url).toBe('https://images.unsplash.com/photo-legacy.jpg');
    expect(cover?.alt).toBe('Auli');
  });

  it('returns null when no media or coverImage exists (triggering luxury UI placeholder)', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [],
    };

    const cover = getDestinationCoverImage(dest);
    expect(cover).toBeNull();
  });

  it('sorts destination gallery items ascending by order', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [
        {
          id: 'm3',
          url: 'https://example.com/3.jpg',
          type: 'image',
          alt: 'Three',
          order: 3,
          isPrimary: false,
        },
        {
          id: 'm1',
          url: 'https://example.com/1.jpg',
          type: 'image',
          alt: 'One',
          order: 1,
          isPrimary: true,
        },
        {
          id: 'm2',
          url: 'https://example.com/2.mp4',
          type: 'video',
          alt: 'Two Video',
          order: 2,
          isPrimary: false,
        },
      ],
    };

    const gallery = getDestinationGallery(dest);
    expect(gallery).toHaveLength(3);
    expect(gallery[0].id).toBe('m1');
    expect(gallery[1].id).toBe('m2');
    expect(gallery[1].type).toBe('video');
    expect(gallery[2].id).toBe('m3');
  });

  it('handles empty media array gracefully in getDestinationGallery', () => {
    const dest: IDestination = {
      ...baseDestination,
      media: [],
    };

    const gallery = getDestinationGallery(dest);
    expect(gallery).toEqual([]);
  });

  describe('Lead Inquiry Form Validation', () => {
    it('accepts valid trip inquiry payload', () => {
      const valid = createInquirySchema.safeParse({
        destinationId: '6acdc7a0d82019fc776a937b',
        destinationName: 'Auli',
        name: 'Alexander Wright',
        email: 'alexander@example.com',
        phone: '+1 555 123 4567',
        travelersCount: 2,
        preferredSeason: 'Winter 2026',
        estimatedBudget: 'Premium Signature ($6,000 - $12,000)',
        notes: 'Interested in private ski instructors.',
      });

      expect(valid.success).toBe(true);
    });

    it('rejects inquiry missing required name or invalid email', () => {
      const invalid = createInquirySchema.safeParse({
        name: '',
        email: 'not-an-email',
      });

      expect(invalid.success).toBe(false);
      if (!invalid.success) {
        const issues = invalid.error.issues.map((i) => i.path[0]);
        expect(issues).toContain('name');
        expect(issues).toContain('email');
      }
    });
  });

  describe('resolveMediaUrl', () => {
    it('keeps relative /uploads paths intact when API base URL is relative proxy mode', () => {
      expect(resolveMediaUrl('/uploads/aurevia/dest/hero.png', '/api/v1')).toBe(
        '/uploads/aurevia/dest/hero.png',
      );
      expect(resolveMediaUrl('/uploads/aurevia/dest/hero.png', undefined)).toBe(
        '/uploads/aurevia/dest/hero.png',
      );
    });

    it('prefixes relative /uploads paths with backend origin when VITE_API_BASE_URL is absolute', () => {
      expect(
        resolveMediaUrl('/uploads/aurevia/dest/hero.png', 'https://api.aurevia.com/api/v1'),
      ).toBe('https://api.aurevia.com/uploads/aurevia/dest/hero.png');
    });

    it('leaves Cloudinary HTTPS, external URLs, and non-upload static paths untouched', () => {
      expect(
        resolveMediaUrl('https://res.cloudinary.com/demo/image/upload/v1/lake.png', 'https://api.aurevia.com/api/v1'),
      ).toBe('https://res.cloudinary.com/demo/image/upload/v1/lake.png');
      expect(resolveMediaUrl('/images/static-hero.jpg', 'https://api.aurevia.com/api/v1')).toBe(
        '/images/static-hero.jpg',
      );
    });
  });
});
