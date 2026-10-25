import { cloudinaryProvider } from './providers/cloudinary.js';
import { localStorageProvider } from './providers/local.js';
import { env } from '../../config/env.js';
import { InternalError } from '../errors/index.js';
import type { MediaStorageProvider } from './media-storage.js';

export * from './media-storage.js';
export { cloudinaryProvider } from './providers/cloudinary.js';
export { localStorageProvider } from './providers/local.js';

class UnconfiguredCloudinaryProvider implements MediaStorageProvider {
  public readonly name = 'cloudinary';
  isConfigured(): boolean {
    return false;
  }
  async upload(): Promise<never> {
    throw new InternalError(
      'Cloudinary storage is required for production media uploads. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    );
  }
  async delete(): Promise<void> {}
}

/**
 * Resolve the active media storage provider.
 * Priority:
 * 1. MEDIA_STORAGE_PROVIDER env override ('local' or 'cloudinary')
 * 2. Cloudinary if credentials are configured
 * 3. Local storage in development/test environments
 * 4. Explicit error in production when credentials are unconfigured
 */
export function getMediaStorageProvider(): MediaStorageProvider {
  const preferred = process.env.MEDIA_STORAGE_PROVIDER;

  if (preferred === 'local') {
    return localStorageProvider;
  }

  if (preferred === 'cloudinary') {
    if (!cloudinaryProvider.isConfigured()) {
      throw new InternalError(
        'Cloudinary was explicitly configured as MEDIA_STORAGE_PROVIDER but is missing valid credentials.',
      );
    }
    return cloudinaryProvider;
  }

  if (cloudinaryProvider.isConfigured()) {
    return cloudinaryProvider;
  }

  if (env.isDevelopment || env.isTest) {
    return localStorageProvider;
  }

  return new UnconfiguredCloudinaryProvider();
}
