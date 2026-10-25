import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ValidationError } from '../../../core/errors/index.js';

// Mock destination model
vi.mock('../destination.model.js', () => ({
  Destination: {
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

describe('Destination Media Service — Multi-File & Video Operations', () => {
  const validDestId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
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
    const mediaList: any[] = [];
    const mockMediaDoc: any = {
      _id: new mongoose.Types.ObjectId(validDestId),
      media: {
        reduce: vi.fn().mockReturnValue(-1),
        some: vi.fn().mockReturnValue(false),
        push: vi.fn((item) => {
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

    (Destination.findById as any).mockResolvedValue(mockMediaDoc);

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
    expect(result[0].type).toBe('image');
    expect(result[0].isPrimary).toBe(true);
    expect(result[1].type).toBe('video');
    expect(result[1].isPrimary).toBe(false);
    expect(mockMediaDoc.save).toHaveBeenCalled();
  });

  it('cleans up uploaded assets from storage provider if destination.save() fails', async () => {
    const mockMediaDoc: any = {
      _id: new mongoose.Types.ObjectId(validDestId),
      media: {
        reduce: vi.fn().mockReturnValue(-1),
        some: vi.fn().mockReturnValue(false),
        push: vi.fn(),
      },
      save: vi.fn().mockRejectedValue(new Error('MongoDB write error')),
    };

    (Destination.findById as any).mockResolvedValue(mockMediaDoc);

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

    // Verify cleanup was invoked to prevent orphaned assets
    expect(mockStorageProvider.delete).toHaveBeenCalledWith('image:public-fail');
  });
});
