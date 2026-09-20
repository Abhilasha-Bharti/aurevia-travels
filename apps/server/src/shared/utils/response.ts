import type { Response } from 'express';
import type { PaginationMeta } from '@aurevia/shared-types';

/**
 * Send a successful single-resource response.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  requestId?: string,
): void {
  res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Send a successful paginated response.
 */
export function sendPaginated<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  requestId?: string,
): void {
  res.status(200).json({
    success: true,
    data,
    pagination,
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Send a no-content response (e.g., after deletion).
 */
export function sendNoContent(res: Response): void {
  res.status(204).send();
}
