import type { Request, Response, NextFunction } from 'express';
import { env } from '../../config/env.js';
import { ForbiddenError } from '../errors/index.js';

/**
 * Factory that creates an Origin and custom-header anti-CSRF validator middleware.
 *
 * Strict protection rules:
 * 1. Requires `X-Requested-With: XMLHttpRequest` (case-insensitive).
 * 2. Requires an `Origin` header (rejects missing, null, or malformed origins).
 * 3. Accepts only exact matches against the trusted CORS allowlist.
 * 4. Never falls back to Referer or permissive wildcards.
 * 5. Rejects any non-matching request with HTTP 403 Forbidden.
 */
export function createOriginValidator(allowedOrigins: string[] = env.corsOrigins) {
  return function validateOriginMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void {
    // 1. Validate X-Requested-With custom header
    const requestedWith = req.headers['x-requested-with'];
    if (!requestedWith || typeof requestedWith !== 'string') {
      return next(
        new ForbiddenError('Missing required X-Requested-With header'),
      );
    }

    if (requestedWith.toLowerCase() !== 'xmlhttprequest') {
      return next(
        new ForbiddenError(
          'Invalid X-Requested-With header: XMLHttpRequest is required',
        ),
      );
    }

    // 2. Validate Origin header
    const origin = req.headers['origin'];
    if (!origin || typeof origin !== 'string') {
      return next(new ForbiddenError('Missing required Origin header'));
    }

    const trimmedOrigin = origin.trim();
    if (!trimmedOrigin || trimmedOrigin.toLowerCase() === 'null') {
      return next(new ForbiddenError('Invalid Origin header: null or empty origin is rejected'));
    }

    // 3. Verify well-formed origin (must match serialized origin with no path or trailing slash)
    try {
      const url = new URL(trimmedOrigin);
      if (url.origin !== trimmedOrigin) {
        return next(new ForbiddenError('Malformed Origin header'));
      }
    } catch {
      return next(new ForbiddenError('Malformed Origin header'));
    }

    // 4. Exact match against trusted CORS allowlist
    const isAllowed = allowedOrigins.includes(trimmedOrigin);
    if (!isAllowed) {
      return next(new ForbiddenError('Untrusted Origin'));
    }

    next();
  };
}

/**
 * Anti-CSRF middleware using application CORS allowlist from env.
 */
export const validateOrigin = createOriginValidator();
