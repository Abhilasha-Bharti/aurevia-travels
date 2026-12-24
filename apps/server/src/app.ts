import express, { type Express } from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';

import { env } from './config/env.js';
import { logger } from './core/logger/index.js';
import { requestId } from './core/middleware/requestId.js';
import {
  createScopedGlobalRateLimitMiddleware,
  type ScopedRateLimitOptions,
} from './core/middleware/rateLimiters.js';
import { errorHandler } from './core/middleware/errorHandler.js';
import { NotFoundError } from './core/errors/index.js';

// ── Route imports ──────────────────────────────────────────
import healthRoutes from './modules/health/health.routes.js';
import authRoutes, { createAuthRouter, type AuthRouterRateLimitOptions } from './modules/auth/auth.routes.js';
import destinationRoutes from './modules/destinations/destination.routes.js';
import placeRoutes from './modules/places/place.routes.js';
import hotelRoutes from './modules/hotels/hotel.routes.js';
import roomRoutes from './modules/hotels/room.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import userRoutes from './modules/users/user.routes.js';
import inquiryRoutes from './modules/inquiries/inquiry.routes.js';

export interface CreateAppOptions {
  trustProxy?: number;
  rateLimit?: Omit<ScopedRateLimitOptions, 'apiPrefix'>;
  authRateLimit?: AuthRouterRateLimitOptions;
}

/**
 * Creates a configured Express application with isolated global rate limiting
 * across Client, Admin, Public API, and static upload traffic.
 */
export function createApp(options?: CreateAppOptions): Express {
  const app = express();
  const effectiveTrustProxy = options?.trustProxy ?? env.trustProxy;
  const apiPrefix = `/api/${env.apiVersion}`;

  // Trust only the configured reverse-proxy hop count (e.g. 1 behind Render TLS edge)
  if (effectiveTrustProxy > 0) {
    app.set('trust proxy', effectiveTrustProxy);
  }

  // ── Global middleware (order matters) ──────────────────────

  // Request ID — must be first for correlation
  app.use(requestId);

  // Security headers — allow cross-origin media delivery for local & cloud assets
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // CORS
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Requested-With'],
    }),
  );

  // HTTP request logging (before rate limiting so 429 rejections are logged with requestId)
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => {
          // Don't log health check spam
          return (req as express.Request).url.includes('/health');
        },
      },
      customProps: (req) => ({
        requestId: (req as express.Request).requestId,
      }),
    }),
  );

  // Portal-isolated global rate limiting (runs before body/cookie parsing)
  app.use(
    createScopedGlobalRateLimitMiddleware({
      ...options?.rateLimit,
      apiPrefix,
    }),
  );

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Cookie parsing (for refresh tokens)
  app.use(cookieParser());

  // ── Media Static Serving (Development / Local Provider) ───
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // ── API Routes ─────────────────────────────────────────────

  // Root-level health probe for hosting platforms (Render, AWS ALB, K8s)
  app.use('/health', healthRoutes);
  app.use(`${apiPrefix}/health`, healthRoutes);
  app.use(
    `${apiPrefix}/auth`,
    options?.authRateLimit ? createAuthRouter(options.authRateLimit) : authRoutes,
  );
  app.use(`${apiPrefix}/destinations`, destinationRoutes);
  app.use(`${apiPrefix}/places`, placeRoutes);
  app.use(`${apiPrefix}/hotels`, hotelRoutes);
  app.use(`${apiPrefix}/rooms`, roomRoutes);
  app.use(`${apiPrefix}/dashboard`, dashboardRoutes);
  app.use(`${apiPrefix}/users`, userRoutes);
  app.use(`${apiPrefix}/inquiries`, inquiryRoutes);

  // ── 404 handler ────────────────────────────────────────────

  app.use((_req, _res, next) => {
    next(new NotFoundError('Route'));
  });

  // ── Global error handler (must be last) ────────────────────

  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
