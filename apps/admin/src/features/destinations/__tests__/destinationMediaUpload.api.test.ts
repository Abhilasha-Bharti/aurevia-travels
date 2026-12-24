// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
} from '@aurevia/validation';
import { adminApiClient } from '@/lib/api-client';
import {
  DestinationMediaUploadError,
  cloudinaryUploadClient,
  finalizeDestinationMedia,
  signDestinationMediaUpload,
  uploadDestinationMediaDirect,
  uploadFileDirectToCloudinary,
  type DirectMediaUploadProgress,
} from '../api/destinationMediaUpload.api';

vi.mock('@/lib/api-client', () => ({
  adminApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Destination Direct Cloudinary Media Upload API Client', () => {
  const destId = '64a1b2c3d4e5f6a7b8c9d0e1';

  const validSignedImage = {
    directUploadAvailable: true as const,
    provider: 'cloudinary' as const,
    cloudName: 'aurevia-cloud',
    uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-cloud/image/upload',
    signature: 'sha1-signed-image-token',
    timestamp: 1734870000,
    apiKey: 'cld-public-key',
    folder: `aurevia/destinations/${destId}`,
    publicId: 'direct-abcd1234',
    resourceType: 'image' as const,
    allowedFormats: 'jpg,jpeg,png,webp,avif',
    maxBytes: DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  };

  const validSignedVideo = {
    ...validSignedImage,
    uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-cloud/video/upload',
    publicId: 'direct-vid9876',
    resourceType: 'video' as const,
    allowedFormats: 'mp4,webm',
    maxBytes: DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps cloudinaryUploadClient isolated without Authorization headers, CSRF headers, or credentials', () => {
    expect(cloudinaryUploadClient).not.toBe(adminApiClient);
    expect(cloudinaryUploadClient.defaults.withCredentials).toBe(false);
    expect(cloudinaryUploadClient.defaults.headers.common?.Authorization).toBeUndefined();
    expect(cloudinaryUploadClient.defaults.headers.common?.['X-Requested-With']).toBeUndefined();
  });

  it('requests signed upload params with correct destinationId and file metadata', async () => {
    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: { success: true, data: validSignedImage },
    });

    const result = await signDestinationMediaUpload(destId, {
      resourceType: 'image',
      filename: 'palace.jpg',
      mimetype: 'image/jpeg',
      bytes: 2048,
    });

    expect(adminApiClient.post).toHaveBeenCalledWith(
      `/destinations/${destId}/media/sign-upload`,
      {
        resourceType: 'image',
        filename: 'palace.jpg',
        mimetype: 'image/jpeg',
        bytes: 2048,
      },
      { signal: undefined },
    );
    expect(result).toEqual(validSignedImage);
  });

  it('rejects invalid, incomplete, wrong-folder, or untrusted signed responses from backend', async () => {
    // Missing signature / cloudName
    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          directUploadAvailable: true,
          provider: 'cloudinary',
          uploadUrl: 'https://api.cloudinary.com/v1_1/aurevia-cloud/image/upload',
        },
      },
    });
    await expect(
      signDestinationMediaUpload(destId, { resourceType: 'image' }),
    ).rejects.toMatchObject({
      stage: 'sign',
      code: 'INVALID_SIGNED_RESPONSE',
    });

    // Scope mismatch (folder belongs to another destination)
    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...validSignedImage,
          folder: 'aurevia/destinations/other-dest-id',
        },
      },
    });
    await expect(
      signDestinationMediaUpload(destId, { resourceType: 'image' }),
    ).rejects.toMatchObject({
      stage: 'sign',
      code: 'INVALID_SIGNED_RESPONSE',
    });

    // Non-Cloudinary upload URL host
    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...validSignedImage,
          uploadUrl: 'https://evil.example.com/v1_1/aurevia-cloud/image/upload',
        },
      },
    });
    await expect(
      signDestinationMediaUpload(destId, { resourceType: 'image' }),
    ).rejects.toMatchObject({
      stage: 'sign',
      code: 'INVALID_SIGNED_RESPONSE',
    });
  });

  it('uploads directly to Cloudinary video URL using exact signed params, tracks progress, and sends no cookies or Authorization headers', async () => {
    const file = new File([new Uint8Array(1024)], 'aerial.mp4', { type: 'video/mp4' });
    const progressEvents: DirectMediaUploadProgress[] = [];

    const cloudinaryPostSpy = vi
      .spyOn(cloudinaryUploadClient, 'post')
      .mockImplementationOnce(async (_url, _data, config) => {
        config?.onUploadProgress?.({ loaded: 512, total: 1024 } as never);
        config?.onUploadProgress?.({ loaded: 1024, total: 1024 } as never);
        return {
          data: {
            secure_url: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/${validSignedVideo.folder}/${validSignedVideo.publicId}.mp4`,
            public_id: `${validSignedVideo.folder}/${validSignedVideo.publicId}`,
            resource_type: 'video',
            format: 'mp4',
            bytes: 1024,
          },
        };
      });

    const uploaded = await uploadFileDirectToCloudinary(file, validSignedVideo, {
      onProgress: (ev) => progressEvents.push(ev),
    });

    expect(cloudinaryPostSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, sentFormData, requestConfig] = cloudinaryPostSpy.mock.calls[0]!;
    expect(calledUrl).toBe('https://api.cloudinary.com/v1_1/aurevia-cloud/video/upload');
    expect(requestConfig?.withCredentials).toBe(false);
    expect(requestConfig?.headers).toBeUndefined();

    const formData = sentFormData as FormData;
    expect(formData.get('api_key')).toBe('cld-public-key');
    expect(formData.get('timestamp')).toBe('1734870000');
    expect(formData.get('signature')).toBe('sha1-signed-image-token');
    expect(formData.get('folder')).toBe(`aurevia/destinations/${destId}`);
    expect(formData.get('public_id')).toBe('direct-vid9876');
    expect(formData.get('allowed_formats')).toBe('mp4,webm');
    expect(formData.get('api_secret')).toBeNull();

    expect(progressEvents.map((p) => p.percentage)).toEqual([50, 100]);
    expect(uploaded).toEqual({
      url: `https://res.cloudinary.com/aurevia-cloud/video/upload/v1/${validSignedVideo.folder}/${validSignedVideo.publicId}.mp4`,
      providerId: `video:aurevia/destinations/${destId}/direct-vid9876`,
      type: 'video',
      format: 'mp4',
      bytes: 1024,
    });
  });

  it('supports AbortController cancellation before and during Cloudinary upload', async () => {
    const file = new File([new Uint8Array(256)], 'clip.mp4', { type: 'video/mp4' });

    const preAborted = new AbortController();
    preAborted.abort();
    const postSpy = vi.spyOn(cloudinaryUploadClient, 'post');

    await expect(
      uploadFileDirectToCloudinary(file, validSignedVideo, { signal: preAborted.signal }),
    ).rejects.toMatchObject({
      isCancelled: true,
      code: 'UPLOAD_CANCELLED',
    });
    expect(postSpy).not.toHaveBeenCalled();

    // Mid-flight Axios cancellation
    const activeController = new AbortController();
    postSpy.mockRejectedValueOnce(
      Object.assign(new Error('canceled'), { code: 'ERR_CANCELED', name: 'CanceledError' }),
    );
    await expect(
      uploadFileDirectToCloudinary(file, validSignedVideo, { signal: activeController.signal }),
    ).rejects.toMatchObject({
      isCancelled: true,
      stage: 'cloudinary',
      code: 'UPLOAD_CANCELLED',
    });
  });

  it('returns fallback_required cleanly when backend indicates directUploadAvailable=false (local dev)', async () => {
    const file = new File([new Uint8Array(512)], 'lake.jpg', { type: 'image/jpeg' });
    const cloudinaryPostSpy = vi.spyOn(cloudinaryUploadClient, 'post');

    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          directUploadAvailable: false,
          message: 'Use standard server upload endpoint.',
        },
      },
    });

    const result = await uploadDestinationMediaDirect({
      destinationId: destId,
      file,
    });

    expect(result).toEqual({
      status: 'fallback_required',
      reason: 'Use standard server upload endpoint.',
    });
    expect(cloudinaryPostSpy).not.toHaveBeenCalled();
    expect(adminApiClient.post).toHaveBeenCalledTimes(1);
  });

  it('runs the full sign -> direct Cloudinary -> finalize sequence and returns backend-confirmed IMedia', async () => {
    const file = new File([new Uint8Array(2048)], 'palace.jpg', { type: 'image/jpeg' });
    const progressLog: DirectMediaUploadProgress[] = [];

    const finalizedRecord = {
      _id: 'media-confirmed-1',
      url: `https://res.cloudinary.com/aurevia-cloud/image/upload/v1/${validSignedImage.folder}/${validSignedImage.publicId}.jpg`,
      type: 'image' as const,
      alt: 'City Palace',
      order: 0,
      isPrimary: true,
    };

    vi.mocked(adminApiClient.post)
      .mockResolvedValueOnce({
        data: { success: true, data: validSignedImage },
      })
      .mockResolvedValueOnce({
        data: { success: true, data: finalizedRecord },
      });

    vi.spyOn(cloudinaryUploadClient, 'post').mockResolvedValueOnce({
      data: {
        secure_url: finalizedRecord.url,
        public_id: `${validSignedImage.folder}/${validSignedImage.publicId}`,
        resource_type: 'image',
        format: 'jpg',
        bytes: 2048,
      },
    });

    const result = await uploadDestinationMediaDirect({
      destinationId: destId,
      file,
      alt: 'City Palace',
      isPrimary: true,
      onProgress: (p) => progressLog.push(p),
    });

    expect(result).toEqual({
      status: 'uploaded',
      media: {
        ...finalizedRecord,
        id: 'media-confirmed-1',
      },
    });

    expect(adminApiClient.post).toHaveBeenNthCalledWith(
      2,
      `/destinations/${destId}/media/finalize`,
      {
        url: finalizedRecord.url,
        providerId: `image:aurevia/destinations/${destId}/direct-abcd1234`,
        type: 'image',
        format: 'jpg',
        bytes: 2048,
        alt: 'City Palace',
        isPrimary: true,
      },
      { signal: undefined },
    );
    expect(progressLog[progressLog.length - 1]?.stage).toBe('finalize');
    expect(progressLog[progressLog.length - 1]?.percentage).toBe(100);
  });

  it('propagates Cloudinary failure without calling finalize or exposing secrets', async () => {
    const file = new File([new Uint8Array(1024)], 'palace.jpg', { type: 'image/jpeg' });

    vi.mocked(adminApiClient.post).mockResolvedValueOnce({
      data: { success: true, data: validSignedImage },
    });

    vi.spyOn(cloudinaryUploadClient, 'post').mockRejectedValueOnce({
      response: {
        status: 400,
        data: { error: { message: 'Unsupported image format rejected by Cloudinary' } },
      },
      config: { headers: { Authorization: 'should-never-appear' } },
    });

    await expect(
      uploadDestinationMediaDirect({ destinationId: destId, file }),
    ).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(DestinationMediaUploadError);
      const typed = err as DestinationMediaUploadError;
      expect(typed.stage).toBe('cloudinary');
      expect(typed.statusCode).toBe(400);
      expect(typed.message).toContain('Unsupported image format');
      expect(typed.message).not.toContain('should-never-appear');
      return true;
    });

    // Only sign-upload was called; finalize was never invoked
    expect(adminApiClient.post).toHaveBeenCalledTimes(1);
  });

  it('rejects oversized files locally before calling backend and surfaces finalize failures safely', async () => {
    const oversizedImg = new File(['x'], 'too-big.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversizedImg, 'size', { value: DESTINATION_MEDIA_MAX_IMAGE_BYTES + 1 });

    await expect(
      uploadDestinationMediaDirect({ destinationId: destId, file: oversizedImg }),
    ).rejects.toMatchObject({
      stage: 'validate',
      code: 'FILE_TOO_LARGE',
    });
    expect(adminApiClient.post).not.toHaveBeenCalled();

    // Finalize failure error propagation
    vi.mocked(adminApiClient.post).mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { message: 'This media asset has already been finalized' } },
      },
    });
    await expect(
      finalizeDestinationMedia(destId, {
        url: `https://res.cloudinary.com/aurevia-cloud/image/upload/v1/aurevia/destinations/${destId}/direct-1.jpg`,
        providerId: `image:aurevia/destinations/${destId}/direct-1`,
        type: 'image',
        alt: '',
        isPrimary: false,
      }),
    ).rejects.toMatchObject({
      stage: 'finalize',
      statusCode: 409,
      message: 'This media asset has already been finalized',
    });
  });
});
