import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

/**
 * Attach a unique request ID to every incoming request.
 * Used for logging, error tracking, and audit trail.
 */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers['x-request-id'] as string) || `req_${crypto.randomUUID()}`;
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
