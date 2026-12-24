/**
 * Destination Schema — Validation Unit Tests
 *
 * Tests Zod schema behavior: required fields, defaults, coercion, and rejection.
 * These schemas are shared between server and admin, so correctness matters.
 */

import { describe, it, expect } from 'vitest';
import {
  createDestinationSchema,
  updateDestinationSchema,
  destinationQuerySchema,
  slugSchema,
  createCountrySchema,
  createRegionSchema,
} from '@aurevia/validation';

describe('Destination Validation Schemas', () => {
  // ── slugSchema ────────────────────────────────────────────

  describe('slugSchema', () => {
    it('should accept valid slugs', () => {
      expect(() => slugSchema.parse('kashmir-valley')).not.toThrow();
      expect(() => slugSchema.parse('leh')).not.toThrow();
      expect(() => slugSchema.parse('nubra-valley-2024')).not.toThrow();
    });

    it('should reject slugs with uppercase letters', () => {
      expect(() => slugSchema.parse('Kashmir-Valley')).toThrow();
    });

    it('should reject slugs with spaces', () => {
      expect(() => slugSchema.parse('kashmir valley')).toThrow();
    });

    it('should reject slugs with special characters', () => {
      expect(() => slugSchema.parse('kashmir_valley')).toThrow();
      expect(() => slugSchema.parse('kashmir.valley')).toThrow();
    });

    it('should reject empty string', () => {
      expect(() => slugSchema.parse('')).toThrow();
    });
  });

  // ── createDestinationSchema ───────────────────────────────

  describe('createDestinationSchema', () => {
    const validInput = {
      name: 'Kashmir Valley',
      countryId: '64a1b2c3d4e5f6a7b8c9d0e2',
      regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
    };

    it('should accept valid input with only required fields', () => {
      const result = createDestinationSchema.parse(validInput);
      expect(result.name).toBe('Kashmir Valley');
    });

    it('should default status to "draft"', () => {
      const result = createDestinationSchema.parse(validInput);
      expect(result.status).toBe('draft');
    });

    it('should default isFeatured to false', () => {
      const result = createDestinationSchema.parse(validInput);
      expect(result.isFeatured).toBe(false);
    });

    it('should default sortOrder to 0', () => {
      const result = createDestinationSchema.parse(validInput);
      expect(result.sortOrder).toBe(0);
    });

    it('should default images to empty array', () => {
      const result = createDestinationSchema.parse(validInput);
      expect(result.images).toEqual([]);
    });

    it('should accept explicit status values', () => {
      const draft = createDestinationSchema.parse({ ...validInput, status: 'draft' });
      expect(draft.status).toBe('draft');

      const published = createDestinationSchema.parse({ ...validInput, status: 'published' });
      expect(published.status).toBe('published');

      const archived = createDestinationSchema.parse({ ...validInput, status: 'archived' });
      expect(archived.status).toBe('archived');
    });

    it('should reject invalid status values', () => {
      expect(() =>
        createDestinationSchema.parse({ ...validInput, status: 'active' }),
      ).toThrow();
    });

    it('should reject invalid coverImage URL', () => {
      expect(() =>
        createDestinationSchema.parse({ ...validInput, coverImage: 'not-a-url' }),
      ).toThrow();
    });

    it('should accept valid coverImage URL', () => {
      const result = createDestinationSchema.parse({
        ...validInput,
        coverImage: 'https://example.com/image.jpg',
      });
      expect(result.coverImage).toBe('https://example.com/image.jpg');
    });

    it('should reject shortDescription over 300 chars', () => {
      expect(() =>
        createDestinationSchema.parse({
          ...validInput,
          shortDescription: 'a'.repeat(301),
        }),
      ).toThrow();
    });

    it('should reject seoTitle over 70 chars', () => {
      expect(() =>
        createDestinationSchema.parse({
          ...validInput,
          seoTitle: 'a'.repeat(71),
        }),
      ).toThrow();
    });

    it('should reject seoDescription over 160 chars', () => {
      expect(() =>
        createDestinationSchema.parse({
          ...validInput,
          seoDescription: 'a'.repeat(161),
        }),
      ).toThrow();
    });

    it('should reject missing name', () => {
      expect(() =>
        createDestinationSchema.parse({
          countryId: '64a1b2c3d4e5f6a7b8c9d0e2',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        }),
      ).toThrow();
    });

    it('should reject missing or empty countryId', () => {
      expect(() =>
        createDestinationSchema.parse({
          name: 'Kashmir Valley',
          regionId: '64a1b2c3d4e5f6a7b8c9d0e1',
        }),
      ).toThrow();

      expect(() =>
        createDestinationSchema.parse({
          name: 'Kashmir Valley',
          countryId: '',
        }),
      ).toThrow();

      expect(() =>
        createDestinationSchema.parse({
          name: 'Kashmir Valley',
          countryId: '   ',
        }),
      ).toThrow();
    });
  });

  // ── updateDestinationSchema ───────────────────────────────

  describe('updateDestinationSchema', () => {
    it('should accept empty object (all fields optional)', () => {
      expect(() => updateDestinationSchema.parse({})).not.toThrow();
    });

    it('should accept partial updates', () => {
      const result = updateDestinationSchema.parse({ name: 'New Name' });
      expect(result.name).toBe('New Name');
      expect(result.status).toBeUndefined();
    });

    it('should still reject invalid slug format', () => {
      expect(() => updateDestinationSchema.parse({ slug: 'Invalid Slug' })).toThrow();
    });

    it('should reject empty countryId on partial updates', () => {
      expect(() => updateDestinationSchema.parse({ countryId: '' })).toThrow();
      expect(() => updateDestinationSchema.parse({ countryId: '   ' })).toThrow();
    });
  });

  // ── destinationQuerySchema ────────────────────────────────

  describe('destinationQuerySchema', () => {
    it('should default page=1, limit=20', () => {
      const result = destinationQuerySchema.parse({});
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should coerce string "2" to number 2 for page', () => {
      const result = destinationQuerySchema.parse({ page: '2' });
      expect(result.page).toBe(2);
    });

    it('should coerce string "50" to number for limit', () => {
      const result = destinationQuerySchema.parse({ limit: '50' });
      expect(result.limit).toBe(50);
    });

    it('should reject limit over 100', () => {
      expect(() => destinationQuerySchema.parse({ limit: '200' })).toThrow();
    });

    it('should coerce "true" string to boolean true for isFeatured', () => {
      const result = destinationQuerySchema.parse({ isFeatured: 'true' });
      expect(result.isFeatured).toBe(true);
    });

    it('should coerce "false" string to boolean false for isFeatured', () => {
      const result = destinationQuerySchema.parse({ isFeatured: 'false' });
      expect(result.isFeatured).toBe(false);
    });

    it('should default sortBy to "sortOrder" and sortOrder to "asc"', () => {
      const result = destinationQuerySchema.parse({});
      expect(result.sortBy).toBe('sortOrder');
      expect(result.sortOrder).toBe('asc');
    });
  });

  // ── createCountrySchema ───────────────────────────────────

  describe('createCountrySchema', () => {
    it('should accept valid country', () => {
      const result = createCountrySchema.parse({ name: 'India', code: 'IN', slug: 'india' });
      expect(result.name).toBe('India');
    });

    it('should uppercase the code', () => {
      const result = createCountrySchema.parse({ name: 'India', code: 'in', slug: 'india' });
      expect(result.code).toBe('IN');
    });

    it('should reject code shorter than 2 chars', () => {
      expect(() =>
        createCountrySchema.parse({ name: 'India', code: 'I', slug: 'india' }),
      ).toThrow();
    });

    it('should reject code longer than 3 chars', () => {
      expect(() =>
        createCountrySchema.parse({ name: 'India', code: 'INDX', slug: 'india' }),
      ).toThrow();
    });
  });

  // ── createRegionSchema ────────────────────────────────────

  describe('createRegionSchema', () => {
    it('should accept valid region', () => {
      const result = createRegionSchema.parse({
        name: 'Jammu & Kashmir',
        slug: 'jammu-kashmir',
        countryId: '64a1b2c3d4e5f6a7b8c9d0e1',
      });
      expect(result.name).toBe('Jammu & Kashmir');
    });

    it('should reject invalid slug in region', () => {
      expect(() =>
        createRegionSchema.parse({
          name: 'Jammu & Kashmir',
          slug: 'jammu kashmir',
          countryId: '64a1b2c3d4e5f6a7b8c9d0e1',
        }),
      ).toThrow();
    });

    it('should accept administrative type, code, and sortOrder on region', () => {
      const result = createRegionSchema.parse({
        name: 'Rajasthan',
        slug: 'rajasthan',
        countryId: '64a1b2c3d4e5f6a7b8c9d0e1',
        code: 'in-rj',
        type: 'STATE',
        sortOrder: 21,
      });
      expect(result.code).toBe('IN-RJ');
      expect(result.type).toBe('STATE');
      expect(result.sortOrder).toBe(21);
    });
  });

  describe('international country support on createCountrySchema & createDestinationSchema', () => {
    it('should accept alpha3Code and sortOrder on country', () => {
      const result = createCountrySchema.parse({
        name: 'Thailand',
        code: 'th',
        alpha3Code: 'tha',
        slug: 'thailand',
        sortOrder: 2,
      });
      expect(result.code).toBe('TH');
      expect(result.alpha3Code).toBe('THA');
      expect(result.sortOrder).toBe(2);
    });

    it('should accept countryId without regionId for subdivision-free countries', () => {
      const result = createDestinationSchema.parse({
        name: 'Marina Bay',
        countryId: '64a1b2c3d4e5f6a7b8c9d0e1',
      });
      expect(result.countryId).toBe('64a1b2c3d4e5f6a7b8c9d0e1');
      expect(result.regionId).toBeUndefined();
    });
  });
});
