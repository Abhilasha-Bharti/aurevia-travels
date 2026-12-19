import { z } from 'zod';

const userRoleValues = [
  'super_admin', 'admin', 'manager',
  'sales_executive', 'travel_consultant', 'operations_executive',
  'content_manager', 'finance_manager', 'support_executive',
  'partner_manager', 'analyst', 'viewer',
] as const;

const userStatusValues = ['active', 'invited', 'suspended', 'inactive'] as const;

export const createEmployeeSchema = z.object({
  email: z
    .string()
    .email('Please enter a valid email address')
    .max(255)
    .transform((v) => v.toLowerCase().trim()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must include uppercase, lowercase, and a number',
    ),
  firstName: z.string().min(1, 'First name is required').max(100).trim(),
  lastName: z.string().min(1, 'Last name is required').max(100).trim(),
  phone: z.string().max(20).optional(),
  role: z.enum(userRoleValues, { required_error: 'Role is required' }),
  department: z.string().max(100).trim().optional(),
  designation: z.string().max(100).trim().optional(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z.object({
  firstName: z.string().min(1).max(100).trim().optional(),
  lastName: z.string().min(1).max(100).trim().optional(),
  phone: z.string().max(20).optional(),
  role: z.enum(userRoleValues).optional(),
  department: z.string().max(100).trim().optional(),
  designation: z.string().max(100).trim().optional(),
});

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const updateEmployeeStatusSchema = z.object({
  status: z.enum(userStatusValues),
});

export type UpdateEmployeeStatusInput = z.infer<typeof updateEmployeeStatusSchema>;

export const employeeQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().max(100, 'Search query must not exceed 100 characters').optional(),
  role: z.enum(userRoleValues).optional(),
  status: z.enum(userStatusValues).optional(),
  sortBy: z.enum(['createdAt', 'firstName', 'lastName', 'email', 'lastLogin']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type EmployeeQueryInput = z.infer<typeof employeeQuerySchema>;
