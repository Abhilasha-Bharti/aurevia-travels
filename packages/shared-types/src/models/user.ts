import type { UserRoleType } from '../enums/roles';

/** Core user type — shared across all apps */
export interface IUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

/** Public user profile (safe for client display, no sensitive fields) */
export type UserProfile = Omit<IUser, 'isActive'>;

/** User data returned after authentication */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRoleType;
}
