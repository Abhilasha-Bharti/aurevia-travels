import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it, expect, afterEach } from 'vitest';
import { extractDatabaseName, validateDatabaseName } from '../database.js';
import {
  loadServerDotenv,
  resolveServerDotenvPath,
  validateEnvConfig,
  type EnvValidationInput,
} from '../env.js';

function validProdEnv(overrides: Partial<EnvValidationInput> = {}): EnvValidationInput {
  return {
    nodeEnv: 'production',
    isProduction: true,
    isTest: false,
    mongodbUri: 'mongodb+srv://aurevia_staging:secret@cluster0.example.mongodb.net/aurevia_staging?retryWrites=true',
    mongodbUriRaw: 'mongodb+srv://aurevia_staging:secret@cluster0.example.mongodb.net/aurevia_staging?retryWrites=true',
    mongodbDbName: undefined,
    jwtAccessSecret: 'a'.repeat(48),
    jwtRefreshSecret: 'b'.repeat(48),
    corsOrigins: ['https://aurevia-client-staging.onrender.com'],
    corsOriginsRaw: 'https://aurevia-client-staging.onrender.com',
    mediaStorageProvider: undefined,
    cloudinary: {
      cloudName: 'demo-cloud',
      apiKey: '1234567890',
      apiSecret: 'super-secret-cloudinary-key',
    },
    refreshCookieSameSite: 'none',
    refreshCookieSecure: true,
    refreshCookieDomain: undefined,
    refreshGracePeriodMs: 2000,
    trustProxy: 1,
    ...overrides,
  };
}

function validDevEnv(overrides: Partial<EnvValidationInput> = {}): EnvValidationInput {
  return {
    nodeEnv: 'development',
    isProduction: false,
    isTest: false,
    mongodbUri: 'mongodb://localhost:27017/aurevia_dev',
    mongodbUriRaw: 'mongodb://localhost:27017/aurevia_dev',
    mongodbDbName: undefined,
    jwtAccessSecret: 'local-dev-access-secret-at-least-32-chars',
    jwtRefreshSecret: 'local-dev-refresh-secret-at-least-32-chars',
    corsOrigins: ['http://localhost:5173', 'http://localhost:5174'],
    corsOriginsRaw: 'http://localhost:5173,http://localhost:5174',
    mediaStorageProvider: undefined,
    cloudinary: { cloudName: '', apiKey: '', apiSecret: '' },
    refreshCookieSameSite: 'lax',
    refreshCookieSecure: false,
    refreshCookieDomain: undefined,
    refreshGracePeriodMs: 2000,
    trustProxy: 0,
    ...overrides,
  };
}

describe('Database & Production Environment Validation', () => {
  describe('extractDatabaseName', () => {
    it('extracts database name from standard, SRV, and URL-encoded credential URIs', () => {
      expect(extractDatabaseName('mongodb://localhost:27017/aurevia_dev')).toBe('aurevia_dev');
      expect(
        extractDatabaseName('mongodb+srv://user:pass@cluster0.xyz.mongodb.net/aurevia_staging?retryWrites=true'),
      ).toBe('aurevia_staging');
      expect(
        extractDatabaseName(
          'mongodb+srv://user%40org:P%40ss%2Fw%3Frd%231@cluster0.xyz.mongodb.net/aurevia_staging?authSource=admin&retryWrites=true',
        ),
      ).toBe('aurevia_staging');
    });

    it('returns empty string when database path is missing or trailing slash only', () => {
      expect(extractDatabaseName('mongodb+srv://user:pass@cluster0.xyz.mongodb.net/')).toBe('');
      expect(extractDatabaseName('mongodb+srv://user:pass@cluster0.xyz.mongodb.net/?retryWrites=true')).toBe('');
      expect(extractDatabaseName('mongodb://127.0.0.1:27017')).toBe('');
    });

    it('rejects malformed URIs, unencoded delimiters, and ambiguous paths without leaking credentials', () => {
      const secretPass = 'S3cr3t@P/ss?Raw';
      const malformedUris = [
        `mongodb+srv://user:${secretPass}@cluster0.xyz.mongodb.net/aurevia_staging`,
        'mongodb://user:p@ss@localhost:27017/aurevia_dev',
        'mongodb://user:pa/ss@localhost:27017/aurevia_dev',
        'mongodb://user:p?ss@localhost:27017/aurevia_dev',
        'mongodb://user:bad%ZZpass@localhost:27017/aurevia_dev',
        'mongodb://localhost:27017/aurevia_staging/extra',
        'http://localhost:27017/aurevia_dev',
      ];

      for (const badUri of malformedUris) {
        expect(() => extractDatabaseName(badUri)).toThrow(/Invalid MONGODB_URI/);
        try {
          extractDatabaseName(badUri);
        } catch (err) {
          expect((err as Error).message).not.toContain('S3cr3t');
          expect((err as Error).message).not.toContain('bad%ZZpass');
        }
      }
    });
  });

  describe('validateDatabaseName', () => {
    it('allows test database only when nodeEnv is test', () => {
      expect(() => validateDatabaseName('test', 'test')).not.toThrow();
      expect(() => validateDatabaseName('', 'test')).not.toThrow();
    });

    it('rejects empty or "test" database in development and production', () => {
      expect(() => validateDatabaseName('', 'development')).toThrow(/implicit "test" database/);
      expect(() => validateDatabaseName('test', 'development')).toThrow(/implicit "test" database/);
      expect(() => validateDatabaseName('', 'production')).toThrow(/implicit "test" database/);
      expect(() => validateDatabaseName('test', 'production')).toThrow(/implicit "test" database/);
    });

    it('enforces aurevia_dev in development and rejects aurevia_dev in production', () => {
      expect(() => validateDatabaseName('aurevia_dev', 'development')).not.toThrow();
      expect(() => validateDatabaseName('aurevia_staging', 'development')).toThrow(/aurevia_dev/);
      expect(() => validateDatabaseName('aurevia_staging', 'production')).not.toThrow();
      expect(() => validateDatabaseName('aurevia_prod', 'production')).not.toThrow();
      expect(() => validateDatabaseName('aurevia_dev', 'production')).toThrow(/aurevia_dev/);
    });

    it('validates against explicit expectedDbName when provided', () => {
      expect(() => validateDatabaseName('aurevia_staging', 'production', 'aurevia_staging')).not.toThrow();
      expect(() => validateDatabaseName('other_db', 'production', 'aurevia_staging')).toThrow(/MONGODB_DB_NAME/);
    });
  });

  describe('validateEnvConfig', () => {
    it('accepts valid local development configuration without Cloudinary credentials', () => {
      expect(() => validateEnvConfig(validDevEnv())).not.toThrow();
    });

    it('accepts valid staging/production configuration', () => {
      expect(() => validateEnvConfig(validProdEnv())).not.toThrow();
    });

    it('rejects missing or localhost MONGODB_URI in production', () => {
      expect(() => validateEnvConfig(validProdEnv({ mongodbUriRaw: undefined }))).toThrow(/Missing required MONGODB_URI/);
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            mongodbUri: 'mongodb://localhost:27017/aurevia_staging',
            mongodbUriRaw: 'mongodb://localhost:27017/aurevia_staging',
          }),
        ),
      ).toThrow(/localhost or loopback/);
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            mongodbUri: 'mongodb://127.0.0.1:27017/aurevia_staging',
            mongodbUriRaw: 'mongodb://127.0.0.1:27017/aurevia_staging',
          }),
        ),
      ).toThrow(/localhost or loopback/);
    });

    it('rejects empty/test/aurevia_dev database path in production MONGODB_URI', () => {
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            mongodbUri: 'mongodb+srv://u:p@cluster0.xyz.mongodb.net/',
            mongodbUriRaw: 'mongodb+srv://u:p@cluster0.xyz.mongodb.net/',
          }),
        ),
      ).toThrow(/non-test database name/);
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            mongodbUri: 'mongodb+srv://u:p@cluster0.xyz.mongodb.net/aurevia_dev',
            mongodbUriRaw: 'mongodb+srv://u:p@cluster0.xyz.mongodb.net/aurevia_dev',
          }),
        ),
      ).toThrow(/aurevia_dev/);
    });

    it('rejects missing, wildcard, or localhost CORS_ORIGINS in production', () => {
      expect(() => validateEnvConfig(validProdEnv({ corsOriginsRaw: '' }))).toThrow(/Missing required CORS_ORIGINS/);
      expect(() =>
        validateEnvConfig(validProdEnv({ corsOrigins: ['*'], corsOriginsRaw: '*' })),
      ).toThrow(/wildcard/);
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            corsOrigins: ['http://localhost:5173'],
            corsOriginsRaw: 'http://localhost:5173',
          }),
        ),
      ).toThrow(/localhost\/loopback/);
    });

    it('validates JWT secrets in production without leaking secret values in error messages', () => {
      const secretA = 'super-sensitive-secret-value-not-to-leak';
      expect(() =>
        validateEnvConfig(validProdEnv({ jwtAccessSecret: secretA, jwtRefreshSecret: secretA })),
      ).toThrow(/must be distinct/);

      try {
        validateEnvConfig(validProdEnv({ jwtAccessSecret: secretA, jwtRefreshSecret: secretA }));
      } catch (err) {
        expect((err as Error).message).not.toContain(secretA);
      }

      const shortSecret = 'too-short-secret';
      expect(() =>
        validateEnvConfig(validProdEnv({ jwtAccessSecret: shortSecret })),
      ).toThrow(/at least 32 characters/);

      expect(() =>
        validateEnvConfig(validProdEnv({ jwtAccessSecret: 'placeholder-' + 'x'.repeat(30) })),
      ).toThrow(/placeholder or default/);
    });

    it('requires REFRESH_COOKIE_SECURE=true, HTTPS CORS origins, valid rate limits, and non-placeholder Cloudinary creds in production', () => {
      expect(() =>
        validateEnvConfig(validProdEnv({ refreshCookieSameSite: 'lax', refreshCookieSecure: false })),
      ).toThrow(/REFRESH_COOKIE_SECURE must be true/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            corsOrigins: ['http://staging.aurevia.com'],
            corsOriginsRaw: 'http://staging.aurevia.com',
          }),
        ),
      ).toThrow(/HTTPS is required/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({ cloudinary: { cloudName: '', apiKey: '', apiSecret: '' } }),
        ),
      ).toThrow(/Production cloud storage credentials/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({ cloudinary: { cloudName: 'placeholder', apiKey: '12345', apiSecret: 'secret' } }),
        ),
      ).toThrow(/Production cloud storage credentials/);

      expect(() =>
        validateEnvConfig(validProdEnv({ authRateLimitMaxRequests: NaN })),
      ).toThrow(/AUTH_RATE_LIMIT_MAX_REQUESTS/);

      expect(() =>
        validateEnvConfig(validProdEnv({ rateLimitWindowMs: 0 })),
      ).toThrow(/RATE_LIMIT_WINDOW_MS/);
    });
  });

  describe('resolveServerDotenvPath & loadServerDotenv (Source vs Compiled Layout)', () => {
    const tempDirs: string[] = [];

    afterEach(() => {
      for (const dir of tempDirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      delete process.env.AUREVIA_DOTENV_TEST_ONLY;
      delete process.env.AUREVIA_DOTENV_OVERRIDE_TEST;
    });

    it('resolves ../../.env first under source layout (src/config)', () => {
      const serverRoot = path.resolve('/tmp/fake-aurevia/apps/server');
      const srcConfigDir = path.join(serverRoot, 'src', 'config');
      const expectedEnv = path.join(serverRoot, '.env');

      const resolved = resolveServerDotenvPath(srcConfigDir, (p) => p === expectedEnv);
      expect(resolved).toBe(expectedEnv);
    });

    it('falls back deterministically to ../../../.env under compiled layout (dist/src/config)', () => {
      const serverRoot = path.resolve('/tmp/fake-aurevia/apps/server');
      const distConfigDir = path.join(serverRoot, 'dist', 'src', 'config');
      const expectedEnv = path.join(serverRoot, '.env');

      const resolved = resolveServerDotenvPath(distConfigDir, (p) => p === expectedEnv);
      expect(resolved).toBe(expectedEnv);
    });

    it('returns undefined when neither candidate exists and never searches unrelated parent directories', () => {
      const repoRoot = path.resolve('/tmp/fake-aurevia');
      const serverRoot = path.join(repoRoot, 'apps', 'server');
      const distConfigDir = path.join(serverRoot, 'dist', 'src', 'config');
      const unrelatedRootEnv = path.join(repoRoot, '.env');

      const resolved = resolveServerDotenvPath(distConfigDir, (p) => p === unrelatedRootEnv);
      expect(resolved).toBeUndefined();
    });

    it('accepts valid email provider and HTTPS ADMIN_APP_URL in production', () => {
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            adminAppUrl: 'https://aurevia-admin-staging.onrender.com',
            adminAppUrlRaw: 'https://aurevia-admin-staging.onrender.com',
            passwordResetExpiresMinutes: 60,
            email: {
              provider: 'resend',
              apiKey: 're_real_key_value_not_placeholder',
              fromAddress: 'no-reply@aureviatravels.com',
              fromName: 'Aurevia Travels',
              requestTimeoutMs: 10000,
            },
          }),
        ),
      ).not.toThrow();
    });

    it('rejects unsupported EMAIL_PROVIDER, invalid ADMIN_APP_URL, and out-of-range reset expiry', () => {
      expect(() =>
        validateEnvConfig(
          validProdEnv({
            email: {
              provider: 'unknown',
              apiKey: 'key',
              fromAddress: 'a@b.com',
              fromName: 'Aurevia',
            },
          }),
        ),
      ).toThrow(/EMAIL_PROVIDER/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            passwordResetExpiresMinutes: 2,
          }),
        ),
      ).toThrow(/PASSWORD_RESET_EXPIRES_MINUTES/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            adminAppUrl: 'http://aurevia-admin-staging.onrender.com',
            adminAppUrlRaw: 'http://aurevia-admin-staging.onrender.com',
          }),
        ),
      ).toThrow(/ADMIN_APP_URL.*HTTPS/i);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            adminAppUrl: 'https://localhost:5174',
            adminAppUrlRaw: 'https://localhost:5174',
          }),
        ),
      ).toThrow(/ADMIN_APP_URL.*localhost/i);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            clientAppUrl: 'not-a-valid-url',
            clientAppUrlRaw: 'not-a-valid-url',
          }),
        ),
      ).toThrow(/CLIENT_APP_URL/);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            clientAppUrl: 'http://aureviatravels.onrender.com',
            clientAppUrlRaw: 'http://aureviatravels.onrender.com',
          }),
        ),
      ).toThrow(/CLIENT_APP_URL.*HTTPS/i);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            clientAppUrl: 'https://localhost:5173',
            clientAppUrlRaw: 'https://localhost:5173',
          }),
        ),
      ).toThrow(/CLIENT_APP_URL.*localhost/i);

      expect(() =>
        validateEnvConfig(
          validProdEnv({
            clientAppUrl: 'https://aureviatravels.onrender.com',
            clientAppUrlRaw: 'https://aureviatravels.onrender.com',
          }),
        ),
      ).not.toThrow();
    });

    it('requires non-placeholder EMAIL_API_KEY and valid EMAIL_FROM_ADDRESS when email provider is enabled outside tests', () => {
      expect(() =>
        validateEnvConfig(
          validDevEnv({
            email: {
              provider: 'resend',
              apiKey: 'placeholder-key',
              fromAddress: 'no-reply@aureviatravels.com',
              fromName: 'Aurevia',
            },
          }),
        ),
      ).toThrow(/EMAIL_API_KEY/);

      expect(() =>
        validateEnvConfig(
          validDevEnv({
            email: {
              provider: 'resend',
              apiKey: 're_valid_api_key_value',
              fromAddress: 'not-an-email',
              fromName: 'Aurevia',
            },
          }),
        ),
      ).toThrow(/EMAIL_FROM_ADDRESS/);
    });

    it('loads .env from compiled dist/src/config fallback while preserving explicit process.env precedence', () => {
      const tempServerRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aurevia-dotenv-'));
      tempDirs.push(tempServerRoot);

      const distConfigDir = path.join(tempServerRoot, 'dist', 'src', 'config');
      fs.mkdirSync(distConfigDir, { recursive: true });
      const fixtureEnvPath = path.join(tempServerRoot, '.env');
      fs.writeFileSync(
        fixtureEnvPath,
        'AUREVIA_DOTENV_TEST_ONLY=loaded-from-fixture\nAUREVIA_DOTENV_OVERRIDE_TEST=from-file\n',
        'utf8',
      );

      process.env.AUREVIA_DOTENV_OVERRIDE_TEST = 'from-process-env';
      const loadedPath = loadServerDotenv(distConfigDir);

      expect(loadedPath).toBe(fixtureEnvPath);
      expect(process.env.AUREVIA_DOTENV_TEST_ONLY).toBe('loaded-from-fixture');
      expect(process.env.AUREVIA_DOTENV_OVERRIDE_TEST).toBe('from-process-env');
    });
  });
});
