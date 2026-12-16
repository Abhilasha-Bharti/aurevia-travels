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

  // Handle Mongoose CastError (invalid ObjectId or cast target) as 400 Validation Error
  if (err.name === 'CastError') {
    const field = (err as { path?: string }).path || 'id';
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: `Invalid ${field} format`,
        requestId: req.requestId,
      },
    });
    return;
  }

  // Handle MongoDB duplicate key errors (code 11000) as 409 Conflict
  if ((err as { code?: number }).code === 11000) {
    const keyPattern = Object.keys((err as { keyPattern?: Record<string, number> }).keyPattern || {})[0] || 'field';
    res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: `A record with this ${keyPattern} already exists`,
        requestId: req.requestId,
      },
    });
    return;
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
