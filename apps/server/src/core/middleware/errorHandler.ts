import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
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

  // Handle Multer upload constraint errors cleanly (never fall through to 500)
  if (err instanceof multer.MulterError || err.name === 'MulterError') {
    const code = (err as { code?: string }).code;
    if (code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        success: false,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Uploaded file exceeds the maximum allowed size limit',
          requestId: req.requestId,
        },
      });
      return;
    }

    const messageByCode: Record<string, string> = {
      LIMIT_FILE_COUNT: 'Too many files in upload batch',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file upload field name',
      LIMIT_PART_COUNT: 'Too many multipart form parts in upload request',
      LIMIT_FIELD_KEY: 'Upload field name exceeds maximum length',
      LIMIT_FIELD_VALUE: 'Upload field value exceeds maximum length',
      LIMIT_FIELD_COUNT: 'Too many form fields in upload request',
    };

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: (code && messageByCode[code]) || 'Invalid file upload request',
        requestId: req.requestId,
      },
    });
    return;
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
