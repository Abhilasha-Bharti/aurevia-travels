import { Router } from 'express';
import { authenticate } from '../../core/middleware/authenticate.js';
import { requireInternalRole } from '../../core/middleware/requireInternalRole.js';
import { authorize } from '../../core/middleware/authorize.js';
import { validate } from '../../core/middleware/validate.js';
import { Permission } from '@aurevia/shared-types';
import * as userController from './user.controller.js';
import { 
  createEmployeeSchema, 
  updateEmployeeSchema, 
  updateEmployeeStatusSchema, 
  employeeQuerySchema 
} from '@aurevia/validation';

const router = Router();

// Protect all user/employee management routes with authentication + internal staff role check
router.use(authenticate, requireInternalRole);

/**
 * @route   GET /api/v1/users
 * @desc    Get all employees/users
 * @access  Private (USERS_READ)
 */
router.get(
  '/',
  authorize(Permission.USERS_READ),
  validate(employeeQuerySchema, 'query'),
  userController.getEmployees
);

/**
 * @route   GET /api/v1/users/:id
 * @desc    Get an employee by ID
 * @access  Private (USERS_READ)
 */
router.get(
  '/:id',
  authorize(Permission.USERS_READ),
  userController.getEmployeeById
);

/**
 * @route   POST /api/v1/users
 * @desc    Create a new employee
 * @access  Private (USERS_CREATE)
 */
router.post(
  '/',
  authorize(Permission.USERS_CREATE),
  validate(createEmployeeSchema),
  userController.createEmployee
);

/**
 * @route   PATCH /api/v1/users/:id
 * @desc    Update an employee
 * @access  Private (USERS_UPDATE)
 */
router.patch(
  '/:id',
  authorize(Permission.USERS_UPDATE),
  validate(updateEmployeeSchema),
  userController.updateEmployee
);

/**
 * @route   PATCH /api/v1/users/:id/status
 * @desc    Update an employee's status
 * @access  Private (USERS_UPDATE)
 */
router.patch(
  '/:id/status',
  authorize(Permission.USERS_UPDATE),
  validate(updateEmployeeStatusSchema),
  userController.updateEmployeeStatus
);

export default router;
