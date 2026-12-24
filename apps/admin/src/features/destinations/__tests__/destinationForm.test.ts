import { describe, it, expect } from 'vitest';
import { createDestinationSchema, slugSchema } from '@aurevia/validation';

describe('Destination Form Schema & Business Logic', () => {
  it('validates a complete, valid destination payload (e.g. Auli demo destination)', () => {
    const validPayload = {
      name: 'Auli',
      slug: 'auli',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      shortDescription: 'A mountain destination known for Himalayan views, winter landscapes, and outdoor experiences.',
      description: 'Perched in the Garhwal Himalayas of Uttarakhand, Auli is a premier mountain haven.',
      status: 'published' as const,
      isFeatured: true,
      sortOrder: 1,
      altitude: 2800,
      tags: ['himalayas', 'skiing', 'winter'],
      bestTimeToVisit: ['December', 'January', 'February'],
      seoTitle: 'Auli - Himalayan Views & Winter Landscapes | Aurevia Travels',
      seoDescription: 'Discover Auli with Aurevia Travels.',
    };

    const result = createDestinationSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Auli');
      expect(result.data.slug).toBe('auli');
      expect(result.data.status).toBe('published');
    }
  });

  it('rejects an empty destination name', () => {
    const invalid = {
      name: '',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
    };
    const result = createDestinationSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects missing or empty countryId and allows subdivision-free countryId without regionId', () => {
    expect(
      createDestinationSchema.safeParse({
        name: 'Auli',
        regionId: '6acdc79ed82019fc776a9375',
      }).success,
    ).toBe(false);

    expect(
      createDestinationSchema.safeParse({
        name: 'Auli',
        countryId: '   ',
      }).success,
    ).toBe(false);

    expect(
      createDestinationSchema.safeParse({
        name: 'Marina Bay',
        countryId: '6acdc79ed82019fc776a9379',
      }).success,
    ).toBe(true);
  });

  it('rejects slugs with uppercase characters or spaces', () => {
    expect(slugSchema.safeParse('Auli').success).toBe(false);
    expect(slugSchema.safeParse('auli resort').success).toBe(false);
    expect(slugSchema.safeParse('auli_resort').success).toBe(false);
    expect(slugSchema.safeParse('auli-resort').success).toBe(true);
    expect(slugSchema.safeParse('auli').success).toBe(true);
  });

  it('rejects short descriptions exceeding 300 characters', () => {
    const tooLong = 'A'.repeat(301);
    const result = createDestinationSchema.safeParse({
      name: 'Test Destination',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      shortDescription: tooLong,
    });
    expect(result.success).toBe(false);
  });

  it('enforces status enum to draft, published, or archived', () => {
    expect(createDestinationSchema.safeParse({
      name: 'Valid Name',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      status: 'draft',
    }).success).toBe(true);

    expect(createDestinationSchema.safeParse({
      name: 'Valid Name',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      status: 'published',
    }).success).toBe(true);

    expect(createDestinationSchema.safeParse({
      name: 'Valid Name',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      status: 'archived',
    }).success).toBe(true);

    expect(createDestinationSchema.safeParse({
      name: 'Valid Name',
      countryId: '6acdc79ed82019fc776a9370',
      regionId: '6acdc79ed82019fc776a9375',
      status: 'pending',
    }).success).toBe(false);
  });
});

describe('Color Contrast & Accessibility Calculations', () => {
  // Helper to compute relative luminance per WCAG 2.1 specifications
  function getLuminance(r: number, g: number, b: number): number {
    const [rs, gs, bs] = [r, g, b].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  function getContrastRatio(rgb1: [number, number, number], rgb2: [number, number, number]): number {
    const l1 = getLuminance(...rgb1);
    const l2 = getLuminance(...rgb2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  it('confirms typed input text (#0F172A slate-900) on white (#FFFFFF) exceeds WCAG AAA (7:1)', () => {
    const textSlate900: [number, number, number] = [15, 23, 42]; // #0f172a
    const whiteBg: [number, number, number] = [255, 255, 255]; // #ffffff
    const ratio = getContrastRatio(textSlate900, whiteBg);

    // WCAG AA requirement: 4.5:1. WCAG AAA requirement: 7:1.
    expect(ratio).toBeGreaterThan(16);
    expect(ratio).toBeGreaterThanOrEqual(7.0);
  });

  it('confirms placeholder text (#64748B slate-500) on white (#FFFFFF) passes WCAG AA (4.5:1)', () => {
    const placeholderSlate500: [number, number, number] = [100, 116, 139]; // #64748b
    const whiteBg: [number, number, number] = [255, 255, 255]; // #ffffff
    const ratio = getContrastRatio(placeholderSlate500, whiteBg);

    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('confirms label text (#1E293B slate-800) on white (#FFFFFF) exceeds WCAG AAA (7:1)', () => {
    const labelSlate800: [number, number, number] = [30, 41, 59]; // #1e293b
    const whiteBg: [number, number, number] = [255, 255, 255];
    const ratio = getContrastRatio(labelSlate800, whiteBg);

    expect(ratio).toBeGreaterThan(12);
    expect(ratio).toBeGreaterThanOrEqual(7.0);
  });
});
