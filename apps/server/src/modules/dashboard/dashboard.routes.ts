import { Router } from 'express';
import { DashboardController } from './dashboard.controller.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';

const router = Router();
const controller = new DashboardController();

// Dashboard requires REPORTS_READ permission to prevent customer access
router.get(
  '/overview',
  authenticate,
  authorize(Permission.REPORTS_READ),
  controller.getOverview
);

export default router;
