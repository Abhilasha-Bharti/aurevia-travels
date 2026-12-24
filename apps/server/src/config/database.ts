import mongoose from 'mongoose';
import { logger } from '../core/logger/index.js';
import { env } from './env.js';
import { parseMongoUri } from './mongoUri.js';

/**
 * Extract the explicit database name from a MongoDB URI, or empty string if absent.
 * Rejects malformed URIs or unencoded credential delimiters without leaking secrets.
 */
export function extractDatabaseName(uri: string): string {
  return parseMongoUri(uri).dbName;
}

/**
 * Validate that the active MongoDB database name matches environment isolation rules.
 * Blocks accidental usage of MongoDB's implicit "test" database outside test suites.
 */
export function validateDatabaseName(
  dbName: string,
  nodeEnv: string,
  expectedDbName?: string,
): void {
  if (nodeEnv === 'test') {
    return;
  }

  if (!dbName || dbName.toLowerCase() === 'test') {
    throw new Error(
      'Invalid MongoDB database selection: refused to connect to implicit "test" database. ' +
        'Specify an explicit database name in MONGODB_URI (e.g. "/aurevia_dev" or "/aurevia_staging").',
    );
  }

  if (expectedDbName && dbName !== expectedDbName) {
    throw new Error(
      `MongoDB database "${dbName}" does not match configured MONGODB_DB_NAME "${expectedDbName}".`,
    );
  }

  if (nodeEnv === 'development') {
    const devTarget = expectedDbName || 'aurevia_dev';
    if (dbName !== devTarget) {
      throw new Error(
        `Development environment must connect to "${devTarget}", refusing connection to "${dbName}".`,
      );
    }
  }

  if (nodeEnv === 'production' && dbName === 'aurevia_dev') {
    throw new Error(
      'Production/staging environment cannot connect to the local development database "aurevia_dev".',
    );
  }
}

const LOCAL_SERVER_SELECTION_TIMEOUT_MS = 5000;
const PRODUCTION_SERVER_SELECTION_TIMEOUT_MS = 15000;

/**
 * Resolve environment-appropriate Mongoose connection options.
 * Preserves 5000 ms fail-fast for local development while allowing 15000 ms
 * for remote staging/production replica-set discovery and TLS handshakes.
 */
export function getDatabaseConnectionOptions(
  nodeEnv: string = env.nodeEnv,
): mongoose.ConnectOptions {
  return {
    serverSelectionTimeoutMS:
      nodeEnv === 'production'
        ? PRODUCTION_SERVER_SELECTION_TIMEOUT_MS
        : LOCAL_SERVER_SELECTION_TIMEOUT_MS,
    maxPoolSize: 50,
    family: 4,
  };
}

/**
 * Connect to MongoDB.
 * Handles connection events, IPv4 preference, database-isolation guards, and graceful shutdown.
 */
export async function connectDatabase(): Promise<void> {
  try {
    const uriDbName = extractDatabaseName(env.mongodbUri);
    validateDatabaseName(uriDbName, env.nodeEnv, env.mongodbDbName);

    await mongoose.connect(env.mongodbUri, getDatabaseConnectionOptions(env.nodeEnv));

    const sanitizedUri = env.mongodbUri.replace(/\/\/[^@]+@/, '//***@');
    const dbName = mongoose.connection.name;
    try {
      validateDatabaseName(dbName, env.nodeEnv, env.mongodbDbName);
    } catch (validationError) {
      await mongoose.disconnect().catch(() => {});
      throw validationError;
    }

    logger.info({ database: dbName, host: sanitizedUri }, 'Connected to MongoDB');
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to connect to MongoDB');
    process.exit(1);
  }

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });
}

/**
 * Gracefully close the database connection.
 */
export async function disconnectDatabase(): Promise<void> {
  await mongoose.connection.close();
  logger.info('MongoDB connection closed');
}
