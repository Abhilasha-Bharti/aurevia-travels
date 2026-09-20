import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';

import { env } from './config/env.js';
import { logger } from './core/logger/index.js';
import { requestId } from './core/middleware/requestId.js';
import { errorHandler } from './core/middleware/errorHandler.js';
import { NotFoundError } from './core/errors/index.js';

// ── Route imports ──────────────────────────────────────────
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';

// ─── Express App ───────────────────────────────────────────

const app = express();

// ── Global middleware (order matters) ──────────────────────

// Request ID — must be first for correlation
app.use(requestId);

// Security headers
app.use(helmet());

// CORS
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  }),
);

// Rate limiting
app.use(
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    },
  }),
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parsing (for refresh tokens)
app.use(cookieParser());

// HTTP request logging
app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => {
        // Don't log health check spam
        return (req as express.Request).url === `/api/${env.apiVersion}/health`;
      },
    },
    customProps: (req) => ({
      requestId: (req as express.Request).requestId,
    }),
  }),
);

// ── API Routes ─────────────────────────────────────────────

const apiPrefix = `/api/${env.apiVersion}`;

app.use(`${apiPrefix}/health`, healthRoutes);
app.use(`${apiPrefix}/auth`, authRoutes);

// ── 404 handler ────────────────────────────────────────────

app.use((_req, _res, next) => {
  next(new NotFoundError('Route'));
});

// ── Global error handler (must be last) ────────────────────

app.use(errorHandler);

export default app;
