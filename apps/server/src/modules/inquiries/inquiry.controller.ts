import type { Request, Response, NextFunction } from 'express';
import * as inquiryService from './inquiry.service.js';
import { sendSuccess } from '../../shared/utils/response.js';

export async function createInquiry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const destinationId = req.params['destinationId'] as string | undefined;
    const payload = {
      ...req.body,
      ...(destinationId && !req.body.destinationId ? { destinationId } : {}),
    };

    const result = await inquiryService.createInquiry(payload);
    sendSuccess(res, result, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}
