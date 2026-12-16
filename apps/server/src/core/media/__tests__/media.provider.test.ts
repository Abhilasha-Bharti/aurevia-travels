import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getMediaStorageProvider, localStorageProvider, cloudinaryProvider } from '../index.js';
import { InternalError } from '../../errors/index.js';
import { env } from '../../../config/env.js';

describe('Media Storage Provider Selection & Fallback Logic', () => {
  const originalEnvProvider = process.env.MEDIA_STORAGE_PROVIDER;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalEnvProvider === undefined) {
      delete process.env.MEDIA_STORAGE_PROVIDER;
    } else {
      process.env.MEDIA_STORAGE_PROVIDER = originalEnvProvider;
    }
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('selects localStorageProvider when MEDIA_STORAGE_PROVIDER="local"', () => {
    process.env.MEDIA_STORAGE_PROVIDER = 'local';
    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('local');
    expect(provider).toBe(localStorageProvider);
  });

  it('selects cloudinaryProvider when MEDIA_STORAGE_PROVIDER="cloudinary" and credentials are configured', () => {
    process.env.MEDIA_STORAGE_PROVIDER = 'cloudinary';
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(true);

    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('cloudinary');
    expect(provider).toBe(cloudinaryProvider);
  });

  it('throws InternalError when MEDIA_STORAGE_PROVIDER="cloudinary" but credentials are missing', () => {
    process.env.MEDIA_STORAGE_PROVIDER = 'cloudinary';
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(false);

    expect(() => getMediaStorageProvider()).toThrow(InternalError);
    expect(() => getMediaStorageProvider()).toThrow(/missing valid credentials/i);
  });

  it('automatically selects cloudinaryProvider when configured and no override is present', () => {
    delete process.env.MEDIA_STORAGE_PROVIDER;
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(true);

    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('cloudinary');
    expect(provider).toBe(cloudinaryProvider);
  });

  it('defaults to localStorageProvider in development/test environment when Cloudinary is not configured', () => {
    delete process.env.MEDIA_STORAGE_PROVIDER;
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(false);

    // In test environment (env.isTest === true)
    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('local');
    expect(provider).toBe(localStorageProvider);
  });

  it('returns UnconfiguredCloudinaryProvider in production when Cloudinary is unconfigured', async () => {
    delete process.env.MEDIA_STORAGE_PROVIDER;
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(false);
    vi.spyOn(env, 'isDevelopment', 'get').mockReturnValue(false);
    vi.spyOn(env, 'isTest', 'get').mockReturnValue(false);
    vi.spyOn(env, 'isProduction', 'get').mockReturnValue(true);

    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('cloudinary');
    expect(provider.isConfigured()).toBe(false);

    await expect(
      provider.upload({
        buffer: Buffer.from('test'),
        mimetype: 'image/jpeg',
        originalname: 'test.jpg',
        folder: 'aurevia/test',
      }),
    ).rejects.toThrow(InternalError);
  });

  it('allows MEDIA_STORAGE_PROVIDER="local" in production without requiring Cloudinary credentials', () => {
    process.env.MEDIA_STORAGE_PROVIDER = 'local';
    vi.spyOn(cloudinaryProvider, 'isConfigured').mockReturnValue(false);
    vi.spyOn(env, 'isDevelopment', 'get').mockReturnValue(false);
    vi.spyOn(env, 'isTest', 'get').mockReturnValue(false);
    vi.spyOn(env, 'isProduction', 'get').mockReturnValue(true);

    const provider = getMediaStorageProvider();
    expect(provider.name).toBe('local');
    expect(provider).toBe(localStorageProvider);
    expect(provider.isConfigured()).toBe(true);
  });
});
