import type { UserRoleType } from '@aurevia/shared-types';
import type { AuthPortal } from '@aurevia/validation';

/**
 * Extend Express Request with Aurevia-specific properties.
 */
declare global {
  namespace Express {
    interface Request {
      /** Unique identifier for this request (set by requestId middleware) */
      requestId?: string;

      /** Authenticated user payload (set by authenticate middleware) */
      user?: {
        id: string;
        email: string;
        role: UserRoleType;
        portal?: AuthPortal;
      };
    }
  }
}
