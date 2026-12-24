import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InternalError, ValidationError } from '../../errors/index.js';

const mockCloudinarySdk = vi.hoisted(() => ({
  config: vi.fn(),
  utils: {
    api_sign_request: vi.fn(() => 'mocked-sha1-signature'),
  },
  api: {
    resource: vi.fn(),
  },
  url: vi.fn(
    (publicId: string, opts: { format?: string }) =>
      `https://res.cloudinary.com/aurevia-test/video/upload/${publicId}.${opts.format ?? 'jpg'}`,
  ),
  uploader: {
    destroy: vi.fn().mockResolvedValue({ result: 'ok' }),
    upload_stream: vi.fn(),
  },
}));

vi.mock('cloudinary', () => ({
  v2: mockCloudinarySdk,
}));

vi.mock('../../../config/env.js', () => ({
  env: {
    isTest: true,
    cloudinary: {
      cloudName: 'aurevia-test',
      apiKey: 'test-api-key',
      apiSecret: 'test-api-secret-value',
    },
  },
}));

vi.mock('../../logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { CloudinaryProvider } from '../providers/cloudinary.js';

describe('CloudinaryProvider — Signed Direct Uploads & Asset Verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signs folder, allowed_formats, public_id, and timestamp cleanly without leaking API secret', async () => {
    const provider = new CloudinaryProvider();
    const signed = await provider.signUpload('64a1b2c3d4e5f6a7b8c9d0e1', 'video');

    expect(mockCloudinarySdk.utils.api_sign_request).toHaveBeenCalledWith(
      expect.objectContaining({
        allowed_formats: 'mp4,webm',
        folder: 'aurevia/destinations/64a1b2c3d4e5f6a7b8c9d0e1',
        public_id: expect.stringMatching(/^direct-[a-f0-9]{16}$/),
        timestamp: expect.any(Number),
      }),
      'test-api-secret-value',
    );

    expect(signed).toEqual(
      expect.objectContaining({
        provider: 'cloudinary',
        cloudName: 'aurevia-test',
        uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-test/video/upload',
        signature: 'mocked-sha1-signature',
        apiKey: 'test-api-key',
        folder: 'aurevia/destinations/64a1b2c3d4e5f6a7b8c9d0e1',
        resourceType: 'video',
        allowedFormats: 'mp4,webm',
      }),
    );
    expect(JSON.stringify(signed)).not.toContain('test-api-secret-value');
  });

  it('verifies asset metadata via Cloudinary Admin API and derives video poster thumbnail', async () => {
    const provider = new CloudinaryProvider();
    mockCloudinarySdk.api.resource.mockResolvedValueOnce({
      public_id: 'aurevia/destinations/64a1/direct-123',
      resource_type: 'video',
      format: 'MP4',
      bytes: 12_345_678,
      secure_url: 'https://res.cloudinary.com/aurevia-test/video/upload/v1/aurevia/destinations/64a1/direct-123.mp4',
    });

    const verified = await provider.verifyUploadedAsset('aurevia/destinations/64a1/direct-123', 'video');

    expect(mockCloudinarySdk.api.resource).toHaveBeenCalledWith(
      'aurevia/destinations/64a1/direct-123',
      { resource_type: 'video' },
    );
    expect(verified).toEqual({
      publicId: 'aurevia/destinations/64a1/direct-123',
      resourceType: 'video',
      format: 'mp4',
      bytes: 12_345_678,
      secureUrl: 'https://res.cloudinary.com/aurevia-test/video/upload/v1/aurevia/destinations/64a1/direct-123.mp4',
      thumbnailUrl: 'https://res.cloudinary.com/aurevia-test/video/upload/aurevia/destinations/64a1/direct-123.jpg',
    });
  });

  it('maps missing Cloudinary assets (404) to ValidationError and upstream failures to InternalError', async () => {
    const provider = new CloudinaryProvider();

    mockCloudinarySdk.api.resource.mockRejectedValueOnce({ error: { http_code: 404 } });
    await expect(
      provider.verifyUploadedAsset('aurevia/destinations/64a1/missing', 'image'),
    ).rejects.toThrow(ValidationError);

    mockCloudinarySdk.api.resource.mockRejectedValueOnce(new Error('Network timeout'));
    await expect(
      provider.verifyUploadedAsset('aurevia/destinations/64a1/err', 'image'),
    ).rejects.toThrow(InternalError);
  });
});
