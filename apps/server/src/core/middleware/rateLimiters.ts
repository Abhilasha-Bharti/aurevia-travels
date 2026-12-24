import { isIP } from 'node:net';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../../config/env.js';

export type RateLimitScope = 'client' | 'admin' | 'public' | 'health' | 'uploads';

/**
 * Standard /56 IPv6 prefix aggregates typical residential ISP /64-/56 assignments
 * into a single rate-limit identity while keeping distinct allocations separate.
 */
export const DEFAULT_IPV6_SUBNET_PREFIX = 56;
export const INVALID_IP_BUCKET_KEY = '__invalid_ip__';

export interface ScopedRateLimitOptions {
  apiPrefix?: string;
  windowMs?: number;
  clientMax?: number;
  adminMax?: number;
  publicMax?: number;
  uploadsMax?: number;
  ipv6Subnet?: number;
}

const READ_METHODS = new Set(['GET', 'HEAD']);
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const CATALOG_MEDIA_RESOURCES = new Set(['destinations', 'places', 'hotels']);

/**
 * Builds an IPv4/IPv6-safe Express rate-limit key generator backed by `express-rate-limit`
 * v8's official `ipKeyGenerator` helper and Node's `net.isIP`.
 *
 * Invalid or missing `req.ip` values collapse into a fixed conservative bucket rather than
 * allowing attacker-controlled malformed header values or `undefined` to bypass limits.
 */
export function createIpRateLimitKeyGenerator(
  ipv6Subnet: number = DEFAULT_IPV6_SUBNET_PREFIX,
): (req: Request) => string {
  if (!Number.isInteger(ipv6Subnet) || ipv6Subnet < 32 || ipv6Subnet > 64) {
    throw new Error(
      `Invalid ipv6Subnet value: ${ipv6Subnet}. Expected an integer between 32 and 64.`,
    );
  }

  return function ipSafeKeyGenerator(req: Request): string {
    const rawIp = req.ip;
    if (typeof rawIp !== 'string' || isIP(rawIp) === 0) {
      return INVALID_IP_BUCKET_KEY;
    }

    return ipKeyGenerator(rawIp, ipv6Subnet);
  };
}

function hasUnsafePathTraversal(rawUrl: string): boolean {
  const pathPart = rawUrl.split('?')[0] ?? '';
  let decoded = pathPart;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    // Malformed percent-encoding is treated conservatively as unsafe
    return true;
  }

  return /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(pathPart) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(decoded);
}

function normalizePathname(rawPath: string): string {
  const pathPart = rawPath.split('?')[0] || '/';
  const collapsed = pathPart.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return (collapsed || '/').toLowerCase();
}

function normalizePrefix(prefix: string): string {
  const trimmed = prefix.trim().replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  return (trimmed.startsWith('/') ? trimmed : `/${trimmed}`).toLowerCase();
}

function classifyAuthSubpath(method: string, segments: string[]): RateLimitScope {
  const second = segments[1];
  const third = segments[2];

  // Client portal auth endpoints (exact mounted structure)
  if (
    second === 'client' &&
    segments.length === 3 &&
    method === 'POST' &&
    (third === 'register' || third === 'login' || third === 'refresh' || third === 'logout')
  ) {
    return 'client';
  }
  if (
    segments.length === 2 &&
    ((method === 'POST' && (second === 'login' || second === 'register')) ||
      (READ_METHODS.has(method) && second === 'me'))
  ) {
    return 'client';
  }

  // Admin portal auth endpoints (exact mounted structure)
  if (second === 'admin' && segments.length === 3) {
    if (
      (method === 'POST' &&
        (third === 'login' ||
          third === 'refresh' ||
          third === 'logout' ||
          third === 'change-password')) ||
      (READ_METHODS.has(method) && third === 'me')
    ) {
      return 'admin';
    }
  }

  // Recovery (/auth/forgot-password, /auth/reset-password), legacy (/auth/refresh, /auth/logout),
  // and any unrecognized auth paths remain in conservative `public` quota
  return 'public';
}

function classifyCatalogSubpath(
  resource: string,
  method: string,
  segments: string[],
): RateLimitScope {
  // Public catalog GET/HEAD routes
  if (READ_METHODS.has(method)) {
    if (segments[1] === 'admin' || segments[2] === 'media') {
      return 'admin';
    }
    return 'public';
  }

  if (!MUTATION_METHODS.has(method)) {
    return 'public';
  }

  // Explicit Admin mutation routes mounted on destinations/places/hotels/rooms
  if (resource === 'rooms') {
    return segments.length === 2 && (method === 'PATCH' || method === 'DELETE')
      ? 'admin'
      : 'public';
  }

  // Destinations, Places, Hotels create/update/archive
  if (
    segments.length === 1 ||
    (segments.length === 2 && (method === 'PATCH' || method === 'DELETE'))
  ) {
    return 'admin';
  }
  if (resource === 'destinations' && segments.length === 2 && method === 'POST') {
    // POST /destinations/countries | /destinations/regions
    return segments[1] === 'countries' || segments[1] === 'regions' ? 'admin' : 'public';
  }
  if (resource === 'hotels' && segments.length === 3 && segments[2] === 'rooms' && method === 'POST') {
    return 'admin';
  }
  if (
    CATALOG_MEDIA_RESOURCES.has(resource) &&
    segments[2] === 'media' &&
    segments.length >= 3 &&
    segments.length <= 4
  ) {
    return 'admin';
  }

  return 'public';
}

/**
 * Classifies an incoming request into an isolated rate-limit quota bucket using ONLY
 * trusted server-side route structure and HTTP method (never headers, cookies, or body).
 *
 * Unknown, malformed, or unclassified routes fall back conservatively to `public`.
 */
export function classifyRateLimitScope(
  req: Pick<Request, 'method' | 'path' | 'originalUrl'>,
  apiPrefix = `/api/${env.apiVersion}`,
): RateLimitScope {
  const method = (req.method || 'GET').toUpperCase();
  const rawUrl = req.originalUrl || req.path || '/';
  const normalizedPrefix = normalizePrefix(apiPrefix);

  if (hasUnsafePathTraversal(rawUrl)) {
    return 'public';
  }

  const pathname = normalizePathname(req.path || rawUrl);

  // Exact GET/HEAD health probes do not consume Client/Admin/Public API quotas
  if (
    READ_METHODS.has(method) &&
    (pathname === '/health' || pathname === `${normalizedPrefix}/health`)
  ) {
    return 'health';
  }

  // Approved GET/HEAD static uploaded media delivery uses its own separate bucket
  if (
    READ_METHODS.has(method) &&
    (pathname === '/uploads' || pathname.startsWith('/uploads/'))
  ) {
    return 'uploads';
  }

  if (pathname !== normalizedPrefix && !pathname.startsWith(`${normalizedPrefix}/`)) {
    return 'public';
  }

  const subPath = pathname.slice(normalizedPrefix.length) || '/';
  const segments = subPath.slice(1).split('/').filter(Boolean);
  const resource = segments[0];

  if (!resource) {
    return 'public';
  }

  if (resource === 'auth') {
    return classifyAuthSubpath(method, segments);
  }

  if (resource === 'dashboard' || resource === 'users') {
    return 'admin';
  }

  if (resource === 'inquiries') {
    if (method === 'POST' && segments.length === 1) {
      return 'public';
    }
    if (
      (READ_METHODS.has(method) && segments.length <= 2) ||
      (method === 'PATCH' && segments.length === 3 && segments[2] === 'status')
    ) {
      return 'admin';
    }
    return 'public';
  }

  if (
    resource === 'destinations' ||
    resource === 'places' ||
    resource === 'hotels' ||
    resource === 'rooms'
  ) {
    return classifyCatalogSubpath(resource, method, segments);
  }

  return 'public';
}

function buildRateLimitMessage(message: string) {
  return (req: Request) => ({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message,
      ...(req.requestId && { requestId: req.requestId }),
    },
  });
}

function createScopeLimiter(
  windowMs: number,
  max: number,
  message: string,
  ipv6Subnet: number,
): RequestHandler {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: createIpRateLimitKeyGenerator(ipv6Subnet),
    message: buildRateLimitMessage(message),
  });
}

/**
 * Builds isolated MemoryStore-backed rate limiters per traffic scope and dispatches
 * requests deterministically using server-side route classification.
 */
export function createScopedGlobalRateLimitMiddleware(
  options?: ScopedRateLimitOptions,
): RequestHandler {
  const apiPrefix = options?.apiPrefix ?? `/api/${env.apiVersion}`;
  const windowMs = options?.windowMs ?? env.rateLimitWindowMs;
  const defaultMax = env.rateLimitMaxRequests;
  const ipv6Subnet = options?.ipv6Subnet ?? DEFAULT_IPV6_SUBNET_PREFIX;

  const clientLimiter = createScopeLimiter(
    windowMs,
    options?.clientMax ?? defaultMax,
    'Too many client requests, please try again later',
    ipv6Subnet,
  );
  const adminLimiter = createScopeLimiter(
    windowMs,
    options?.adminMax ?? defaultMax,
    'Too many admin requests, please try again later',
    ipv6Subnet,
  );
  const publicLimiter = createScopeLimiter(
    windowMs,
    options?.publicMax ?? defaultMax,
    'Too many requests, please try again later',
    ipv6Subnet,
  );
  const uploadsLimiter = createScopeLimiter(
    windowMs,
    options?.uploadsMax ?? defaultMax * 5,
    'Too many media requests, please try again later',
    ipv6Subnet,
  );

  return function scopedGlobalRateLimiter(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const scope = classifyRateLimitScope(req, apiPrefix);

    switch (scope) {
      case 'health':
        next();
        return;
      case 'client':
        clientLimiter(req, res, next);
        return;
      case 'admin':
        adminLimiter(req, res, next);
        return;
      case 'uploads':
        uploadsLimiter(req, res, next);
        return;
      case 'public':
      default:
        publicLimiter(req, res, next);
    }
  };
}
