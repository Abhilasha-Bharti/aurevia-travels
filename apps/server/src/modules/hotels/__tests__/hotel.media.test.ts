import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ValidationError, NotFoundError } from '../../../core/errors/index.js';

// Mock Hotel model
vi.mock('../hotel.model.js', () => ({
  Hotel: {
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

import { Hotel } from '../hotel.model.js';
import * as hotelService from '../hotel.service.js';

describe('Hotel Media Service — Upload & Delete Operations', () => {
  const validHotelId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('uploadHotelMedia', () => {
    it('rejects uploads with invalid hotel ID format', async () => {
      await expect(
        hotelService.uploadHotelMedia(
          'invalid-id',
          Buffer.from('image-data'),
          'image/jpeg',
          'suite.jpg',
        ),
      ).rejects.toThrow(ValidationError);
    });

    it('rejects upload when hotel is not found', async () => {
      (Hotel.findById as any).mockResolvedValue(null);

      await expect(
        hotelService.uploadHotelMedia(
          validHotelId,
          Buffer.from('image-data'),
          'image/jpeg',
          'suite.jpg',
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it('successfully uploads file using getMediaStorageProvider() and saves media item', async () => {
      const mediaList: any[] = [];
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockHotelDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      // Define index access on media to return last added item
      Object.defineProperty(mockHotelDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/hotels/suite.jpg',
        providerId: 'local:aurevia/hotels/suite.jpg',
        type: 'image',
        thumbnailUrl: 'https://cdn.example.com/hotels/suite-thumb.jpg',
      });

      const result = await hotelService.uploadHotelMedia(
        validHotelId,
        Buffer.from('image-data'),
        'image/jpeg',
        'suite.jpg',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/jpeg',
        originalname: 'suite.jpg',
        folder: `aurevia/hotels/${validHotelId}`,
      });

      expect(mockHotelDoc.save).toHaveBeenCalled();
      expect(result.url).toBe('https://cdn.example.com/hotels/suite.jpg');
      expect(result.isPrimary).toBe(true);
    });

    it('successfully uploads file using local storage provider in development', async () => {
      mockStorageProvider.name = 'local';
      const mediaList: any[] = [];
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockHotelDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      Object.defineProperty(mockHotelDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: '/uploads/aurevia/hotels/villa-123.webp',
        providerId: 'local:aurevia/hotels/villa-123.webp',
        type: 'image',
        thumbnailUrl: undefined,
      });

      const result = await hotelService.uploadHotelMedia(
        validHotelId,
        Buffer.from('local-image-data'),
        'image/webp',
        'villa.webp',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/webp',
        originalname: 'villa.webp',
        folder: `aurevia/hotels/${validHotelId}`,
      });
      expect(result.url).toBe('/uploads/aurevia/hotels/villa-123.webp');
      expect(result.isPrimary).toBe(true);
    });

    it('successfully uploads file using Cloudinary provider in production', async () => {
      mockStorageProvider.name = 'cloudinary';
      const mediaList: any[] = [];
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn((item) => {
            const added = { ...item, _id: new mongoose.Types.ObjectId() };
            mediaList.push(added);
            mockHotelDoc.media.length = mediaList.length;
          }),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      Object.defineProperty(mockHotelDoc.media, '0', {
        get: () => mediaList[0],
      });

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/aurevia/image/upload/v1/aurevia/hotels/deluxe.jpg',
        providerId: 'aurevia/hotels/deluxe',
        type: 'image',
        thumbnailUrl: 'https://res.cloudinary.com/aurevia/image/upload/c_thumb,w_300/v1/aurevia/hotels/deluxe.jpg',
      });

      const result = await hotelService.uploadHotelMedia(
        validHotelId,
        Buffer.from('cloud-image-data'),
        'image/jpeg',
        'deluxe.jpg',
      );

      expect(mockStorageProvider.upload).toHaveBeenCalledWith({
        buffer: expect.any(Buffer),
        mimetype: 'image/jpeg',
        originalname: 'deluxe.jpg',
        folder: `aurevia/hotels/${validHotelId}`,
      });
      expect(result.url).toContain('res.cloudinary.com');
      expect(result.isPrimary).toBe(true);
    });

    it('propagates error and aborts save if storage provider upload fails', async () => {
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn(),
      };

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);
      mockStorageProvider.upload.mockRejectedValueOnce(new Error('Storage quota exceeded'));

      await expect(
        hotelService.uploadHotelMedia(
          validHotelId,
          Buffer.from('image-data'),
          'image/jpeg',
          'suite.jpg',
        ),
      ).rejects.toThrow('Storage quota exceeded');

      expect(mockHotelDoc.save).not.toHaveBeenCalled();
    });

    it('cleans up uploaded asset from storage provider if hotel.save() fails', async () => {
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn().mockRejectedValue(new Error('DB write failure')),
      };

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/hotels/fail.jpg',
        providerId: 'local:aurevia/hotels/fail.jpg',
        type: 'image',
      });

      await expect(
        hotelService.uploadHotelMedia(
          validHotelId,
          Buffer.from('image-data'),
          'image/jpeg',
          'fail.jpg',
        ),
      ).rejects.toThrow('DB write failure');

      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/hotels/fail.jpg');
    });

    it('logs warning and rethrows original DB error if cleanup delete fails', async () => {
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          reduce: vi.fn().mockReturnValue(-1),
          length: 0,
          push: vi.fn(),
        },
        save: vi.fn().mockRejectedValue(new Error('Database disconnect')),
      };

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      mockStorageProvider.upload.mockResolvedValueOnce({
        url: 'https://cdn.example.com/hotels/cleanup-fail.jpg',
        providerId: 'local:aurevia/hotels/cleanup-fail.jpg',
        type: 'image',
      });
      mockStorageProvider.delete.mockRejectedValueOnce(new Error('Storage delete timeout'));

      await expect(
        hotelService.uploadHotelMedia(
          validHotelId,
          Buffer.from('image-data'),
          'image/jpeg',
          'cleanup-fail.jpg',
        ),
      ).rejects.toThrow('Database disconnect');

      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/hotels/cleanup-fail.jpg');
    });
  });

  describe('deleteHotelMedia', () => {
    it('removes media from document and deletes from storage provider', async () => {
      const mediaId = new mongoose.Types.ObjectId().toString();
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          id: vi.fn().mockReturnValue({
            _id: mediaId,
            providerId: 'local:aurevia/hotels/old.jpg',
          }),
          pull: vi.fn(),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);

      await hotelService.deleteHotelMedia(validHotelId, mediaId);

      expect(mockHotelDoc.media.pull).toHaveBeenCalledWith({ _id: mediaId });
      expect(mockHotelDoc.save).toHaveBeenCalled();
      expect(mockStorageProvider.delete).toHaveBeenCalledWith('local:aurevia/hotels/old.jpg');
    });

    it('does not fail request if storage provider delete fails', async () => {
      const mediaId = new mongoose.Types.ObjectId().toString();
      const mockHotelDoc: any = {
        _id: new mongoose.Types.ObjectId(validHotelId),
        media: {
          id: vi.fn().mockReturnValue({
            _id: mediaId,
            providerId: 'local:aurevia/hotels/missing.jpg',
          }),
          pull: vi.fn(),
        },
        save: vi.fn().mockResolvedValue(true),
      };

      (Hotel.findById as any).mockResolvedValue(mockHotelDoc);
      mockStorageProvider.delete.mockRejectedValueOnce(new Error('Remote deletion failed'));

      // Should complete without throwing since DB was already updated
      await expect(
        hotelService.deleteHotelMedia(validHotelId, mediaId),
      ).resolves.not.toThrow();

      expect(mockHotelDoc.media.pull).toHaveBeenCalledWith({ _id: mediaId });
      expect(mockHotelDoc.save).toHaveBeenCalled();
    });
  });
});
