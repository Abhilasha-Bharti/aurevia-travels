import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/index.js';
import { logger } from '../logger/index.js';
import { env } from '../../config/env.js';

/**
 * Global error handler — must be registered LAST in the middleware chain.
 * Converts all errors into the standard API error response format.
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Log the error
  if (err instanceof AppError && err.isOperational) {
    logger.warn({ err, requestId: req.requestId, path: req.path }, err.message);
  } else {
    logger.error({ err, requestId: req.requestId, path: req.path }, 'Unhandled error');
  }

  // Determine response details
  const isOperational = err instanceof AppError;

  const statusCode = isOperational ? (err as AppError).statusCode : 500;
  const code = isOperational ? (err as AppError).code : 'INTERNAL_ERROR';
  const message = isOperational
    ? err.message
    : 'An unexpected error occurred';
  const details = isOperational ? (err as AppError).details : undefined;

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
      requestId: req.requestId,
      // Only include stack trace in development for non-operational errors
      ...(env.isDevelopment && !isOperational && { stack: err.stack }),
    },
  });
}
