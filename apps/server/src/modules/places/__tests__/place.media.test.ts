import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ValidationError, NotFoundError } from '../../../core/errors/index.js';

// Mock Place model
vi.mock('../place.model.js', () => ({
  Place: {
    findById: vi.fn(),
  },
}));

// Mock logger
vi.mock('../../../core/logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock media storage provider
const mockStorageProvider = {
  name: 'mock-storage',
  isConfigured: vi.fn().mockReturnValue(true),
  upload: vi.fn(),
  delete: vi.fn().mockResolvedValue(undefined),
};

vi.mock('../../../core/media/index.js', () => ({
  getMediaStorageProvider: vi.fn(() => mockStorageProvider),
}));

import { Place } from '../place.model.js';
import * as placeService from '../place.service.js';

describe('Place Media Service — Upload & Delete Operations', () => {
  const validPlaceId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('uploadPlaceMedia', () => {
    it('rejects uploads with invalid place ID format', async () => {
      await expect(
        placeService.uploadPlaceMedia(
          'invalid-id',
          Buffer.from('image-data'),
          'image/jpeg',
          'lake.jpg',
        ),
      ).rejects.toThrow(ValidationError);
    });

    it('rejects upload when place is not found', async () => {
      (Place.findById as any).mockResolvedValue(null);

      await expect(
        placeService.uploadPlaceMedia(
          validPlaceId,
          Buffer.from('image-data'),
          'image/jpeg',
          'lake.jpg',
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it('successfully uploads file using getMediaStorageProvider() and saves media item', async () => {
      const mediaList: any[] = [];
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockPlaceDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      // Define index access on media to return last added item
      Object.defineProperty(mockPlaceDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/places/lake.jpg',
        providerId: 'local:aurevia/places/lake.jpg',
        type: 'image',
        thumbnailUrl: 'https://cdn.example.com/places/lake-thumb.jpg',
      });

      const result = await placeService.uploadPlaceMedia(
        validPlaceId,
        Buffer.from('image-data'),
        'image/jpeg',
        'lake.jpg',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/jpeg',
        originalname: 'lake.jpg',
        folder: `aurevia/places/${validPlaceId}`,
      });

      expect(mockPlaceDoc.save).toHaveBeenCalled();
      expect(result.url).toBe('https://cdn.example.com/places/lake.jpg');
      expect(result.isPrimary).toBe(true);
    });

    it('successfully uploads file using local storage provider in development', async () => {
      mockStorageProvider.name = 'local';
      const mediaList: any[] = [];
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockPlaceDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      Object.defineProperty(mockPlaceDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: '/uploads/aurevia/places/lake-123.jpg',
        providerId: 'local:aurevia/places/lake-123.jpg',
        type: 'image',
        thumbnailUrl: undefined,
      });

      const result = await placeService.uploadPlaceMedia(
        validPlaceId,
        Buffer.from('local-image-data'),
        'image/jpeg',
        'lake.jpg',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/jpeg',
        originalname: 'lake.jpg',
        folder: `aurevia/places/${validPlaceId}`,
      });
      expect(result.url).toBe('/uploads/aurevia/places/lake-123.jpg');
      expect(result.isPrimary).toBe(true);
    });

    it('successfully uploads file using Cloudinary provider in production', async () => {
      mockStorageProvider.name = 'cloudinary';
      const mediaList: any[] = [];
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockPlaceDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      Object.defineProperty(mockPlaceDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/aurevia/image/upload/v1/aurevia/places/lake.jpg',
        providerId: 'aurevia/places/lake',
        type: 'image',
        thumbnailUrl: 'https://res.cloudinary.com/aurevia/image/upload/c_thumb,w_300/v1/aurevia/places/lake.jpg',
      });

      const result = await placeService.uploadPlaceMedia(
        validPlaceId,
        Buffer.from('cloud-image-data'),
        'image/jpeg',
        'lake.jpg',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/jpeg',
        originalname: 'lake.jpg',
        folder: `aurevia/places/${validPlaceId}`,
      });
      expect(result.url).toContain('res.cloudinary.com');
      expect(result.isPrimary).toBe(true);
    });

    it('propagates error and aborts save if storage provider upload fails', async () => {
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn(),
      };

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);
      mockStorageProvider.upload.mockRejectedValueOnce(new Error('Local disk full'));

      await expect(
        placeService.uploadPlaceMedia(
          validPlaceId,
          Buffer.from('image-data'),
          'image/jpeg',
          'lake.jpg',
        ),
      ).rejects.toThrow('Local disk full');

      expect(mockPlaceDoc.save).not.toHaveBeenCalled();
    });

    it('cleans up uploaded asset from storage provider if place.save() fails', async () => {
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn().mockRejectedValue(new Error('DB write conflict')),
      };

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/places/fail.jpg',
        providerId: 'local:aurevia/places/fail.jpg',
        type: 'image',
      });

      await expect(
        placeService.uploadPlaceMedia(
          validPlaceId,
          Buffer.from('image-data'),
          'image/jpeg',
          'fail.jpg',
        ),
      ).rejects.toThrow('DB write conflict');

      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/places/fail.jpg');
    });

    it('logs warning and rethrows original DB error if cleanup delete fails', async () => {
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn().mockRejectedValue(new Error('Database lock error')),
      };

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/places/cleanup-fail.jpg',
        providerId: 'local:aurevia/places/cleanup-fail.jpg',
        type: 'image',
      });
      mockStorageProvider.delete.mockRejectedValueOnce(new Error('Storage delete failure'));

      await expect(
        placeService.uploadPlaceMedia(
          validPlaceId,
          Buffer.from('image-data'),
          'image/jpeg',
          'cleanup-fail.jpg',
        ),
      ).rejects.toThrow('Database lock error');

      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/places/cleanup-fail.jpg');
    });
  });

  describe('deletePlaceMedia', () => {
    it('removes media from document and deletes from storage provider', async () => {
      const mediaId = new mongoose.Types.ObjectId().toString();
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          id: vi.fn().mockReturnValue({
            _id: mediaId,
            providerId: 'local:aurevia/places/old.jpg',
          }),
          pull: vi.fn(),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);

      await placeService.deletePlaceMedia(validPlaceId, mediaId);

      expect(mockPlaceDoc.media.pull).toHaveBeenCalledWith({ _id: mediaId });
      expect(mockPlaceDoc.save).toHaveBeenCalled();
      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/places/old.jpg');
    });

    it('does not fail request if storage provider delete fails', async () => {
      const mediaId = new mongoose.Types.ObjectId().toString();
      const mockPlaceDoc: any = {
        _id: new mongoose.Types.ObjectId(validPlaceId),
        media: {
          id: vi.fn().mockReturnValue({
            _id: mediaId,
            providerId: 'local:aurevia/places/missing.jpg',
          }),
          pull: vi.fn(),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      (Place.findById as any).mockResolvedValue(mockPlaceDoc);
      mockStorageProvider.delete.mockRejectedValueOnce(new Error('Remote deletion failed'));

      // Should complete without throwing since DB was already updated
      await expect(
        placeService.deletePlaceMedia(validPlaceId, mediaId),
      ).resolves.not.toThrow();

      expect(mockPlaceDoc.media.pull).toHaveBeenCalledWith({ _id: mediaId });
      expect(mockPlaceDoc.save).toHaveBeenCalled();
    });
  });
});
