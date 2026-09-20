import pino from 'pino';
import { env } from '../../config/env.js';

/**
 * Structured logger using Pino.
 *
 * - Development: pretty-printed, colorized output
 * - Production: JSON format for log aggregation
 * - Test: silent
 */
export const logger = pino({
  level: env.isTest ? 'silent' : env.logLevel,
  ...(env.isDevelopment && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:HH:MM:ss.l',
        ignore: 'pid,hostname',
      },
    },
  }),
});

/**
 * Create a child logger scoped to a module or request.
 */
export function createChildLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings);
}
