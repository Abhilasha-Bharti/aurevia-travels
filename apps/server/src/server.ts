import { env, validateEnv, connectDatabase, disconnectDatabase } from './config/index.js';
import { logger } from './core/logger/index.js';
import app from './app.js';

async function start(): Promise<void> {
  try {
    // Validate required environment variables
    validateEnv();

    // Connect to database
    await connectDatabase();

    // Start HTTP server
    const server = app.listen(env.port, () => {
      logger.info(
        {
          port: env.port,
          env: env.nodeEnv,
          api: `/api/${env.apiVersion}`,
        },
        `Aurevia server running on port ${env.port}`,
      );
    });

    // ── Graceful shutdown ──────────────────────────────────

    const shutdown = async (signal: string) => {
      logger.info(`${signal} received — shutting down gracefully`);

      server.close(async () => {
        await disconnectDatabase();
        logger.info('Server shut down');
        process.exit(0);
      });

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle unhandled rejections and exceptions
    process.on('unhandledRejection', (reason) => {
      logger.fatal({ err: reason }, 'Unhandled rejection');
      process.exit(1);
    });

    process.on('uncaughtException', (error) => {
      logger.fatal({ err: error }, 'Uncaught exception');
      process.exit(1);
    });
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to start server');
    process.exit(1);
  }
}

start();
