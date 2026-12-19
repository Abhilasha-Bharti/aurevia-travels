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

/**
 * Connect to MongoDB.
 * Handles connection events, IPv4 preference, database-isolation guards, and graceful shutdown.
 */
export async function connectDatabase(): Promise<void> {
  try {
    const uriDbName = extractDatabaseName(env.mongodbUri);
    validateDatabaseName(uriDbName, env.nodeEnv, env.mongodbDbName);

    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000, // 5s fail-fast for cluster connection issues
      maxPoolSize: 50,                // Bounded connection pool for server workloads
      family: 4,                      // Prefer IPv4 so localhost resolves reliably with IPv4-bound mongod
    });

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
