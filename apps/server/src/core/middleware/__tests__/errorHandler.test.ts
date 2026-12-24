import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { errorHandler } from '../errorHandler.js';
import { NotFoundError } from '../../errors/index.js';

vi.mock('../../logger/index.js', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

function createMockRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe('errorHandler Middleware', () => {
  const next = vi.fn() as unknown as NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps Mongoose CastError to 400 VALIDATION_ERROR', () => {
    const req = { requestId: 'req-cast', path: '/api/v1/hotels/invalid-id' } as unknown as Request;
    const res = createMockRes();
    const castErr = Object.assign(new Error('Cast to ObjectId failed'), {
      name: 'CastError',
      path: '_id',
    });

    errorHandler(castErr, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid _id format',
        requestId: 'req-cast',
      },
    });
  });

  it('maps MongoDB duplicate key error (11000) to 409 CONFLICT', () => {
    const req = { requestId: 'req-dup', path: '/api/v1/hotels' } as unknown as Request;
    const res = createMockRes();
    const dupErr = Object.assign(new Error('E11000 duplicate key'), {
      code: 11000,
      keyPattern: { slug: 1 },
    });

    errorHandler(dupErr, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A record with this slug already exists',
        requestId: 'req-dup',
      },
    });
  });

  it('maps AppError to its operational status and code', () => {
    const req = { requestId: 'req-app', path: '/api/v1/rooms/123' } as unknown as Request;
    const res = createMockRes();

    errorHandler(new NotFoundError('Room'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Room not found',
        requestId: 'req-app',
      },
    });
  });

  it('maps unknown errors to 500 INTERNAL_ERROR without leaking details', () => {
    const req = { requestId: 'req-unk', path: '/api/v1/fail' } as unknown as Request;
    const res = createMockRes();

    errorHandler(new Error('Sensitive internal failure'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          requestId: 'req-unk',
        }),
      }),
    );
  });

  it('maps MulterError LIMIT_FILE_SIZE to 413 PAYLOAD_TOO_LARGE', () => {
    const req = { requestId: 'req-multer-size', path: '/api/v1/destinations/1/media/upload' } as unknown as Request;
    const res = createMockRes();
    const err = new multer.MulterError('LIMIT_FILE_SIZE', 'file');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Uploaded file exceeds the maximum allowed size limit',
        requestId: 'req-multer-size',
      },
    });
  });

  it('maps MulterError LIMIT_FILE_COUNT and LIMIT_UNEXPECTED_FILE to 400 VALIDATION_ERROR', () => {
    const req = { requestId: 'req-multer-count', path: '/api/v1/destinations/1/media/upload-multiple' } as unknown as Request;
    const resCount = createMockRes();
    errorHandler(new multer.MulterError('LIMIT_FILE_COUNT', 'files'), req, resCount, next);

    expect(resCount.status).toHaveBeenCalledWith(400);
    expect(resCount.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Too many files in upload batch',
        requestId: 'req-multer-count',
      },
    });

    const resField = createMockRes();
    errorHandler(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'wrongField'), req, resField, next);

    expect(resField.status).toHaveBeenCalledWith(400);
    expect(resField.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Unexpected file upload field name',
        requestId: 'req-multer-count',
      },
    });
  });
});
