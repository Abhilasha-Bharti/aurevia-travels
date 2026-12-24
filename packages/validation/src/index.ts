export {
  authPortalValues,
  passwordPolicySchema,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from './auth.schema.js';
export type {
  AuthPortal,
  RegisterInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  ChangePasswordInput,
} from './auth.schema.js';

export {
  slugSchema,
  regionTypeValues,
  createCountrySchema,
  createRegionSchema,
  createDestinationSchema,
  updateDestinationSchema,
  destinationQuerySchema,
} from './destination.schema.js';
export type {
  CreateCountryInput,
  CreateRegionInput,
  CreateDestinationInput,
  UpdateDestinationInput,
  DestinationQueryInput,
} from './destination.schema.js';

export { tripPlanningRequestSchema } from './trip-planning.schema.js';
export type { TripPlanningRequestInput } from './trip-planning.schema.js';

export {
  BYTES_PER_MIB,
  DESTINATION_MEDIA_MAX_IMAGE_SIZE_MIB,
  DESTINATION_MEDIA_MAX_VIDEO_SIZE_MIB,
  DESTINATION_MEDIA_MAX_BATCH_FILES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_SIZE_MIB,
  DESTINATION_MEDIA_MAX_IMAGE_BYTES,
  DESTINATION_MEDIA_MAX_VIDEO_BYTES,
  DESTINATION_MEDIA_MAX_AGGREGATE_BATCH_BYTES,
  DESTINATION_MEDIA_MAX_ALT_LENGTH,
  DESTINATION_MEDIA_MAX_FILENAME_LENGTH,
  DESTINATION_MEDIA_IMAGE_MIME_TYPES,
  DESTINATION_MEDIA_VIDEO_MIME_TYPES,
  DESTINATION_MEDIA_ALLOWED_MIME_TYPES,
  DESTINATION_MEDIA_IMAGE_EXTENSIONS,
  DESTINATION_MEDIA_VIDEO_EXTENSIONS,
  DESTINATION_MEDIA_ALLOWED_EXTENSIONS,
  DESTINATION_MEDIA_IMAGE_FORMATS,
  DESTINATION_MEDIA_VIDEO_FORMATS,
  DESTINATION_MEDIA_ALLOWED_FORMATS,
  DESTINATION_MEDIA_MIME_TO_EXTENSIONS,
  DESTINATION_MEDIA_ACCEPT_ATTRIBUTE,
  DESTINATION_MEDIA_LIMITS,
  getDestinationMediaExtension,
  isAllowedDestinationMediaMimeType,
  isAllowedDestinationMediaExtension,
  resolveDestinationMediaType,
  validateDestinationMediaFile,
  validateDestinationMediaBatch,
} from './media.constants.js';

export type {
  DestinationMediaImageMimeType,
  DestinationMediaVideoMimeType,
  DestinationMediaMimeType,
  DestinationMediaImageExtension,
  DestinationMediaVideoExtension,
  DestinationMediaExtension,
  DestinationMediaFormat,
  DestinationMediaResourceType,
  DestinationMediaFileDescriptor,
  DestinationMediaFileValidationResult,
  DestinationMediaBatchValidationResult,
} from './media.constants.js';

export {
  mediaTypeValues,
  mediaResourceTypeSchema,
  addDestinationMediaSchema,
  signDestinationMediaUploadSchema,
  destinationMediaFileMetadataSchema,
  finalizeDestinationMediaSchema,
  signedDestinationMediaUploadResponseSchema,
  updateDestinationMediaSchema,
  reorderDestinationMediaSchema,
} from './media.schema.js';

export type {
  AddDestinationMediaInput,
  SignDestinationMediaUploadInput,
  DestinationMediaFileMetadataInput,
  FinalizeDestinationMediaInput,
  SignedDestinationMediaUploadResponse,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from './media.schema.js';

export * from './place.schema.js';
export * from './hotel.schema.js';
export * from './room.schema.js';
export * from './employee.schema.js';
export * from './inquiry.schema.js';

