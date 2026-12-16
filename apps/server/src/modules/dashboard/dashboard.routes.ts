import { Router } from 'express';
import { DashboardController } from './dashboard.controller.js';
import { authenticate } from '../../core/middleware/authenticate.js';
import { authorize } from '../../core/middleware/authorize.js';
import { Permission } from '@aurevia/shared-types';

const router = Router();
const controller = new DashboardController();

// Dashboard overview requires DASHBOARD_READ permission (accessible by operational and executive staff, restricted from customers)
router.get(
  '/overview',
  authenticate,
  authorize(Permission.DASHBOARD_READ),
  controller.getOverview
);

export default router;
