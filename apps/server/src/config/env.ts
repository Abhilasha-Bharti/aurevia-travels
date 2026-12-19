import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseMongoUri } from './mongoUri.js';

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
  mongodbDbName: process.env.MONGODB_DB_NAME?.trim() || undefined,

  // JWT (durations in seconds)
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: parseInt(process.env.JWT_ACCESS_EXPIRES_SECONDS || '900', 10),    // 15 minutes
  jwtRefreshExpiresIn: parseInt(process.env.JWT_REFRESH_EXPIRES_SECONDS || '604800', 10), // 7 days

  // CORS
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  // Rate Limiting
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '900000'),
  authRateLimitMaxRequests: Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS || '20'),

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

export interface EnvValidationInput {
  nodeEnv: string;
  isProduction: boolean;
  isTest: boolean;
  mongodbUri: string;
  mongodbUriRaw?: string;
  mongodbDbName?: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  corsOrigins: string[];
  corsOriginsRaw?: string;
  mediaStorageProvider?: string;
  cloudinary: {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
  };
  refreshCookieSameSite: string;
  refreshCookieSecure: boolean;
  refreshCookieDomain?: string;
  refreshGracePeriodMs: number;
  trustProxy: number;
  rateLimitWindowMs?: number;
  rateLimitMaxRequests?: number;
  authRateLimitWindowMs?: number;
  authRateLimitMaxRequests?: number;
}

const MIN_PRODUCTION_SECRET_LENGTH = 32;
const DISALLOWED_PLACEHOLDER_PATTERNS = [
  /^change_?me/i,
  /^placeholder/i,
  /^your[-_]/i,
  /^example/i,
  /^(secret|default|dev[-_]?secret|test[-_]?secret)$/i,
];

function isPlaceholderSecret(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return DISALLOWED_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '0.0.0.0'
  );
}

function validatePositiveRateLimitInt(name: string, value: number | undefined): void {
  if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
    throw new Error(`Invalid ${name}: must be a positive integer.`);
  }
}

/**
 * Pure, testable environment configuration validator.
 * Never logs or includes secret values in thrown error messages.
 */
export function validateEnvConfig(config: EnvValidationInput): void {
  // Validate cookie, CSRF, rate-limit, and reverse-proxy configuration in all environments
  validateCookieConfig({
    sameSite: config.refreshCookieSameSite,
    secure: config.refreshCookieSecure,
    domain: config.refreshCookieDomain,
    gracePeriodMs: config.refreshGracePeriodMs,
  });

  if (!Number.isInteger(config.trustProxy) || config.trustProxy < 0) {
    throw new Error('Invalid TRUST_PROXY: must be a non-negative integer hop count.');
  }

  validatePositiveRateLimitInt('RATE_LIMIT_WINDOW_MS', config.rateLimitWindowMs);
  validatePositiveRateLimitInt('RATE_LIMIT_MAX_REQUESTS', config.rateLimitMaxRequests);
  validatePositiveRateLimitInt('AUTH_RATE_LIMIT_WINDOW_MS', config.authRateLimitWindowMs);
  validatePositiveRateLimitInt('AUTH_RATE_LIMIT_MAX_REQUESTS', config.authRateLimitMaxRequests);

  // Only enforce secret/database/origin checks outside test mode
  if (config.isTest) {
    return;
  }

  const required: Array<{ key: string; value: string }> = [
    { key: 'JWT_ACCESS_SECRET', value: config.jwtAccessSecret },
    { key: 'JWT_REFRESH_SECRET', value: config.jwtRefreshSecret },
  ];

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

  if (!config.isProduction) {
    return;
  }

  // Production-only strict validation (applies to staging and commercial production)
  if (!config.mongodbUriRaw || !config.mongodbUriRaw.trim()) {
    throw new Error('Missing required MONGODB_URI in production environment.');
  }

  const mongoParts = parseMongoUri(config.mongodbUri);
  if (mongoParts.hosts.length === 0 || mongoParts.hosts.some(isLocalHostname)) {
    throw new Error(
      'Invalid production MONGODB_URI: localhost or loopback database hosts are not allowed in production.',
    );
  }
  if (!mongoParts.dbName || mongoParts.dbName.toLowerCase() === 'test') {
    throw new Error(
      'Invalid production MONGODB_URI: an explicit non-test database name (e.g. "/aurevia_staging") is required.',
    );
  }
  if (mongoParts.dbName === 'aurevia_dev') {
    throw new Error(
      'Invalid production MONGODB_URI: production/staging cannot target the local development database "aurevia_dev".',
    );
  }
  if (config.mongodbDbName && mongoParts.dbName !== config.mongodbDbName) {
    throw new Error(
      `Invalid production MONGODB_URI: database path "${mongoParts.dbName}" does not match MONGODB_DB_NAME "${config.mongodbDbName}".`,
    );
  }

  if (!config.corsOriginsRaw || !config.corsOriginsRaw.trim() || config.corsOrigins.length === 0) {
    throw new Error('Missing required CORS_ORIGINS in production environment.');
  }

  for (const origin of config.corsOrigins) {
    if (origin === '*') {
      throw new Error('Invalid production CORS_ORIGINS: wildcard "*" is not allowed.');
    }
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error(`Invalid production CORS_ORIGINS entry "${origin}": must be a valid HTTPS origin URL.`);
    }
    if (isLocalHostname(parsedOrigin.hostname)) {
      throw new Error(
        `Invalid production CORS_ORIGINS entry "${origin}": localhost/loopback origins are not allowed in production.`,
      );
    }
    if (parsedOrigin.protocol !== 'https:') {
      throw new Error(
        `Invalid production CORS_ORIGINS entry "${origin}": HTTPS is required in production.`,
      );
    }
  }

  if (
    isPlaceholderSecret(config.jwtAccessSecret) ||
    isPlaceholderSecret(config.jwtRefreshSecret)
  ) {
    throw new Error(
      'Invalid production JWT secrets: placeholder or default values are not allowed for JWT_ACCESS_SECRET or JWT_REFRESH_SECRET.',
    );
  }

  if (
    config.jwtAccessSecret.trim().length < MIN_PRODUCTION_SECRET_LENGTH ||
    config.jwtRefreshSecret.trim().length < MIN_PRODUCTION_SECRET_LENGTH
  ) {
    throw new Error(
      `Invalid production JWT secrets: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must each be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters.`,
    );
  }

  if (config.jwtAccessSecret === config.jwtRefreshSecret) {
    throw new Error(
      'Invalid production JWT secrets: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct values.',
    );
  }

  if (!config.refreshCookieSecure) {
    throw new Error(
      'Invalid production cookie configuration: REFRESH_COOKIE_SECURE must be true in production.',
    );
  }

  // In production, enforce that Cloudinary credentials are provided and non-placeholder unless explicitly overridden
  if (config.mediaStorageProvider !== 'local') {
    const cloudRequired = [
      { key: 'CLOUDINARY_CLOUD_NAME', value: config.cloudinary.cloudName },
      { key: 'CLOUDINARY_API_KEY', value: config.cloudinary.apiKey },
      { key: 'CLOUDINARY_API_SECRET', value: config.cloudinary.apiSecret },
    ];
    const missingCloud = cloudRequired.filter(
      (r) => !r.value || isPlaceholderSecret(r.value),
    );
    if (missingCloud.length > 0) {
      throw new Error(
        `Production cloud storage credentials missing or placeholder: ${missingCloud.map((r) => r.key).join(', ')}. ` +
          `Configure Cloudinary credentials in your production hosting environment.`,
      );
    }
  }
}

/**
 * Validate that required environment variables are set.
 * Call once at startup.
 */
export function validateEnv(): void {
  validateEnvConfig({
    nodeEnv: env.nodeEnv,
    isProduction: env.isProduction,
    isTest: env.isTest,
    mongodbUri: env.mongodbUri,
    mongodbUriRaw: process.env.MONGODB_URI,
    mongodbDbName: env.mongodbDbName,
    jwtAccessSecret: env.jwtAccessSecret,
    jwtRefreshSecret: env.jwtRefreshSecret,
    corsOrigins: env.corsOrigins,
    corsOriginsRaw: process.env.CORS_ORIGINS,
    mediaStorageProvider: process.env.MEDIA_STORAGE_PROVIDER,
    cloudinary: env.cloudinary,
    refreshCookieSameSite: env.refreshCookieSameSite,
    refreshCookieSecure: env.refreshCookieSecure,
    refreshCookieDomain: env.refreshCookieDomain,
    refreshGracePeriodMs: env.refreshGracePeriodMs,
    trustProxy: env.trustProxy,
    rateLimitWindowMs: env.rateLimitWindowMs,
    rateLimitMaxRequests: env.rateLimitMaxRequests,
    authRateLimitWindowMs: env.authRateLimitWindowMs,
    authRateLimitMaxRequests: env.authRateLimitMaxRequests,
  });
}
