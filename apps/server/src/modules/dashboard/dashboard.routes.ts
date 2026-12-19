import { Router } from 'express';
import { DashboardController } from './dashboard.controller.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';

const router = Router();
const controller = new DashboardController();

// Dashboard overview requires authentication, an internal staff role, and DASHBOARD_READ permission
router.get(
  '/overview',
  authenticate,
  requireInternalRole,
  authorize(Permission.DASHBOARD_READ),
  controller.getOverview
);

export default router;
