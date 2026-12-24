import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mockConnect, mockDisconnect, mockConnection, mockLogger } = vi.hoisted(() => ({
  mockConnect: vi.fn(),
  mockDisconnect: vi.fn(),
  mockConnection: {
    name: 'aurevia_dev',
    on: vi.fn(),
    close: vi.fn(),
  },
  mockLogger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
  },
}));

vi.mock('mongoose', () => ({
  default: {
    connect: mockConnect,
    disconnect: mockDisconnect,
    connection: mockConnection,
  },
}));

vi.mock('../../core/logger/index.js', () => ({
  logger: mockLogger,
}));

import { env } from '../env.js';
import {
  connectDatabase,
  getDatabaseConnectionOptions,
  validateDatabaseName,
} from '../database.js';

describe('Database Connection Options & Timeout Configuration', () => {
  const originalNodeEnv = env.nodeEnv;
  const originalMongoUri = env.mongodbUri;
  const originalDbName = env.mongodbDbName;

  beforeEach(() => {
    vi.clearAllMocks();
    mockConnect.mockResolvedValue(undefined);
    mockDisconnect.mockResolvedValue(undefined);
    mockConnection.name = 'aurevia_dev';
    (env as Record<string, unknown>).nodeEnv = originalNodeEnv;
    (env as Record<string, unknown>).mongodbUri = originalMongoUri;
    (env as Record<string, unknown>).mongodbDbName = originalDbName;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    (env as Record<string, unknown>).nodeEnv = originalNodeEnv;
    (env as Record<string, unknown>).mongodbUri = originalMongoUri;
    (env as Record<string, unknown>).mongodbDbName = originalDbName;
  });

  it('uses 5000 ms serverSelectionTimeoutMS for local development and preserves other options', () => {
    const options = getDatabaseConnectionOptions('development');

    expect(options).toEqual({
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 50,
      family: 4,
    });
    expect(options).not.toHaveProperty('connectTimeoutMS');
    expect(options).not.toHaveProperty('tls');
    expect(options).not.toHaveProperty('retryWrites');
    expect(options).not.toHaveProperty('replicaSet');
    expect(options).not.toHaveProperty('directConnection');
  });

  it('preserves 5000 ms serverSelectionTimeoutMS in non-production (test) mode', () => {
    const options = getDatabaseConnectionOptions('test');

    expect(options).toEqual({
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 50,
      family: 4,
    });
  });

  it('uses 15000 ms serverSelectionTimeoutMS for NODE_ENV=production while keeping maxPoolSize and family unchanged', () => {
    const options = getDatabaseConnectionOptions('production');

    expect(options).toEqual({
      serverSelectionTimeoutMS: 15000,
      maxPoolSize: 50,
      family: 4,
    });
  });

  it('connectDatabase passes 5000 ms in development and preserves unchanged options', async () => {
    (env as Record<string, unknown>).nodeEnv = 'development';
    (env as Record<string, unknown>).mongodbUri = 'mongodb://localhost:27017/aurevia_dev';
    mockConnection.name = 'aurevia_dev';

    await connectDatabase();

    expect(mockConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledWith('mongodb://localhost:27017/aurevia_dev', {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 50,
      family: 4,
    });
  });

  it('connectDatabase passes 15000 ms in production and redacts URI credentials in logs', async () => {
    (env as Record<string, unknown>).nodeEnv = 'production';
    (env as Record<string, unknown>).mongodbUri =
      'mongodb+srv://staging_user:super_secret_password@cluster0.1ol8qgj.mongodb.net/aurevia_staging?retryWrites=true&w=majority';
    mockConnection.name = 'aurevia_staging';

    await connectDatabase();

    expect(mockConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledWith(
      expect.stringContaining('cluster0.1ol8qgj.mongodb.net/aurevia_staging'),
      {
        serverSelectionTimeoutMS: 15000,
        maxPoolSize: 50,
        family: 4,
      },
    );

    expect(mockLogger.info).toHaveBeenCalledWith(
      {
        database: 'aurevia_staging',
        host: 'mongodb+srv://***@cluster0.1ol8qgj.mongodb.net/aurevia_staging?retryWrites=true&w=majority',
      },
      'Connected to MongoDB',
    );
    const loggedText = JSON.stringify(mockLogger.info.mock.calls);
    expect(loggedText).not.toContain('staging_user');
    expect(loggedText).not.toContain('super_secret_password');
  });

  it('preserves database-name safety checks against aurevia_dev in production', async () => {
    (env as Record<string, unknown>).nodeEnv = 'production';
    (env as Record<string, unknown>).mongodbUri = 'mongodb://localhost:27017/aurevia_dev';

    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT_1');
    }) as never);

    await expect(connectDatabase()).rejects.toThrow('EXIT_1');
    expect(mockConnect).not.toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(() => validateDatabaseName('aurevia_dev', 'production')).toThrow(
      'Production/staging environment cannot connect to the local development database "aurevia_dev".',
    );
  });
});
