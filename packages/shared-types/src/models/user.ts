import type { UserRoleType, UserStatusType, PermissionType } from '../enums/roles.js';

/** Core user type — shared across all apps */
export interface IUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  status: UserStatusType;
  department?: string;
  designation?: string;
  avatar?: string;
  
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

/** Public user profile (safe for client display, no sensitive fields) */
export type UserProfile = Omit<IUser, 'isActive' | 'status'>;

/** User data returned after authentication — includes permissions for frontend UX */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRoleType;
  status: UserStatusType;
  department?: string;
  designation?: string;
  permissions: readonly PermissionType[];
}

/** Employee listing item */
export interface IEmployee {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  status: UserStatusType;
  department?: string;
  designation?: string;
  avatar?: string;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

/** Create employee DTO */
export type CreateEmployeeDTO = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  department?: string;
  designation?: string;
};

/** Update employee DTO */
export type UpdateEmployeeDTO = Partial<Omit<CreateEmployeeDTO, 'email' | 'password'>>;
