import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from apps/server/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Centralized environment configuration.
 * All env vars accessed through this module — never process.env directly.
 */
export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  apiVersion: process.env.API_VERSION || 'v1',

  // Database
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/aurevia_dev',

  // JWT (durations in seconds)
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: parseInt(process.env.JWT_ACCESS_EXPIRES_SECONDS || '900', 10),    // 15 minutes
  jwtRefreshExpiresIn: parseInt(process.env.JWT_REFRESH_EXPIRES_SECONDS || '604800', 10), // 7 days

  // CORS
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((o) => o.trim()),

  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),

  // Logging
  logLevel: process.env.LOG_LEVEL || 'debug',

  // Cloudinary
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },

  // Refresh Cookie & Concurrency Configuration
  refreshCookieSameSite: (
    (process.env.REFRESH_COOKIE_SAMESITE || process.env.REFRESH_COOKIE_SAME_SITE || 'lax').toLowerCase()
  ) as 'strict' | 'lax' | 'none',
  refreshCookieSecure:
    process.env.REFRESH_COOKIE_SECURE !== undefined
      ? process.env.REFRESH_COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production',
  refreshCookieDomain: process.env.REFRESH_COOKIE_DOMAIN?.trim() || undefined,
  refreshGracePeriodMs: parseInt(process.env.REFRESH_GRACE_PERIOD_MS || '2000', 10),

  // Reverse proxy hop trust (exact hop count in production, never boolean true)
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, process.env.NODE_ENV),

  // Computed
  get isDevelopment() {
    return this.nodeEnv === 'development';
  },
  get isProduction() {
    return this.nodeEnv === 'production';
  },
  get isTest() {
    return this.nodeEnv === 'test';
  },
};

/**
 * Parses TRUST_PROXY safely as an explicit non-negative proxy hop integer.
 * Rejects permissive boolean `true` or malformed values to prevent X-Forwarded-For spoofing.
 */
export function parseTrustProxy(raw?: string, nodeEnv = 'development'): number {
  if (raw === undefined || raw.trim() === '') {
    return nodeEnv === 'production' ? 1 : 0;
  }

  const normalized = raw.trim().toLowerCase();
  if (normalized === 'false') {
    return 0;
  }
  if (normalized === 'true') {
    throw new Error(
      'Invalid TRUST_PROXY: "true" blindly trusts arbitrary proxies. Set an explicit hop count (e.g. "1" or "0").',
    );
  }

  const hops = Number(normalized);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error(`Invalid TRUST_PROXY: "${raw}". Must be a non-negative integer hop count.`);
  }
  return hops;
}

/**
 * Known public suffixes and hosting platform domains where shared cookies are prohibited
 * to prevent cross-tenant cookie leakage or browser rejection under Public Suffix List rules.
 */
export const DISALLOWED_PUBLIC_SUFFIXES = new Set([
  'onrender.com',
  'render.com',
  'vercel.app',
  'netlify.app',
  'github.io',
  'herokuapp.com',
  'pages.dev',
  'azurewebsites.net',
  'cloudfront.net',
  'elasticbeanstalk.com',
  'workers.dev',
  'glitch.me',
  'fly.dev',
  // Generic and common top-level domains
  'com',
  'net',
  'org',
  'io',
  'co',
  'app',
  'dev',
]);

/**
 * Validates whether a cookie domain is disallowed or invalid.
 * Uses exact suffix and normalization checks rather than simplistic substring matching.
 */
export function isDisallowedCookieDomain(domain: string): boolean {
  if (!domain || typeof domain !== 'string') return true;
  const normalized = domain.trim().toLowerCase().replace(/^\./, '');
  if (!normalized) return true;

  // Reject domains containing scheme, path, port, or whitespace
  if (
    normalized.includes('/') ||
    normalized.includes(':') ||
    normalized.includes(' ') ||
    normalized.includes('\t')
  ) {
    return true;
  }

  // Must contain at least one dot (reject single-label hosts like localhost or com)
  const parts = normalized.split('.');
  if (parts.length < 2 || parts.some((p) => p.length === 0)) {
    return true;
  }

  // Reject if the normalized domain matches a known public suffix or eTLD exactly
  if (DISALLOWED_PUBLIC_SUFFIXES.has(normalized)) {
    return true;
  }

  return false;
}

/**
 * Validates cookie configuration parameters.
 * Rejects insecure combinations (e.g. SameSite=None without Secure=true)
 * or invalid cookie domains (e.g. public suffixes like onrender.com).
 */
export function validateCookieConfig(config: {
  sameSite: string;
  secure: boolean;
  domain?: string;
  gracePeriodMs: number;
}): void {
  const allowedSameSite = ['strict', 'lax', 'none'];
  if (!allowedSameSite.includes(config.sameSite)) {
    throw new Error(
      `Invalid REFRESH_COOKIE_SAMESITE: "${config.sameSite}". Must be one of: strict, lax, none.`,
    );
  }

  if (config.sameSite === 'none' && !config.secure) {
    throw new Error(
      'Invalid cookie configuration: SameSite=None requires Secure=true to prevent browser rejection.',
    );
  }

  if (config.domain !== undefined && config.domain !== '') {
    if (isDisallowedCookieDomain(config.domain)) {
      throw new Error(
        `Invalid REFRESH_COOKIE_DOMAIN: "${config.domain}". Public suffixes, unqualified domains, and malformed hosts are not allowed. Leave empty for host-only cookies.`,
      );
    }
  }

  if (isNaN(config.gracePeriodMs) || config.gracePeriodMs < 0) {
    throw new Error(
      `Invalid REFRESH_GRACE_PERIOD_MS: "${config.gracePeriodMs}". Must be a non-negative number.`,
    );
  }
}

/**
 * Validate that required environment variables are set.
 * Call once at startup.
 */
export function validateEnv(): void {
  // Validate cookie and CSRF configuration
  validateCookieConfig({
    sameSite: env.refreshCookieSameSite,
    secure: env.refreshCookieSecure,
    domain: env.refreshCookieDomain,
    gracePeriodMs: env.refreshGracePeriodMs,
  });

  const required: Array<{ key: string; value: string }> = [
    { key: 'JWT_ACCESS_SECRET', value: env.jwtAccessSecret },
    { key: 'JWT_REFRESH_SECRET', value: env.jwtRefreshSecret },
  ];

  // Only enforce in non-test environments
  if (!env.isTest) {
    const missing = required.filter(
      (r) => !r.value || r.value.startsWith('CHANGE_ME'),
    );

    if (missing.length > 0) {
      const keys = missing.map((r) => r.key).join(', ');
      throw new Error(
        `Missing or placeholder environment variables: ${keys}. ` +
          `Copy .env.example to apps/server/.env and set real values.`,
      );
    }

    // In production, enforce that Cloudinary credentials are provided
    if (env.isProduction && process.env.MEDIA_STORAGE_PROVIDER !== 'local') {
      const cloudRequired = [
        { key: 'CLOUDINARY_CLOUD_NAME', value: env.cloudinary.cloudName },
        { key: 'CLOUDINARY_API_KEY', value: env.cloudinary.apiKey },
        { key: 'CLOUDINARY_API_SECRET', value: env.cloudinary.apiSecret },
      ];
      const missingCloud = cloudRequired.filter(
        (r) => !r.value || r.value.startsWith('CHANGE_ME'),
      );
      if (missingCloud.length > 0) {
        throw new Error(
          `Production cloud storage credentials missing: ${missingCloud.map((r) => r.key).join(', ')}. ` +
            `Configure Cloudinary credentials in your production hosting environment.`,
        );
      }
    }
  }
}
