export interface UploadMediaInput {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  folder: string; // Logical grouping (e.g. aurevia/destinations/123)
  resourceType?: 'image' | 'video';
}

export interface UploadedMedia {
  url: string;
  providerId: string; // Identifier used for deletion (e.g., public_id in Cloudinary or local path)
  type: 'image' | 'video';
  thumbnailUrl?: string; // Video poster or optimized thumbnail
  bytes?: number;
  format?: string;
}

export interface SignedUploadParams {
  provider: 'cloudinary';
  cloudName: string;
  uploadUrl: string;
  signature: string;
  timestamp: number;
  apiKey: string;
  folder: string;
  publicId: string;
  resourceType: 'image' | 'video';
  allowedFormats?: string;
  maxBytes?: number;
}

export interface VerifiedCloudAsset {
  publicId: string;
  resourceType: 'image' | 'video';
  format: string;
  bytes: number;
  secureUrl: string;
  thumbnailUrl?: string;
}

export interface MediaStorageProvider {
  readonly name: string;
  /**
   * Check if the provider has all required credentials and is ready for uploads.
   */
  isConfigured(): boolean;

  /**
   * Upload a file buffer to the storage provider.
   */
  upload(input: UploadMediaInput): Promise<UploadedMedia>;

  /**
   * Delete an asset from the storage provider using its provider ID.
   */
  delete(providerId: string): Promise<void>;

  /**
   * Generate short-lived, signed authorization parameters for direct-to-cloud upload.
   */
  signUpload?(destinationId: string, resourceType?: 'image' | 'video'): Promise<SignedUploadParams>;

  /**
   * Verify an uploaded cloud asset's authoritative metadata directly against provider APIs.
   */
  verifyUploadedAsset?(
    publicId: string,
    resourceType: 'image' | 'video',
  ): Promise<VerifiedCloudAsset>;
}
