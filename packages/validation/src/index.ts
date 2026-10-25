export { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from './auth.schema.js';
export type { RegisterInput, LoginInput, ForgotPasswordInput, ResetPasswordInput } from './auth.schema.js';

export {
  slugSchema,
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
  addDestinationMediaSchema,
  updateDestinationMediaSchema,
  reorderDestinationMediaSchema,
} from './media.schema.js';

export type {
  AddDestinationMediaInput,
  UpdateDestinationMediaInput,
  ReorderDestinationMediaInput,
} from './media.schema.js';

export * from './place.schema.js';
export * from './hotel.schema.js';
export * from './room.schema.js';
export * from './employee.schema.js';
export * from './inquiry.schema.js';

