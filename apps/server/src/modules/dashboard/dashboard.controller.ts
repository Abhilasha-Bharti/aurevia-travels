import type { Request, Response, NextFunction } from 'express';
import { DashboardService } from './dashboard.service.js';
import { sendSuccess } from '../../shared/utils/response.js';

const dashboardService = new DashboardService();

export class DashboardController {
  async getOverview(_req: Request, res: Response, next: NextFunction) {
    try {
      const overview = await dashboardService.getOverview();
      sendSuccess(res, overview);
    } catch (error) {
      next(error);
    }
  }
}
