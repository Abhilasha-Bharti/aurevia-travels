import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import {
  BYTES_PER_MIB,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
} from '@aurevia/validation';
import { ConflictError, InternalError, NotFoundError, ValidationError } from '../../../core/errors/index.js';

// Mock destination model
vi.mock('../destination.model.js', () => ({
  Destination: {
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
  },
}));

// Mock logger
vi.mock('../../../core/logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

const mockEnv = vi.hoisted(() => ({
  isProduction: false,
  isDevelopment: false,
  isTest: true,
  cloudinary: {
    cloudName: 'aurevia-cloud',
    apiKey: 'cloud-api-key',
    apiSecret: 'super-secret-never-return',
  },
}));

vi.mock('../../../config/env.js', () => ({
  env: mockEnv,
}));

// Mock media storage provider
const mockStorageProvider = {
  name: 'mock-storage',
  isConfigured: vi.fn().mockReturnValue(true),
  upload: vi.fn(),
  delete: vi.fn().mockResolvedValue(undefined),
  signUpload: vi.fn(),
  verifyUploadedAsset: vi.fn(),
};

vi.mock('../../../core/media/index.js', () => ({
  getMediaStorageProvider: vi.fn(() => mockStorageProvider),
  cloudinaryProvider: {
    upload: vi.fn(),
    delete: vi.fn(),
    isConfigured: vi.fn().mockReturnValue(true),
  },
  localStorageProvider: {
    upload: vi.fn(),
    delete: vi.fn(),
    isConfigured: vi.fn().mockReturnValue(true),
  },
}));

import { Destination } from '../destination.model.js';
import * as destinationService from '../destination.service.js';

describe('Destination Media Service — Multi-File, Signed Upload & Finalization', () => {
  const validDestId = new mongoose.Types.ObjectId().toString();
  const otherDestId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv.isProduction = false;
    mockEnv.cloudinary.cloudName = 'aurevia-cloud';
    mockStorageProvider.name = 'mock-storage';
    mockStorageProvider.isConfigured.mockReturnValue(true);
    mockStorageProvider.delete.mockResolvedValue(undefined);
  });

  it('rejects uploads with invalid destination ID format', async () => {
    await expect(
      destinationService.uploadMultipleDestinationMedia('invalid-id', [
        { buffer: Buffer.from('abc'), mimetype: 'image/jpeg', originalname: 'a.jpg' },
      ]),
    ).rejects.toThrow(ValidationError);
  });

  it('rejects uploads with empty file array', async () => {
    await expect(
      destinationService.uploadMultipleDestinationMedia(validDestId, []),
    ).rejects.toThrow(ValidationError);
  });

  it('uploads multiple files, marks first item primary, and returns added media', async () => {
    const mediaList: Array<Record<string, unknown>> = [];
    const mockMediaDoc = {
      _id: new mongoose.Types.ObjectId(validDestId),
      media: {
        reduce: vi.fn().mockReturnValue(-1),
        some: vi.fn().mockReturnValue(false),
        push: vi.fn((item: Record<string, unknown>) => {
          mediaList.push({
            ...item,
            _id: new mongoose.Types.ObjectId(),
          });
        }),
        slice: vi.fn(() =>
          mediaList.map((m) => ({
            ...m,
            _id: m._id || new mongoose.Types.ObjectId(),
          })),
        ),
      },
      save: vi.fn().mockResolvedValue(true),
    };

    vi.mocked(Destination.findById).mockResolvedValue(mockMediaDoc as never);

    mockStorageProvider.upload
      .mockResolvedValueOnce({
        url: 'https://cdn.example.com/a.jpg',
        providerId: 'image:public-a',
        type: 'image',
      })
      .mockResolvedValueOnce({
        url: 'https://cdn.example.com/b.mp4',
        providerId: 'video:public-b',
        type: 'video',
        thumbnailUrl: 'https://cdn.example.com/b.jpg',
      });

    const files = [
      { buffer: Buffer.from('img1'), mimetype: 'image/jpeg', originalname: 'a.jpg' },
      { buffer: Buffer.from('vid1'), mimetype: 'video/mp4', originalname: 'b.mp4' },
    ];

    const result = await destinationService.uploadMultipleDestinationMedia(
      validDestId,
      files,
    );

    expect(result).toHaveLength(2);
    expect(result[0]!.type).toBe('image');
    expect(result[0]!.isPrimary).toBe(true);
    expect(result[1]!.type).toBe('video');
    expect(result[1]!.isPrimary).toBe(false);
    expect(mockMediaDoc.save).toHaveBeenCalled();
  });

  it('cleans up uploaded assets from storage provider if destination.save() fails', async () => {
    const mockMediaDoc = {
      _id: new mongoose.Types.ObjectId(validDestId),
      media: {
        reduce: vi.fn().mockReturnValue(-1),
        some: vi.fn().mockReturnValue(false),
        push: vi.fn(),
      },
      save: vi.fn().mockRejectedValue(new Error('MongoDB write error')),
    };

    vi.mocked(Destination.findById).mockResolvedValue(mockMediaDoc as never);

    mockStorageProvider.upload.mockResolvedValueOnce({
      url: 'https://cdn.example.com/fail.jpg',
      providerId: 'image:public-fail',
      type: 'image',
    });

    const files = [
      { buffer: Buffer.from('img'), mimetype: 'image/jpeg', originalname: 'fail.jpg' },
    ];

    await expect(
      destinationService.uploadMultipleDestinationMedia(validDestId, files),
    ).rejects.toThrow('MongoDB write error');

    expect(mockStorageProvider.delete).toHaveBeenCalledWith('image:public-fail');
  });

  it('includes thumbnailUrl in listDestinationMedia responses sorted by order', async () => {
    const id1 = new mongoose.Types.ObjectId();
    const id2 = new mongoose.Types.ObjectId();
    vi.mocked(Destination.findById).mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValueOnce({
          media: [
            {
              _id: id2,
              url: 'https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/x/v.mp4',
              type: 'video',
              thumbnailUrl:
                'https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/x/v.jpg',
              alt: 'Drone flyover',
              order: 1,
              isPrimary: false,
            },
            {
              _id: id1,
              url: 'https://res.cloudinary.com/aurevia-cloud/image/upload/v1/aurevia/destinations/x/p.jpg',
              type: 'image',
              alt: 'Hero shot',
              order: 0,
              isPrimary: true,
            },
          ],
        }),
      }),
    } as never);

    const items = await destinationService.listDestinationMedia(validDestId);
    expect(items).toHaveLength(2);
    expect(items[0]!.id).toBe(id1.toString());
    expect(items[1]!.id).toBe(id2.toString());
    expect(items[1]!.thumbnailUrl).toBe(
      'https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/x/v.jpg',
    );
  });

  describe('getSignedUploadParams', () => {
    it('rejects invalid destination IDs, missing destinations, and archived destinations', async () => {
      await expect(destinationService.getSignedUploadParams('bad-id')).rejects.toThrow(
        ValidationError,
      );

      vi.mocked(Destination.findById).mockResolvedValueOnce(null);
      await expect(destinationService.getSignedUploadParams(validDestId)).rejects.toThrow(
        NotFoundError,
      );

      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'archived',
      } as never);
      await expect(destinationService.getSignedUploadParams(validDestId)).rejects.toThrow(
        ValidationError,
      );
    });

    it('rejects image byte requests larger than 10 MiB before signing', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'draft',
      } as never);

      await expect(
        destinationService.getSignedUploadParams(validDestId, {
          resourceType: 'image',
          bytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1,
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('returns local fallback notice outside production when Cloudinary is unavailable, and fails closed in production', async () => {
      vi.mocked(Destination.findById).mockResolvedValue({
        _id: validDestId,
        status: 'draft',
      } as never);

      mockStorageProvider.name = 'local';
      mockEnv.isProduction = false;
      const localRes = await destinationService.getSignedUploadParams(validDestId, {
        resourceType: 'image',
      });
      expect(localRes.directUploadAvailable).toBe(false);

      mockEnv.isProduction = true;
      await expect(
        destinationService.getSignedUploadParams(validDestId, { resourceType: 'image' }),
      ).rejects.toThrow(InternalError);
    });

    it('returns server-scoped signed Cloudinary params without exposing API secret', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'draft',
      } as never);

      mockStorageProvider.name = 'cloudinary';
      mockStorageProvider.signUpload.mockResolvedValueOnce({
        provider: 'cloudinary',
        cloudName: 'aurevia-cloud',
        uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-cloud/video/upload',
        signature: 'signed-hash',
        timestamp: 1734870000,
        apiKey: 'cloud-api-key',
        folder: `aurevia/destinations/${validDestId}`,
        publicId: 'direct-1234abcd',
        resourceType: 'video',
        allowedFormats: 'mp4,webm',
        maxBytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
      });

      const res = await destinationService.getSignedUploadParams(validDestId, {
        resourceType: 'video',
        bytes: 50 * BYTES_PER_MIB,
      });

      expect(mockStorageProvider.signUpload).toHaveBeenCalledWith(validDestId, 'video');
      expect(res.directUploadAvailable).toBe(true);
      expect(JSON.stringify(res)).not.toContain('super-secret-never-return');
    });
  });

  describe('finalizeDestinationMedia', () => {
    const validImageUrl = `https://res.cloudinary.com/aurevia-cloud/image/upload/v1/aurevia/destinations/${validDestId}/direct-1234.jpg`;
    const validImageProviderId = `image:aurevia/destinations/${validDestId}/direct-1234`;
    const validVideoUrl = `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${validDestId}/direct-5678.mp4`;
    const validVideoProviderId = `video:aurevia/destinations/${validDestId}/direct-5678`;

    beforeEach(() => {
      mockStorageProvider.name = 'cloudinary';
      mockStorageProvider.isConfigured.mockReturnValue(true);
    });

    it('rejects untrusted hosts, wrong cloud names, wrong destination folders, and type mismatches', async () => {
      vi.mocked(Destination.findById).mockResolvedValue({
        _id: validDestId,
        status: 'draft',
        media: [],
      } as never);

      // Wrong host
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: `https://evil.example.com/aurevia-cloud/image/upload/v1/aurevia/destinations/${validDestId}/direct-1234.jpg`,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);

      // Wrong cloud name
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: `https://res.cloudinary.com/wrong-cloud/image/upload/v1/aurevia/destinations/${validDestId}/direct-1234.jpg`,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);

      // Wrong destination folder
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: `image:aurevia/destinations/${otherDestId}/direct-1234`,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('rejects assets whose server-verified Cloudinary format, type, or byte size fails policy', async () => {
      vi.mocked(Destination.findById).mockResolvedValue({
        _id: validDestId,
        status: 'draft',
        media: [],
      } as never);

      // Cloudinary reports resource_type='video' while caller claimed 'image'
      mockStorageProvider.verifyUploadedAsset.mockResolvedValueOnce({
        publicId: `aurevia/destinations/${validDestId}/direct-1234`,
        resourceType: 'video',
        format: 'mp4',
        bytes: 1024,
        secureUrl: validImageUrl,
      });
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);

      // Cloudinary reports unsupported format ('gif')
      mockStorageProvider.verifyUploadedAsset.mockResolvedValueOnce({
        publicId: `aurevia/destinations/${validDestId}/direct-1234`,
        resourceType: 'image',
        format: 'gif',
        bytes: 1024,
        secureUrl: validImageUrl,
      });
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);

      // Cloudinary reports actual size > 10 MiB image limit even if client claimed small bytes
      mockStorageProvider.verifyUploadedAsset.mockResolvedValueOnce({
        publicId: `aurevia/destinations/${validDestId}/direct-1234`,
        resourceType: 'image',
        format: 'jpg',
        bytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1,
        secureUrl: validImageUrl,
      });
      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: validImageProviderId,
          type: 'image',
          bytes: 5000,
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('rejects duplicate finalization without deleting the already-attached cloud asset', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'draft',
        media: [{ providerId: validImageProviderId }],
      } as never);

      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow(ConflictError);

      expect(mockStorageProvider.verifyUploadedAsset).not.toHaveBeenCalled();
      expect(mockStorageProvider.delete).not.toHaveBeenCalled();
    });

    it('persists verified video with providerId and thumbnailUrl atomically and updates primary cover cleanly', async () => {
      const thumbUrl = `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/aurevia/destinations/${validDestId}/direct-5678.jpg`;
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'draft',
        media: [{ _id: new mongoose.Types.ObjectId(), providerId: validImageProviderId, order: 0, isPrimary: true }],
      } as never);

      mockStorageProvider.verifyUploadedAsset.mockResolvedValueOnce({
        publicId: `aurevia/destinations/${validDestId}/direct-5678`,
        resourceType: 'video',
        format: 'mp4',
        bytes: 25 * BYTES_PER_MIB,
        secureUrl: validVideoUrl,
        thumbnailUrl: thumbUrl,
      });

      vi.mocked(Destination.updateOne).mockResolvedValueOnce({ acknowledged: true } as never);
      vi.mocked(Destination.findOneAndUpdate).mockImplementationOnce((async (
        _filter: unknown,
        update: { $push: { media: Record<string, unknown> } },
      ) => ({
        _id: validDestId,
        media: [update.$push.media],
      })) as never);

      const saved = await destinationService.finalizeDestinationMedia(validDestId, {
        url: validVideoUrl,
        providerId: validVideoProviderId,
        type: 'video',
        alt: 'Sunset over lakes',
        isPrimary: true,
      });

      expect(Destination.updateOne).toHaveBeenCalledWith(
        { _id: validDestId },
        { $set: { 'media.$[].isPrimary': false } },
      );

      const firstCall = vi.mocked(Destination.findOneAndUpdate).mock.calls[0] as unknown as [
        unknown,
        { $push: { media: Record<string, unknown> } },
      ];
      const pushedArg = firstCall[1].$push.media;
      expect(pushedArg.providerId).toBe(validVideoProviderId);
      expect(pushedArg.thumbnailUrl).toBe(thumbUrl);
      expect(pushedArg.order).toBe(1);
      expect(pushedArg.isPrimary).toBe(true);

      expect(saved.url).toBe(validVideoUrl);
      expect(saved.thumbnailUrl).toBe(thumbUrl);
      expect(saved.isPrimary).toBe(true);

      // Verify deleteDestinationMedia deletes stored providerId cleanly
      const pullFn = vi.fn();
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        media: Object.assign(
          [{ _id: saved.id, providerId: validVideoProviderId, isPrimary: false }],
          {
            id: () => ({ _id: saved.id, providerId: validVideoProviderId, isPrimary: false }),
            pull: pullFn,
          },
        ),
        save: vi.fn().mockResolvedValueOnce(true),
      } as never);

      await destinationService.deleteDestinationMedia(validDestId, saved.id);
      expect(mockStorageProvider.delete).toHaveBeenCalledWith(validVideoProviderId);
    });

    it('rolls back Cloudinary asset when atomic DB persistence fails unexpectedly', async () => {
      vi.mocked(Destination.findById).mockResolvedValueOnce({
        _id: validDestId,
        status: 'draft',
        media: [],
      } as never);

      mockStorageProvider.verifyUploadedAsset.mockResolvedValueOnce({
        publicId: `aurevia/destinations/${validDestId}/direct-1234`,
        resourceType: 'image',
        format: 'jpg',
        bytes: 1024 * 500,
        secureUrl: validImageUrl,
      });

      vi.mocked(Destination.findOneAndUpdate).mockRejectedValueOnce(new Error('DB write error'));

      await expect(
        destinationService.finalizeDestinationMedia(validDestId, {
          url: validImageUrl,
          providerId: validImageProviderId,
          type: 'image',
          alt: '',
          isPrimary: false,
        }),
      ).rejects.toThrow('DB write error');

      expect(mockStorageProvider.delete).toHaveBeenCalledWith(validImageProviderId);
    });
  });
});
