import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { UserRole, UserStatus, type UserRoleType, type UserStatusType } from '@aurevia/shared-types';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173,http://localhost:5174';

interface StoredUserRecord {
  _id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRoleType;
  status: UserStatusType;
  department?: string;
  designation?: string;
  lastLogin?: Date;
  tokenVersion: number;
  refreshToken?: string;
  refreshTokenHash?: string;
  previousRefreshTokenHash?: string;
  refreshTokenRotatedAt?: Date;
  refreshTokenRememberMe?: boolean;
  adminRefreshTokenHash?: string;
  adminPreviousRefreshTokenHash?: string;
  adminRefreshTokenRotatedAt?: Date;
  adminRefreshTokenRememberMe?: boolean;
  resetToken?: string;
  resetTokenExpiry?: Date;
}

const inMemoryUsers = new Map<string, StoredUserRecord>();

function attachMethods(doc: StoredUserRecord) {
  return Object.assign(doc, {
    _id: String(doc._id),
    comparePassword: (candidate: string) => bcrypt.compare(candidate, doc.password),
    toJSON() {
      return {
        id: String(doc._id),
        email: doc.email,
        firstName: doc.firstName,
        lastName: doc.lastName,
        role: doc.role,
        status: doc.status,
      };
    },
    save: async () => doc,
  });
}

function matchesCondition(doc: StoredUserRecord, cond: Record<string, unknown>): boolean {
  for (const [key, expected] of Object.entries(cond)) {
    if (key === '$and' && Array.isArray(expected)) {
      if (!expected.every((sub) => matchesCondition(doc, sub as Record<string, unknown>))) {
        return false;
      }
      continue;
    }
    if (key === '$or' && Array.isArray(expected)) {
      if (!expected.some((sub) => matchesCondition(doc, sub as Record<string, unknown>))) {
        return false;
      }
      continue;
    }

    const actual = key === '_id' ? String(doc._id) : (doc as unknown as Record<string, unknown>)[key];
    if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
      const ops = expected as Record<string, unknown>;
      if ('$exists' in ops) {
        const exists = actual !== undefined;
        if (Boolean(ops.$exists) !== exists) return false;
      }
      if ('$in' in ops && Array.isArray(ops.$in)) {
        if (!ops.$in.includes(actual)) return false;
      }
      if ('$gt' in ops) {
        if (!(actual instanceof Date) || actual.getTime() <= (ops.$gt as Date).getTime()) return false;
      }
    } else if (actual !== expected) {
      return false;
    }
  }
  return true;
}

function applyUpdate(doc: StoredUserRecord, update: Record<string, unknown>) {
  if (update.$set && typeof update.$set === 'object') {
    Object.assign(doc, update.$set);
  }
  if (update.$inc && typeof update.$inc === 'object') {
    for (const [k, v] of Object.entries(update.$inc as Record<string, number>)) {
      const cur = ((doc as unknown as Record<string, unknown>)[k] as number | undefined) ?? 0;
      (doc as unknown as Record<string, unknown>)[k] = cur + v;
    }
  }
  if (update.$unset && typeof update.$unset === 'object') {
    for (const k of Object.keys(update.$unset as Record<string, unknown>)) {
      delete (doc as unknown as Record<string, unknown>)[k];
    }
  }
}

function wrapQuery<T>(result: T) {
  return {
    select: () => wrapQuery(result),
    lean: () => Promise.resolve(result),
    then: (onFulfilled: (val: T) => unknown, onRejected?: (err: unknown) => unknown) =>
      Promise.resolve(result).then(onFulfilled, onRejected),
  };
}

vi.mock('../../../modules/users/user.model.js', () => ({
  User: {
    findOne: vi.fn((filter: Record<string, unknown>) => {
      for (const u of inMemoryUsers.values()) {
        if (matchesCondition(u, filter)) return wrapQuery(attachMethods(u));
      }
      return wrapQuery(null);
    }),
    findById: vi.fn((id: string) => {
      const u = inMemoryUsers.get(String(id));
      return wrapQuery(u ? attachMethods(u) : null);
    }),
    create: vi.fn(async (data: Partial<StoredUserRecord>) => {
      const id = `user-${inMemoryUsers.size + 1}`;
      const passwordHash = await bcrypt.hash(String(data.password), 4);
      const record: StoredUserRecord = {
        _id: id,
        email: String(data.email),
        password: passwordHash,
        firstName: String(data.firstName),
        lastName: String(data.lastName),
        role: (data.role as UserRoleType) ?? UserRole.CUSTOMER,
        status: (data.status as UserStatusType) ?? UserStatus.ACTIVE,
        tokenVersion: 0,
      };
      inMemoryUsers.set(id, record);
      return attachMethods(record);
    }),
    findOneAndUpdate: vi.fn(
      async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
        for (const u of inMemoryUsers.values()) {
          if (matchesCondition(u, filter)) {
            applyUpdate(u, update);
            return attachMethods(u);
          }
        }
        return null;
      },
    ),
    findByIdAndUpdate: vi.fn(async (id: string, update: Record<string, unknown>) => {
      const u = inMemoryUsers.get(String(id));
      if (!u) return null;
      applyUpdate(u, update);
      return attachMethods(u);
    }),
    updateOne: vi.fn(async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      for (const u of inMemoryUsers.values()) {
        if (matchesCondition(u, filter)) {
          applyUpdate(u, update);
          return { matchedCount: 1, modifiedCount: 1 };
        }
      }
      return { matchedCount: 0, modifiedCount: 0 };
    }),
  },
}));

vi.mock('../../../core/email/index.js', () => ({
  EmailDeliveryError: class EmailDeliveryError extends Error {
    public readonly code = 'EMAIL_DELIVERY_FAILED';
  },
  emailService: {
    getProviderName: () => 'mock',
    sendPasswordResetEmail: vi.fn().mockResolvedValue({
      provider: 'mock',
      messageId: 'mock-msg-iso',
    }),
  },
}));

import jwt from 'jsonwebtoken';
import app from '../../../app.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../../shared/utils/jwt.js';
import {
  ADMIN_REFRESH_COOKIE_NAME,
  ADMIN_REFRESH_COOKIE_PATH,
  CLIENT_REFRESH_COOKIE_NAME,
  CLIENT_REFRESH_COOKIE_PATH,
  LEGACY_REFRESH_COOKIE_NAME,
  LEGACY_REFRESH_COOKIE_PATH,
  hashToken,
} from '../auth.service.js';
import { updateEmployeeStatus } from '../../users/user.service.js';

interface JarCookie {
  name: string;
  value: string;
  path: string;
  httpOnly: boolean;
}

class PathScopedCookieJar {
  private readonly cookies: JarCookie[] = [];

  setManual(cookie: JarCookie): void {
    const idx = this.cookies.findIndex(
      (c) => c.name === cookie.name && c.path === cookie.path,
    );
    if (idx >= 0) this.cookies[idx] = cookie;
    else this.cookies.push(cookie);
  }

  captureFromResponse(res: request.Response): void {
    const raw = res.headers['set-cookie'];
    if (!raw) return;
    const list: string[] = Array.isArray(raw) ? raw.map(String) : [String(raw)];
    for (const header of list) {
      const parts = header.split(';').map((p: string) => p.trim());
      const [nameVal, ...attrs] = parts;
      const eqIdx = nameVal.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = decodeURIComponent(nameVal.slice(0, eqIdx));
      const value = decodeURIComponent(nameVal.slice(eqIdx + 1));

      let path = '/';
      let httpOnly = false;
      let expired = value === '';
      for (const attr of attrs) {
        const lower = attr.toLowerCase();
        if (lower.startsWith('path=')) path = attr.slice(5) || '/';
        if (lower === 'httponly') httpOnly = true;
        if (lower.startsWith('expires=')) {
          const ts = Date.parse(attr.slice(8));
          if (!Number.isNaN(ts) && ts <= Date.now()) expired = true;
        }
        if (lower.startsWith('max-age=')) {
          const age = Number(attr.slice(8));
          if (age <= 0) expired = true;
        }
      }

      const existingIdx = this.cookies.findIndex((c) => c.name === name && c.path === path);
      if (expired) {
        if (existingIdx >= 0) this.cookies.splice(existingIdx, 1);
      } else if (existingIdx >= 0) {
        this.cookies[existingIdx] = { name, value, path, httpOnly };
      } else {
        this.cookies.push({ name, value, path, httpOnly });
      }
    }
  }

  headerForPath(requestPath: string): string {
    return this.cookies
      .filter(
        (c) =>
          requestPath === c.path ||
          requestPath.startsWith(c.path.endsWith('/') ? c.path : `${c.path}/`) ||
          c.path === '/',
      )
      .map((c) => `${c.name}=${encodeURIComponent(c.value)}`)
      .join('; ');
  }

  get(name: string): JarCookie | undefined {
    return this.cookies.find((c) => c.name === name);
  }

  allNames(): string[] {
    return this.cookies.map((c) => c.name);
  }
}

let passwordHashFixture = '';

beforeAll(async () => {
  passwordHashFixture = await bcrypt.hash('Password123!', 4);
});

function seedTestUsers() {
  inMemoryUsers.clear();
  inMemoryUsers.set('admin-1', {
    _id: 'admin-1',
    email: 'admin@aurevia.com',
    password: passwordHashFixture,
    firstName: 'Asha',
    lastName: 'Rao',
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
    tokenVersion: 0,
  });
  inMemoryUsers.set('cust-1', {
    _id: 'cust-1',
    email: 'guest@example.com',
    password: passwordHashFixture,
    firstName: 'Eleanor',
    lastName: 'Vance',
    role: UserRole.CUSTOMER,
    status: UserStatus.ACTIVE,
    tokenVersion: 0,
  });
  inMemoryUsers.set('cust-susp', {
    _id: 'cust-susp',
    email: 'suspended@example.com',
    password: passwordHashFixture,
    firstName: 'Sam',
    lastName: 'Blocked',
    role: UserRole.CUSTOMER,
    status: UserStatus.SUSPENDED,
    tokenVersion: 0,
  });
}

describe('Phase 4 Option C — Dual-Portal Cookie Isolation & Legacy Migration', () => {
  beforeEach(() => {
    seedTestUsers();
  });

  it('sets isolated portal cookies with distinct names/paths and allows simultaneous Admin + Client sessions in one jar', async () => {
    const jar = new PathScopedCookieJar();

    // 1. Admin login sets ONLY aurevia_admin_refresh scoped to /api/v1/auth/admin
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!', rememberMe: true });
    expect(adminLoginRes.status).toBe(200);
    jar.captureFromResponse(adminLoginRes);
    expect(jar.allNames()).toEqual([ADMIN_REFRESH_COOKIE_NAME]);
    expect(jar.get(ADMIN_REFRESH_COOKIE_NAME)?.path).toBe(ADMIN_REFRESH_COOKIE_PATH);
    expect(jar.get(ADMIN_REFRESH_COOKIE_NAME)?.httpOnly).toBe(true);

    // 2. Client login sets ONLY aurevia_client_refresh scoped to /api/v1/auth/client
    const clientLoginRes = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'guest@example.com', password: 'Password123!', rememberMe: true });
    expect(clientLoginRes.status).toBe(200);
    jar.captureFromResponse(clientLoginRes);

    // 3. Both cookies coexist cleanly in one browser cookie jar
    expect(jar.allNames().sort()).toEqual(
      [ADMIN_REFRESH_COOKIE_NAME, CLIENT_REFRESH_COOKIE_NAME].sort(),
    );
    expect(jar.get(CLIENT_REFRESH_COOKIE_NAME)?.path).toBe(CLIENT_REFRESH_COOKIE_PATH);

    // Verify browser path scoping: each portal refresh endpoint receives ONLY its own cookie
    expect(jar.headerForPath('/api/v1/auth/admin/refresh')).toContain(ADMIN_REFRESH_COOKIE_NAME);
    expect(jar.headerForPath('/api/v1/auth/admin/refresh')).not.toContain(CLIENT_REFRESH_COOKIE_NAME);
    expect(jar.headerForPath('/api/v1/auth/client/refresh')).toContain(CLIENT_REFRESH_COOKIE_NAME);
    expect(jar.headerForPath('/api/v1/auth/client/refresh')).not.toContain(ADMIN_REFRESH_COOKIE_NAME);

    // 4. Independent Admin & Client refresh rotations keep both sessions intact
    const adminRefreshRes = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/admin/refresh'));
    expect(adminRefreshRes.status).toBe(200);
    expect(verifyAccessToken(adminRefreshRes.body.data.accessToken).role).toBe(UserRole.ADMIN);
    jar.captureFromResponse(adminRefreshRes);

    const clientRefreshRes = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/client/refresh'));
    expect(clientRefreshRes.status).toBe(200);
    expect(verifyAccessToken(clientRefreshRes.body.data.accessToken).role).toBe(UserRole.CUSTOMER);
    jar.captureFromResponse(clientRefreshRes);

    expect(jar.allNames().sort()).toEqual(
      [ADMIN_REFRESH_COOKIE_NAME, CLIENT_REFRESH_COOKIE_NAME].sort(),
    );

    // 5. Admin logout clears ONLY aurevia_admin_refresh; Client session keeps working
    const adminLogoutRes = await request(app)
      .post('/api/v1/auth/admin/logout')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/admin/logout'));
    expect(adminLogoutRes.status).toBe(200);
    jar.captureFromResponse(adminLogoutRes);

    expect(jar.allNames()).toEqual([CLIENT_REFRESH_COOKIE_NAME]);
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeUndefined();
    expect(inMemoryUsers.get('cust-1')?.refreshTokenHash).toBeDefined();

    const clientRefreshAfterAdminLogout = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/client/refresh'));
    expect(clientRefreshAfterAdminLogout.status).toBe(200);
  });

  it('client registration issues aurevia_client_refresh without disturbing an existing Admin session', async () => {
    const jar = new PathScopedCookieJar();

    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    jar.captureFromResponse(adminLoginRes);

    const regRes = await request(app)
      .post('/api/v1/auth/client/register')
      .send({
        email: 'brandnew@example.com',
        password: 'Password123!',
        firstName: 'Maya',
        lastName: 'Lin',
        role: 'super_admin', // ignored by schema/service; CUSTOMER enforced
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.role).toBe(UserRole.CUSTOMER);
    jar.captureFromResponse(regRes);

    expect(jar.allNames().sort()).toEqual(
      [ADMIN_REFRESH_COOKIE_NAME, CLIENT_REFRESH_COOKIE_NAME].sort(),
    );

    // Client logout preserves Admin session cleanly
    const clientLogoutRes = await request(app)
      .post('/api/v1/auth/client/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/client/logout'));
    expect(clientLogoutRes.status).toBe(200);
    jar.captureFromResponse(clientLogoutRes);
    expect(jar.allNames()).toEqual([ADMIN_REFRESH_COOKIE_NAME]);

    const adminRefreshRes = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/admin/refresh'));
    expect(adminRefreshRes.status).toBe(200);
  });

  it('enforces strict portal authorization and rejects cross-portal JWT tokens', async () => {
    // CUSTOMER rejected by /admin/login
    const custOnAdmin = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'guest@example.com', password: 'Password123!' });
    expect(custOnAdmin.status).toBe(403);

    // ADMIN rejected by /client/login and legacy /login
    const adminOnClient = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    expect(adminOnClient.status).toBe(403);

    const adminOnLegacyClient = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    expect(adminOnLegacyClient.status).toBe(403);

    // Obtain genuine cookies for both portals
    const jar = new PathScopedCookieJar();
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    jar.captureFromResponse(adminLoginRes);
    const clientLoginRes = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'guest@example.com', password: 'Password123!' });
    jar.captureFromResponse(clientLoginRes);

    const adminCookieVal = jar.get(ADMIN_REFRESH_COOKIE_NAME)!.value;
    const clientCookieVal = jar.get(CLIENT_REFRESH_COOKIE_NAME)!.value;

    // Cross-portal replay: Client token sent inside Admin cookie -> rejected 401 without wiping valid Admin DB hash
    const clientOnAdminRefresh = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${ADMIN_REFRESH_COOKIE_NAME}=${encodeURIComponent(clientCookieVal)}`);
    expect(clientOnAdminRefresh.status).toBe(401);
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeDefined();

    // Cross-portal replay: Admin token sent inside Client cookie -> rejected 401 without wiping valid Client DB hash
    const adminOnClientRefresh = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${CLIENT_REFRESH_COOKIE_NAME}=${encodeURIComponent(adminCookieVal)}`);
    expect(adminOnClientRefresh.status).toBe(401);
    expect(inMemoryUsers.get('cust-1')?.refreshTokenHash).toBeDefined();

    // Suspended customer refresh rejected cleanly
    const suspJwt = generateRefreshToken({ userId: 'cust-susp', portal: 'client', tokenVersion: 0 });
    inMemoryUsers.get('cust-susp')!.refreshTokenHash = hashToken(suspJwt);
    const suspRefresh = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${CLIENT_REFRESH_COOKIE_NAME}=${encodeURIComponent(suspJwt)}`);
    expect(suspRefresh.status).toBe(401);
  });

  it('handles replay outside grace period by revoking ONLY the targeted portal session', async () => {
    const jar = new PathScopedCookieJar();
    const adminRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    jar.captureFromResponse(adminRes);
    const clientRes = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'guest@example.com', password: 'Password123!' });
    jar.captureFromResponse(clientRes);

    const oldClientToken = jar.get(CLIENT_REFRESH_COOKIE_NAME)!.value;

    // Rotate client once
    const rotatedRes = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/client/refresh'));
    expect(rotatedRes.status).toBe(200);
    jar.captureFromResponse(rotatedRes);

    // Age previous rotation past 2000ms grace period
    inMemoryUsers.get('cust-1')!.refreshTokenRotatedAt = new Date(Date.now() - 10_000);

    // Replay old client token
    const replayRes = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${CLIENT_REFRESH_COOKIE_NAME}=${encodeURIComponent(oldClientToken)}`);
    expect(replayRes.status).toBe(401);
    jar.captureFromResponse(replayRes);

    // Client revoked; Admin completely unaffected
    expect(inMemoryUsers.get('cust-1')?.refreshTokenHash).toBeUndefined();
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeDefined();

    const adminStillWorks = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/admin/refresh'));
    expect(adminStillWorks.status).toBe(200);
  });

  it('migrates valid legacy refreshToken cookies safely per portal without cross-clearing', async () => {
    // Legacy Admin token (no portal claim) stored in legacy refreshTokenHash
    const legacyAdminJwt = generateRefreshToken({
      userId: 'admin-1',
      tokenVersion: 0,
      rememberMe: true,
    });
    inMemoryUsers.get('admin-1')!.refreshTokenHash = hashToken(legacyAdminJwt);

    const adminJar = new PathScopedCookieJar();
    adminJar.setManual({
      name: LEGACY_REFRESH_COOKIE_NAME,
      value: legacyAdminJwt,
      path: LEGACY_REFRESH_COOKIE_PATH,
      httpOnly: true,
    });

    // Legacy Admin token MUST fail on /client/refresh WITHOUT deleting 'refreshToken'
    const wrongPortalClient = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', adminJar.headerForPath('/api/v1/auth/client/refresh'));
    expect(wrongPortalClient.status).toBe(401);
    adminJar.captureFromResponse(wrongPortalClient);
    expect(adminJar.get(LEGACY_REFRESH_COOKIE_NAME)).toBeDefined();
    expect(inMemoryUsers.get('admin-1')?.refreshTokenHash).toBe(hashToken(legacyAdminJwt));

    // Legacy Admin token succeeds on legacy /auth/refresh -> migrates to aurevia_admin_refresh & expires refreshToken
    const migratedAdminRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', adminJar.headerForPath('/api/v1/auth/refresh'));
    expect(migratedAdminRes.status).toBe(200);
    adminJar.captureFromResponse(migratedAdminRes);

    expect(adminJar.get(ADMIN_REFRESH_COOKIE_NAME)).toBeDefined();
    expect(adminJar.get(LEGACY_REFRESH_COOKIE_NAME)).toBeUndefined();
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeDefined();
    expect(inMemoryUsers.get('admin-1')?.refreshTokenHash).toBeUndefined();
    expect(verifyRefreshToken(adminJar.get(ADMIN_REFRESH_COOKIE_NAME)!.value).portal).toBe('admin');

    // Replaying already-migrated legacyAdminJwt on /admin/refresh cannot migrate twice
    inMemoryUsers.get('admin-1')!.adminRefreshTokenRotatedAt = new Date(Date.now() - 10_000);
    const doubleMigrate = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${LEGACY_REFRESH_COOKIE_NAME}=${encodeURIComponent(legacyAdminJwt)}`);
    expect(doubleMigrate.status).toBe(401);

    // Legacy Customer token migrates cleanly via /client/refresh & fails on /admin/refresh without deleting refreshToken
    const legacyClientJwt = generateRefreshToken({
      userId: 'cust-1',
      tokenVersion: 0,
      rememberMe: false,
    });
    inMemoryUsers.get('cust-1')!.refreshTokenHash = hashToken(legacyClientJwt);

    const clientJar = new PathScopedCookieJar();
    clientJar.setManual({
      name: LEGACY_REFRESH_COOKIE_NAME,
      value: legacyClientJwt,
      path: LEGACY_REFRESH_COOKIE_PATH,
      httpOnly: true,
    });

    const wrongPortalAdmin = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', clientJar.headerForPath('/api/v1/auth/admin/refresh'));
    expect(wrongPortalAdmin.status).toBe(401);
    clientJar.captureFromResponse(wrongPortalAdmin);
    expect(clientJar.get(LEGACY_REFRESH_COOKIE_NAME)).toBeDefined();

    const migratedClientRes = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', clientJar.headerForPath('/api/v1/auth/client/refresh'));
    expect(migratedClientRes.status).toBe(200);
    clientJar.captureFromResponse(migratedClientRes);
    expect(clientJar.get(CLIENT_REFRESH_COOKIE_NAME)).toBeDefined();
    expect(clientJar.get(LEGACY_REFRESH_COOKIE_NAME)).toBeUndefined();
    expect(verifyRefreshToken(clientJar.get(CLIENT_REFRESH_COOKIE_NAME)!.value).portal).toBe('client');
  });

  it('legacy logout does not clear an isolated active cookie of the opposite portal', async () => {
    const jar = new PathScopedCookieJar();
    const adminRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    jar.captureFromResponse(adminRes);

    const legacyCustJwt = generateRefreshToken({ userId: 'cust-1', tokenVersion: 0 });
    inMemoryUsers.get('cust-1')!.refreshTokenHash = hashToken(legacyCustJwt);
    jar.setManual({
      name: LEGACY_REFRESH_COOKIE_NAME,
      value: legacyCustJwt,
      path: LEGACY_REFRESH_COOKIE_PATH,
      httpOnly: true,
    });

    const legacyLogoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', jar.headerForPath('/api/v1/auth/logout'));
    expect(legacyLogoutRes.status).toBe(200);
    jar.captureFromResponse(legacyLogoutRes);

    expect(jar.get(LEGACY_REFRESH_COOKIE_NAME)).toBeUndefined();
    expect(jar.get(ADMIN_REFRESH_COOKIE_NAME)).toBeDefined();
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeDefined();
  });

  it('global invalidation (resetPassword, changePassword, employee suspension) revokes all sessions & increments tokenVersion', async () => {
    // 1. resetPassword revokes both Admin & Client cookies/fields
    const rawReset = 'raw-reset-portal-test';
    inMemoryUsers.get('cust-1')!.resetToken = crypto
      .createHash('sha256')
      .update(rawReset)
      .digest('hex');
    inMemoryUsers.get('cust-1')!.resetTokenExpiry = new Date(Date.now() + 60_000);

    const clientLoginRes = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'guest@example.com', password: 'Password123!' });
    const jar = new PathScopedCookieJar();
    jar.captureFromResponse(clientLoginRes);
    const oldClientTok = jar.get(CLIENT_REFRESH_COOKIE_NAME)!.value;

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: rawReset, password: 'NewPassword123!' });
    expect(resetRes.status).toBe(200);
    expect(inMemoryUsers.get('cust-1')?.tokenVersion).toBe(1);
    expect(inMemoryUsers.get('cust-1')?.refreshTokenHash).toBeUndefined();

    const oldClientAfterReset = await request(app)
      .post('/api/v1/auth/client/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${CLIENT_REFRESH_COOKIE_NAME}=${encodeURIComponent(oldClientTok)}`);
    expect(oldClientAfterReset.status).toBe(401);

    // 2. Admin changePassword increments tokenVersion and rejects prior admin refresh
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    const adminJar = new PathScopedCookieJar();
    adminJar.captureFromResponse(adminLoginRes);
    const oldAdminTok = adminJar.get(ADMIN_REFRESH_COOKIE_NAME)!.value;
    const adminAccessTok = adminLoginRes.body.data.accessToken as string;

    const chgRes = await request(app)
      .post('/api/v1/auth/admin/change-password')
      .set('Authorization', `Bearer ${adminAccessTok}`)
      .send({ currentPassword: 'Password123!', newPassword: 'BrandNewPassword123!' });
    expect(chgRes.status).toBe(200);
    expect(inMemoryUsers.get('admin-1')?.tokenVersion).toBe(1);
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeUndefined();

    const oldAdminAfterChange = await request(app)
      .post('/api/v1/auth/admin/refresh')
      .set('Origin', 'http://localhost:5174')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', `${ADMIN_REFRESH_COOKIE_NAME}=${encodeURIComponent(oldAdminTok)}`);
    expect(oldAdminAfterChange.status).toBe(401);

    // 3. Employee suspension clears both Admin & Client hashes and bumps tokenVersion
    inMemoryUsers.get('admin-1')!.adminRefreshTokenHash = 'leftover-admin-hash';
    inMemoryUsers.get('admin-1')!.refreshTokenHash = 'leftover-client-hash';
    await updateEmployeeStatus(
      'admin-1',
      { status: UserStatus.SUSPENDED },
      UserRole.SUPER_ADMIN,
      'sa-1',
    );
    expect(inMemoryUsers.get('admin-1')?.adminRefreshTokenHash).toBeUndefined();
    expect(inMemoryUsers.get('admin-1')?.refreshTokenHash).toBeUndefined();
    expect(inMemoryUsers.get('admin-1')?.tokenVersion).toBe(2);
  }, 15000);

  it('enforces strict access-token portal isolation across all 10 security scenarios and respects live DB role updates', async () => {
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@aurevia.com', password: 'Password123!' });
    const adminToken = adminLoginRes.body.data.accessToken as string;

    const clientLoginRes = await request(app)
      .post('/api/v1/auth/client/login')
      .send({ email: 'guest@example.com', password: 'Password123!' });
    const clientToken = clientLoginRes.body.data.accessToken as string;

    // 1. Client token accessing /auth/me -> 200 Allowed
    const s1 = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(s1.status).toBe(200);
    expect(s1.body.data.email).toBe('guest@example.com');

    // 2 & 6. Admin token accessing Client /auth/me -> 403 Rejected
    const s2 = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(s2.status).toBe(403);
    expect(s2.body.error.code).toBe('AUTHORIZATION_ERROR');

    // 3. Client token accessing /auth/admin/me -> 403 Rejected
    const s3 = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(s3.status).toBe(403);
    expect(s3.body.error.code).toBe('AUTHORIZATION_ERROR');

    // 4. Admin token accessing /auth/admin/me -> 200 Allowed
    const s4 = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(s4.status).toBe(200);
    expect(s4.body.data.email).toBe('admin@aurevia.com');

    // 5. Client token accessing Admin protected module routes (/api/v1/dashboard/overview, /api/v1/users) -> 403 Rejected
    const s5Dashboard = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${clientToken}`);
    const s5Users = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(s5Dashboard.status).toBe(403);
    expect(s5Users.status).toBe(403);

    // 7. Missing portal claim -> rejected on BOTH /auth/me and /auth/admin/me (403)
    const missingPortalAdminJwt = generateAccessToken({
      userId: 'admin-1',
      email: 'admin@aurevia.com',
      role: UserRole.ADMIN,
      tokenVersion: 0,
    });
    const missingPortalClientJwt = generateAccessToken({
      userId: 'cust-1',
      email: 'guest@example.com',
      role: UserRole.CUSTOMER,
      tokenVersion: 0,
    });
    expect(
      (
        await request(app)
          .get('/api/v1/auth/admin/me')
          .set('Authorization', `Bearer ${missingPortalAdminJwt}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${missingPortalClientJwt}`)
      ).status,
    ).toBe(403);

    // 8. Invalid portal claim -> rejected 401 by verifyAccessToken
    const invalidPortalJwt = jwt.sign(
      { userId: 'cust-1', email: 'guest@example.com', role: UserRole.CUSTOMER, portal: 'bad_portal' },
      process.env.JWT_ACCESS_SECRET as string,
      { expiresIn: 300 },
    );
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${invalidPortalJwt}`)
      ).status,
    ).toBe(401);

    // 9. Expired access token -> rejected 401
    const expiredAccessJwt = jwt.sign(
      { userId: 'cust-1', email: 'guest@example.com', role: UserRole.CUSTOMER, portal: 'client' },
      process.env.JWT_ACCESS_SECRET as string,
      { expiresIn: -10 },
    );
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${expiredAccessJwt}`)
      ).status,
    ).toBe(401);

    // 10. Valid signature + portal, but incorrect/stale role vs live DB role -> rejected immediately without waiting for token expiry
    const adminPortalWithCustomerRole = generateAccessToken({
      userId: 'cust-1',
      email: 'guest@example.com',
      role: UserRole.ADMIN,
      portal: 'admin',
      tokenVersion: 0,
    });
    // Live DB user cust-1 is CUSTOMER -> rejected 403 on Admin
    expect(
      (
        await request(app)
          .get('/api/v1/auth/admin/me')
          .set('Authorization', `Bearer ${adminPortalWithCustomerRole}`)
      ).status,
    ).toBe(403);

    // Simulate live DB role change (demoting admin-1 to CUSTOMER while adminToken is still unexpired)
    inMemoryUsers.get('admin-1')!.role = UserRole.CUSTOMER;
    const demotedAdminRes = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(demotedAdminRes.status).toBe(403);
    // Still cannot enter Client /auth/me either because adminToken carries portal: 'admin'
    const demotedOnClient = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(demotedOnClient.status).toBe(403);
  }, 15000);
});
