import { EventEmitter } from 'events';
import mongoose from 'mongoose';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { UserRole, UserStatus } from '@aurevia/shared-types';
import {
  disableMongooseAutoWriteOptions,
  provisionInitialSuperAdmin,
  readMaskedLineFromTty,
  type ProvisionSuperAdminDeps,
  type TtyInputStream,
} from '../provision-super-admin.js';

const APPROVED_STAGING_HOST = 'cluster0.stage123.mongodb.net';
const STAGING_URI = `mongodb+srv://stage_user:S3cr3t%40Pass@${APPROVED_STAGING_HOST}/aurevia_staging?retryWrites=true`;

function createValidEnvMap(overrides: Partial<NodeJS.ProcessEnv> = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'production',
    ALLOW_INITIAL_ADMIN_PROVISION: 'true',
    PROVISION_TARGET_DB: 'aurevia_staging',
    PROVISION_ALLOWED_STAGING_HOST: APPROVED_STAGING_HOST,
    BOOTSTRAP_ADMIN_EMAIL: '  Founder@Aurevia.com ',
    BOOTSTRAP_ADMIN_FIRST_NAME: 'Asha',
    BOOTSTRAP_ADMIN_LAST_NAME: 'Verma',
    BOOTSTRAP_ADMIN_DESIGNATION: 'Platform Architect',
    ...overrides,
  };
}

class MockTtyStdin extends EventEmitter implements TtyInputStream {
  isTTY = true;
  isRaw = false;
  setRawMode = vi.fn((mode: boolean) => {
    this.isRaw = mode;
  });
  setEncoding = vi.fn();
  resume = vi.fn();
  pause = vi.fn();
}

function createMockUserModel() {
  const select = vi.fn().mockResolvedValue({
    _id: { toString: () => '676500000000000000000001' },
    email: 'founder@aurevia.com',
    role: UserRole.SUPER_ADMIN,
    status: UserStatus.ACTIVE,
  });

  return {
    exists: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({
      _id: { toString: () => '676500000000000000000001' },
      email: 'founder@aurevia.com',
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    }),
    findById: vi.fn().mockReturnValue({ select }),
    __selectMock: select,
  };
}

function createBaseDeps(overrides: Partial<ProvisionSuperAdminDeps> = {}): {
  deps: ProvisionSuperAdminDeps;
  logs: string[];
  userModel: ReturnType<typeof createMockUserModel>;
  connectMock: ReturnType<typeof vi.fn>;
  disconnectMock: ReturnType<typeof vi.fn>;
} {
  const logs: string[] = [];
  const userModel = createMockUserModel();
  const connectMock = vi.fn().mockResolvedValue(undefined);
  const disconnectMock = vi.fn().mockResolvedValue(undefined);

  const deps: ProvisionSuperAdminDeps = {
    argv: [],
    envMap: createValidEnvMap(),
    runtimeConfig: {
      nodeEnv: 'production',
      isProduction: true,
      mongodbUri: STAGING_URI,
      mongodbDbName: undefined,
    },
    stdin: new MockTtyStdin(),
    stdout: { write: vi.fn() },
    validateEnvFn: vi.fn(),
    connectDatabaseFn: connectMock,
    disconnectDatabaseFn: disconnectMock,
    getActiveDbNameFn: () => 'aurevia_staging',
    getConnectionReadyStateFn: () => 0,
    userModel,
    readMaskedPasswordFn: vi.fn().mockResolvedValue('V3ryStr0ng!PassPhrase'),
    logFn: (msg) => logs.push(msg),
    ...overrides,
  };

  return { deps, logs, userModel, connectMock, disconnectMock };
}

describe('provision-super-admin CLI utility (strictly mocked)', () => {
  const originalAutoIndex = mongoose.get('autoIndex');
  const originalAutoCreate = mongoose.get('autoCreate');

  beforeEach(() => {
    vi.clearAllMocks();
    mongoose.set('autoIndex', originalAutoIndex);
    mongoose.set('autoCreate', originalAutoCreate);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mongoose.set('autoIndex', originalAutoIndex);
    mongoose.set('autoCreate', originalAutoCreate);
  });

  describe('Pre-flight security & input gates', () => {
    it('rejects missing safety environment variables without connecting to DB', async () => {
      const cases: Array<Partial<NodeJS.ProcessEnv>> = [
        { ALLOW_INITIAL_ADMIN_PROVISION: undefined },
        { ALLOW_INITIAL_ADMIN_PROVISION: 'false' },
        { PROVISION_TARGET_DB: undefined },
        { PROVISION_ALLOWED_STAGING_HOST: undefined },
      ];

      for (const envPatch of cases) {
        const { deps, connectMock, userModel } = createBaseDeps({
          envMap: createValidEnvMap(envPatch),
        });
        await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/Refused:/);
        expect(connectMock).not.toHaveBeenCalled();
        expect(userModel.create).not.toHaveBeenCalled();
      }
    });

    it('rejects non-production NODE_ENV (development / test)', async () => {
      for (const nodeEnv of ['development', 'test']) {
        const { deps, connectMock } = createBaseDeps({
          envMap: createValidEnvMap({ NODE_ENV: nodeEnv }),
          runtimeConfig: {
            nodeEnv,
            isProduction: false,
            mongodbUri: STAGING_URI,
          },
        });
        await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/NODE_ENV must be "production"/);
        expect(connectMock).not.toHaveBeenCalled();
      }
    });

    it('rejects incorrect target databases and URI DB mismatches', async () => {
      const { deps: wrongTarget, connectMock: c1 } = createBaseDeps({
        envMap: createValidEnvMap({ PROVISION_TARGET_DB: 'aurevia_prod' }),
      });
      await expect(provisionInitialSuperAdmin(wrongTarget)).rejects.toThrow(/PROVISION_TARGET_DB/);
      expect(c1).not.toHaveBeenCalled();

      const { deps: devDb, connectMock: c2 } = createBaseDeps({
        envMap: createValidEnvMap({ PROVISION_TARGET_DB: 'aurevia_dev' }),
      });
      await expect(provisionInitialSuperAdmin(devDb)).rejects.toThrow(/PROVISION_TARGET_DB/);
      expect(c2).not.toHaveBeenCalled();

      const { deps: uriMismatch, connectMock: c3 } = createBaseDeps({
        runtimeConfig: {
          nodeEnv: 'production',
          isProduction: true,
          mongodbUri: `mongodb+srv://u:p@${APPROVED_STAGING_HOST}/aurevia_prod`,
        },
      });
      await expect(provisionInitialSuperAdmin(uriMismatch)).rejects.toThrow(/MONGODB_URI database path/);
      expect(c3).not.toHaveBeenCalled();

      const { deps: dbNameMismatch, connectMock: c4 } = createBaseDeps({
        runtimeConfig: {
          nodeEnv: 'production',
          isProduction: true,
          mongodbUri: STAGING_URI,
          mongodbDbName: 'aurevia_prod',
        },
      });
      await expect(provisionInitialSuperAdmin(dbNameMismatch)).rejects.toThrow(/MONGODB_DB_NAME/);
      expect(c4).not.toHaveBeenCalled();
    });

    it('rejects unexpected production hostnames, localhost, and wildcards even when DB is aurevia_staging', async () => {
      // Production cluster URI containing DB /aurevia_staging MUST still be rejected
      const { deps: prodCluster, connectMock: c1 } = createBaseDeps({
        runtimeConfig: {
          nodeEnv: 'production',
          isProduction: true,
          mongodbUri: 'mongodb+srv://u:p@cluster0.prod999.mongodb.net/aurevia_staging',
        },
      });
      await expect(provisionInitialSuperAdmin(prodCluster)).rejects.toThrow(/does not match approved/);
      expect(c1).not.toHaveBeenCalled();

      // Wildcard hostname in PROVISION_ALLOWED_STAGING_HOST rejected
      const { deps: wildcardHost, connectMock: c2 } = createBaseDeps({
        envMap: createValidEnvMap({ PROVISION_ALLOWED_STAGING_HOST: '*.mongodb.net' }),
      });
      await expect(provisionInitialSuperAdmin(wildcardHost)).rejects.toThrow(/without wildcards/);
      expect(c2).not.toHaveBeenCalled();

      // Localhost / loopback hosts rejected
      for (const localHost of ['localhost', '127.0.0.1', '::1', '0.0.0.0']) {
        const { deps: localAllowed, connectMock: c3 } = createBaseDeps({
          envMap: createValidEnvMap({ PROVISION_ALLOWED_STAGING_HOST: localHost }),
        });
        await expect(provisionInitialSuperAdmin(localAllowed)).rejects.toThrow(/Refused:/);
        expect(c3).not.toHaveBeenCalled();

        const { deps: localUri, connectMock: c4 } = createBaseDeps({
          runtimeConfig: {
            nodeEnv: 'production',
            isProduction: true,
            mongodbUri: `mongodb://${localHost}:27017/aurevia_staging`,
          },
        });
        await expect(provisionInitialSuperAdmin(localUri)).rejects.toThrow(/Refused:/);
        expect(c4).not.toHaveBeenCalled();
      }
    });

    it('rejects CLI password arguments and positional args cleanly', async () => {
      for (const argv of [['--password=Secret123!'], ['-p', 'Secret123!'], ['unexpectedArg']]) {
        const { deps, connectMock } = createBaseDeps({ argv });
        await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/CLI flags or positional arguments/);
        expect(connectMock).not.toHaveBeenCalled();
      }
    });

    it('rejects password environment variables without echoing values', async () => {
      const secretToken = 'DoNotEchoSecretEnvPass1!';
      for (const key of ['BOOTSTRAP_ADMIN_PASSWORD', 'ADMIN_PASSWORD', 'PASSWORD']) {
        const { deps, connectMock } = createBaseDeps({
          envMap: createValidEnvMap({ [key]: secretToken }),
        });
        try {
          await provisionInitialSuperAdmin(deps);
          expect.fail('Expected password env var rejection');
        } catch (err) {
          const message = (err as Error).message;
          expect(message).toMatch(/password environment variables are prohibited/i);
          expect(message).not.toContain(secretToken);
        }
        expect(connectMock).not.toHaveBeenCalled();
      }
    });

    it('fails closed when interactive masked TTY input is unavailable', async () => {
      const nonTty = new MockTtyStdin();
      nonTty.isTTY = false;

      const { deps: d1, connectMock: c1 } = createBaseDeps({
        stdin: nonTty,
        readMaskedPasswordFn: undefined,
      });
      await expect(provisionInitialSuperAdmin(d1)).rejects.toThrow(/masked interactive TTY input is unavailable/);
      expect(c1).not.toHaveBeenCalled();

      const noRawMode: TtyInputStream = {
        isTTY: true,
        resume: vi.fn(),
        pause: vi.fn(),
        on: vi.fn(),
        removeListener: vi.fn(),
      };
      const { deps: d2, connectMock: c2 } = createBaseDeps({
        stdin: noRawMode,
        readMaskedPasswordFn: undefined,
      });
      await expect(provisionInitialSuperAdmin(d2)).rejects.toThrow(/masked interactive TTY input is unavailable/);
      expect(c2).not.toHaveBeenCalled();
    });

    it('rejects weak, mismatched, placeholder, and SEED_DEFAULT_PASSWORD values', async () => {
      // Mismatched confirmation
      const mismatchReader = vi
        .fn()
        .mockResolvedValueOnce('V3ryStr0ng!Pass1')
        .mockResolvedValueOnce('DifferentStr0ng!1');
      const { deps: mismatchDeps, connectMock: c1 } = createBaseDeps({
        readMaskedPasswordFn: mismatchReader,
      });
      await expect(provisionInitialSuperAdmin(mismatchDeps)).rejects.toThrow(/do not match/);
      expect(c1).not.toHaveBeenCalled();

      // Weak / disallowed passwords
      const badPasswords = [
        'Short1!a', // < 12 chars
        'alllowercase1234', // no uppercase
        'NoDigitsHereAtAll', // no digit
        'change-me-locally',
        'AdminPassword123', // starts with admin
        'SharedSeedPass99!', // matches SEED_DEFAULT_PASSWORD below
      ];

      for (const bad of badPasswords) {
        const { deps, connectMock } = createBaseDeps({
          envMap: createValidEnvMap({ SEED_DEFAULT_PASSWORD: 'SharedSeedPass99!' }),
          readMaskedPasswordFn: vi.fn().mockResolvedValue(bad),
        });
        await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/(Refused:|Invalid provisioning input)/);
        expect(connectMock).not.toHaveBeenCalled();
      }
    });
  });

  describe('TTY raw mode echo suppression & restoration', () => {
    it('disables echo via setRawMode(true), masks characters, and restores prior isRaw state', async () => {
      const stdin = new MockTtyStdin();
      stdin.isRaw = false;
      const writes: string[] = [];
      const stdout = { write: (s: string) => writes.push(s) };

      const promise = readMaskedLineFromTty('Password: ', stdin, stdout);
      stdin.emit('data', 'Ab');
      stdin.emit('data', '\u007f'); // backspace deletes 'b'
      stdin.emit('data', 'c1\r');

      const result = await promise;
      expect(result).toBe('Ac1');
      expect(stdin.setRawMode).toHaveBeenNthCalledWith(1, true);
      expect(stdin.setRawMode).toHaveBeenLastCalledWith(false);
      expect(stdin.isRaw).toBe(false);
      expect(stdin.pause).toHaveBeenCalledOnce();
      // Plaintext characters must never appear in stdout writes
      expect(writes.join('')).not.toContain('A');
      expect(writes.join('')).not.toContain('c');
    });

    it('restores terminal settings cleanly on Ctrl+C and SIGINT interruption', async () => {
      const stdin1 = new MockTtyStdin();
      stdin1.isRaw = false;
      const ctrlCPromise = readMaskedLineFromTty('Password: ', stdin1, { write: vi.fn() });
      stdin1.emit('data', 'PartialSec');
      stdin1.emit('data', '\u0003');

      await expect(ctrlCPromise).rejects.toThrow(/Ctrl\+C/);
      expect(stdin1.setRawMode).toHaveBeenNthCalledWith(1, true);
      expect(stdin1.setRawMode).toHaveBeenLastCalledWith(false);
      expect(stdin1.isRaw).toBe(false);
      expect(stdin1.pause).toHaveBeenCalledOnce();

      const stdin2 = new MockTtyStdin();
      const signalTarget = new EventEmitter();
      const sigIntPromise = readMaskedLineFromTty(
        'Password: ',
        stdin2,
        { write: vi.fn() },
        signalTarget as unknown as {
          on: (event: 'SIGINT' | 'SIGTERM', listener: () => void) => unknown;
          removeListener: (event: 'SIGINT' | 'SIGTERM', listener: () => void) => unknown;
        },
      );
      signalTarget.emit('SIGINT');

      await expect(sigIntPromise).rejects.toThrow(/interrupt signal/);
      expect(stdin2.setRawMode).toHaveBeenLastCalledWith(false);
      expect(stdin2.pause).toHaveBeenCalledOnce();
    });
  });

  describe('Database safeguards, uniqueness checks & single-hash provisioning', () => {
    it('aborts with zero writes and closes connection if any super_admin already exists', async () => {
      const { deps, userModel, disconnectMock } = createBaseDeps();
      userModel.exists.mockResolvedValueOnce({ _id: 'existing-sa' });

      await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/super_admin account already exists/);
      expect(userModel.create).not.toHaveBeenCalled();
      expect(disconnectMock).toHaveBeenCalledOnce();
    });

    it('aborts with zero writes and closes connection if requested email already exists', async () => {
      const { deps, userModel, disconnectMock } = createBaseDeps();
      userModel.exists
        .mockResolvedValueOnce(null) // no super_admin yet
        .mockResolvedValueOnce({ _id: 'existing-email-user' }); // duplicate email

      await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/already exists/);
      expect(userModel.create).not.toHaveBeenCalled();
      expect(disconnectMock).toHaveBeenCalledOnce();
    });

    it('aborts and disconnects if post-connect active database name is unexpected', async () => {
      const { deps, userModel, disconnectMock } = createBaseDeps({
        getActiveDbNameFn: () => 'test',
      });

      await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/does not match required target/);
      expect(userModel.create).not.toHaveBeenCalled();
      expect(disconnectMock).toHaveBeenCalledOnce();
    });

    it('creates one super_admin via User.create() without pre-hashing, verifies safely, and logs no secrets', async () => {
      const secretPass = 'V3ryStr0ng!PassPhrase';
      const { deps, logs, userModel, connectMock, disconnectMock } = createBaseDeps({
        readMaskedPasswordFn: vi.fn().mockResolvedValue(secretPass),
      });

      const summary = await provisionInitialSuperAdmin(deps);

      expect(connectMock).toHaveBeenCalledOnce();
      expect(userModel.create).toHaveBeenCalledOnce();
      expect(userModel.create).toHaveBeenCalledWith({
        email: 'founder@aurevia.com',
        password: secretPass, // Passed plaintext once so Mongoose pre('save') performs single 12-round bcrypt hash
        firstName: 'Asha',
        lastName: 'Verma',
        designation: 'Platform Architect',
        role: UserRole.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
      });
      expect(userModel.findById).toHaveBeenCalledOnce();
      expect(userModel.__selectMock).toHaveBeenCalledWith('_id email role status createdAt');
      expect(disconnectMock).toHaveBeenCalledOnce();

      expect(summary).toEqual({
        database: 'aurevia_staging',
        userId: '676500000000000000000001',
        email: 'founder@aurevia.com',
        role: UserRole.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
      });

      const combinedLogs = logs.join('\n');
      expect(combinedLogs).not.toContain(secretPass);
      expect(combinedLogs).not.toContain('S3cr3t');
      expect(combinedLogs).not.toContain('mongodb+srv://');
    });

    it('disconnects cleanly in finally block even if User.create fails', async () => {
      const { deps, userModel, disconnectMock } = createBaseDeps();
      userModel.create.mockRejectedValueOnce(new Error('Write conflict'));

      await expect(provisionInitialSuperAdmin(deps)).rejects.toThrow(/Write conflict/);
      expect(disconnectMock).toHaveBeenCalledOnce();
    });

    it('disables Mongoose autoIndex and autoCreate strictly BEFORE connectDatabase() is called', async () => {
      const setSpy = vi.spyOn(mongoose, 'set');
      let observedAutoIndexAtConnect: unknown;
      let observedAutoCreateAtConnect: unknown;

      const connectSpy = vi.fn().mockImplementation(async () => {
        observedAutoIndexAtConnect = mongoose.get('autoIndex');
        observedAutoCreateAtConnect = mongoose.get('autoCreate');
      });

      const { deps } = createBaseDeps({
        connectDatabaseFn: connectSpy,
      });

      await provisionInitialSuperAdmin(deps);

      expect(observedAutoIndexAtConnect).toBe(false);
      expect(observedAutoCreateAtConnect).toBe(false);
      expect(setSpy).toHaveBeenCalledWith('autoIndex', false);
      expect(setSpy).toHaveBeenCalledWith('autoCreate', false);

      const setCalls = setSpy.mock.calls as unknown[][];
      const autoIndexCallIdx = setCalls.findIndex(
        ([k, v]) => k === 'autoIndex' && v === false,
      );
      const autoCreateCallIdx = setCalls.findIndex(
        ([k, v]) => k === 'autoCreate' && v === false,
      );
      expect(autoIndexCallIdx).toBeGreaterThanOrEqual(0);
      expect(autoCreateCallIdx).toBeGreaterThanOrEqual(0);
      expect(setSpy.mock.invocationCallOrder[autoIndexCallIdx]).toBeLessThan(
        connectSpy.mock.invocationCallOrder[0],
      );
      expect(setSpy.mock.invocationCallOrder[autoCreateCallIdx]).toBeLessThan(
        connectSpy.mock.invocationCallOrder[0],
      );
    });

    it('disableMongooseAutoWriteOptions explicitly sets both autoIndex and autoCreate to false', () => {
      const mockMongoose = { set: vi.fn() } as unknown as Pick<typeof mongoose, 'set'>;
      disableMongooseAutoWriteOptions(mockMongoose);
      expect(mockMongoose.set).toHaveBeenNthCalledWith(1, 'autoIndex', false);
      expect(mockMongoose.set).toHaveBeenNthCalledWith(2, 'autoCreate', false);
    });
  });
});
