// ─── API Response Types ─────────────────────────────────────
// Consistent response format used by all API endpoints.
// ─────────────────────────────────────────────────────────────

/** Successful single-resource response */
export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta: ResponseMeta;
}

/** Successful paginated response */
export interface PaginatedResponse<T = unknown> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
  meta: ResponseMeta;
}

/** Error response */
export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
    requestId?: string;
  };
}

/** Response metadata */
export interface ResponseMeta {
  requestId?: string;
  timestamp: string;
}

/** Pagination metadata */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/** Validation error detail */
export interface ErrorDetail {
  field: string;
  message: string;
}

/** Auth token response */
export interface AuthTokenResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  };
  accessToken: string;
}
