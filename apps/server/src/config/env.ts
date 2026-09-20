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
 * Validate that required environment variables are set.
 * Call once at startup.
 */
export function validateEnv(): void {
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
  }
}
