import type { Request, Response, NextFunction } from 'express';
import * as userService from './user.service.js';
import { sendSuccess, sendPaginated } from '../../shared/utils/response.js';
import type { UserRoleType } from '@aurevia/shared-types';

export async function createEmployee(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const currentUserRole = req.user!.role as UserRoleType;
    const employee = await userService.createEmployee(req.body, currentUserRole);
    sendSuccess(res, employee, 201, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function getEmployees(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Validated query is in req.query via validate schema MW
    const result = await userService.getEmployees(req.query as any);
    sendPaginated(res, result.data, result.pagination, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function getEmployeeById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const employee = await userService.getEmployeeById(req.params.id as string);
    sendSuccess(res, employee, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function updateEmployee(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const currentUserRole = req.user!.role as UserRoleType;
    const currentUserId = req.user!.id;
    const employee = await userService.updateEmployee(
      req.params.id as string,
      req.body,
      currentUserRole,
      currentUserId
    );
    sendSuccess(res, employee, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}

export async function updateEmployeeStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const currentUserRole = req.user!.role as UserRoleType;
    const currentUserId = req.user!.id;
    const employee = await userService.updateEmployeeStatus(
      req.params.id as string,
      req.body,
      currentUserRole,
      currentUserId
    );
    sendSuccess(res, employee, 200, req.requestId);
  } catch (error) {
    next(error);
  }
}
