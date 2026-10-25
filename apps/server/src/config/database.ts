import mongoose from 'mongoose';
import { logger } from '../core/logger/index.js';
import { env } from './env.js';

/**
 * Connect to MongoDB.
 * Handles connection events and graceful shutdown.
 */
export async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000, // 5s fail-fast for cluster connection issues
      maxPoolSize: 50,                // Bounded connection pool for server workloads
    });
    const sanitizedUri = env.mongodbUri.replace(/:([^:@]+)@/, ':***@');
    const dbName = mongoose.connection.name;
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
