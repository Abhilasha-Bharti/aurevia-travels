import { Router } from 'express';
import mongoose from 'mongoose';
import { sendSuccess } from '../../shared/utils/response.js';

const router = Router();

/**
 * @route   GET /api/v1/health
 * @desc    Health check endpoint
 * @access  Public
 */
router.get('/', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const isConnected = dbState === 1;
  const isTest = process.env.NODE_ENV === 'test';
  const dbStatus =
    dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';

  // In production / staging, return 503 if database is not connected so load balancers don't route traffic
  if (!isConnected && !isTest) {
    return res.status(503).json({
      success: false,
      data: {
        status: 'error',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: dbStatus,
        environment: process.env.NODE_ENV || 'development',
      },
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database is not connected',
      },
      meta: {
        requestId: req.requestId,
        timestamp: new Date().toISOString(),
      },
    });
  }

  sendSuccess(
    res,
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: dbStatus,
      environment: process.env.NODE_ENV || 'development',
    },
    200,
    req.requestId,
  );
});

export default router;
