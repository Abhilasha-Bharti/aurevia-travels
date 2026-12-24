import { v2 as cloudinary } from 'cloudinary';
import {
  DESTINATION_MEDIA_IMAGE_FORMATS,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_VIDEO_FORMATS,
} from '@aurevia/validation';
import { env } from '../../../config/env.js';
import type {
  MediaStorageProvider,
  UploadMediaInput,
  UploadedMedia,
  VerifiedCloudAsset,
} from '../media-storage.js';
import { InternalError, ValidationError } from '../../errors/index.js';
import { logger } from '../../logger/index.js';
import crypto from 'crypto';
import path from 'path';

export class CloudinaryProvider implements MediaStorageProvider {
  public readonly name = 'cloudinary';

  constructor() {
    this.configure();
  }

  private configure() {
    if (this.isConfigured()) {
      cloudinary.config({
        cloud_name: env.cloudinary.cloudName,
        api_key: env.cloudinary.apiKey,
        api_secret: env.cloudinary.apiSecret,
        secure: true,
      });
    } else if (!env.isTest) {
      logger.warn(
        'Cloudinary credentials are not configured. To enable cloud media, set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      );
    }
  }

  public isConfigured(): boolean {
    return Boolean(
      env.cloudinary.cloudName &&
      env.cloudinary.apiKey &&
      env.cloudinary.apiSecret &&
      !env.cloudinary.apiKey.startsWith('CHANGE_ME'),
    );
  }

  async upload(input: UploadMediaInput): Promise<UploadedMedia> {
    if (!this.isConfigured()) {
      throw new InternalError(
        'Cloudinary is not configured. Missing valid CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET.',
      );
    }

    const isVideo = input.resourceType === 'video' || input.mimetype.startsWith('video/');
    const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';

    // Generate a unique, safe public_id
    const safeName = path
      .parse(input.originalname)
      .name.replace(/[^a-zA-Z0-9]/g, '-')
      .toLowerCase();
    const suffix = crypto.randomBytes(4).toString('hex');
    const publicId = `${safeName}-${suffix}`;

    return new Promise((resolve, reject) => {
      const uploadOptions: Record<string, unknown> = {
        folder: input.folder,
        public_id: publicId,
        resource_type: resourceType,
      };

      if (resourceType === 'image') {
        uploadOptions.fetch_format = 'auto';
        uploadOptions.quality = 'auto';
      } else {
        uploadOptions.chunk_size = 6000000;
      }

      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            logger.error({ error, folder: input.folder, resourceType }, 'Cloudinary upload stream failed');
            return reject(new InternalError(`Failed to upload ${resourceType} to Cloudinary: ${error.message}`));
          }

          if (!result) {
            return reject(new InternalError('Upload succeeded but no metadata was returned by Cloudinary'));
          }

          let thumbnailUrl: string | undefined = undefined;
          if (resourceType === 'video') {
            thumbnailUrl = cloudinary.url(result.public_id, {
              resource_type: 'video',
              format: 'jpg',
              secure: true,
            });
          }

          resolve({
            url: result.secure_url,
            providerId: `${resourceType}:${result.public_id}`,
            type: resourceType,
            thumbnailUrl,
            bytes: result.bytes,
            format: result.format,
          });
        },
      );

      uploadStream.end(input.buffer);
    });
  }

  async delete(providerId: string): Promise<void> {
    if (!this.isConfigured()) {
      logger.warn({ providerId }, 'Cloudinary is not configured; skipping cloud deletion');
      return;
    }

    try {
      let resourceType: 'image' | 'video' = 'image';
      let publicId = providerId;

      if (providerId.startsWith('video:')) {
        resourceType = 'video';
        publicId = providerId.slice(6);
      } else if (providerId.startsWith('image:')) {
        resourceType = 'image';
        publicId = providerId.slice(6);
      }

      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
      });

      if (result.result !== 'ok' && result.result !== 'not found') {
        logger.warn({ providerId, result }, 'Cloudinary deletion returned non-ok status');
      }
    } catch (error) {
      logger.error({ error, providerId }, 'Cloudinary delete operation failed');
      throw new InternalError('Failed to delete asset from Cloudinary');
    }
  }

  async signUpload(destinationId: string, resourceType: 'image' | 'video' = 'image') {
    if (!this.isConfigured()) {
      throw new InternalError('Cloudinary is not configured with credentials for signed direct uploads');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `aurevia/destinations/${destinationId}`;
    const suffix = crypto.randomBytes(8).toString('hex');
    const publicId = `direct-${suffix}`;
    const allowedFormats =
      resourceType === 'video'
        ? DESTINATION_MEDIA_VIDEO_FORMATS.join(',')
        : DESTINATION_MEDIA_IMAGE_FORMATS.join(',');
    const maxBytes =
      resourceType === 'video'
        ? DESTINATION_MEDIA_MAX_VIDEO_BYTES
        : DESTINATION_MEDIA_MAX_IMAGE_BYTES;

    const paramsToSign: Record<string, string | number> = {
      allowed_formats: allowedFormats,
      folder,
      public_id: publicId,
      timestamp,
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, env.cloudinary.apiSecret);

    return {
      provider: 'cloudinary' as const,
      cloudName: env.cloudinary.cloudName,
      uploadUrl: `https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/${resourceType}/upload`,
      signature,
      timestamp,
      apiKey: env.cloudinary.apiKey,
      folder,
      publicId,
      resourceType,
      allowedFormats,
      maxBytes,
    };
  }

  async verifyUploadedAsset(
    publicId: string,
    resourceType: 'image' | 'video',
  ): Promise<VerifiedCloudAsset> {
    if (!this.isConfigured()) {
      throw new InternalError('Cloudinary is not configured to verify uploaded assets');
    }

    this.configure();

    try {
      const resource = (await cloudinary.api.resource(publicId, {
        resource_type: resourceType,
      })) as {
        public_id?: string;
        resource_type?: string;
        format?: string;
        bytes?: number;
        secure_url?: string;
      };

      if (
        !resource ||
        typeof resource.public_id !== 'string' ||
        typeof resource.secure_url !== 'string' ||
        typeof resource.format !== 'string' ||
        typeof resource.bytes !== 'number'
      ) {
        throw new ValidationError('Upload verification failed', [
          { field: 'providerId', message: 'Cloudinary returned incomplete asset metadata' },
        ]);
      }

      const verifiedType: 'image' | 'video' =
        resource.resource_type === 'video' ? 'video' : 'image';

      const thumbnailUrl =
        verifiedType === 'video'
          ? cloudinary.url(resource.public_id, {
              resource_type: 'video',
              format: 'jpg',
              secure: true,
            })
          : undefined;

      return {
        publicId: resource.public_id,
        resourceType: verifiedType,
        format: resource.format.toLowerCase(),
        bytes: resource.bytes,
        secureUrl: resource.secure_url,
        thumbnailUrl,
      };
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }

      const statusCode = (error as { http_code?: number; error?: { http_code?: number } })?.http_code ??
        (error as { error?: { http_code?: number } })?.error?.http_code;

      if (statusCode === 404) {
        throw new ValidationError('Upload verification failed', [
          { field: 'providerId', message: 'Uploaded media asset was not found in Cloudinary' },
        ]);
      }

      logger.error({ error, publicId, resourceType }, 'Cloudinary asset verification failed');
      throw new InternalError('Failed to verify uploaded asset with Cloudinary');
    }
  }
}

export const cloudinaryProvider = new CloudinaryProvider();
