import type { Request, Response, NextFunction } from 'express';
import * as inquiryService from './inquiry.service.js';
import { sendSuccess, sendPaginated } from '../../shared/utils/response.js';
import type { InquiryQueryInput } from '@aurevia/validation';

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

export async function listInquiries(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as InquiryQueryInput;
    const result = await inquiryService.listInquiries(query);
    sendPaginated(res, result.data, result.pagination, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function getInquiryById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params['id'] as string;
    const result = await inquiryService.getInquiryById(id);
    sendSuccess(res, result, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function updateInquiryStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params['id'] as string;
    const actor = req.user!;
    const result = await inquiryService.updateInquiryStatus(id, req.body, actor);
    sendSuccess(res, result, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}
