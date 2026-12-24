import { FilterQuery, SortOrder } from 'mongoose';
import { User, type IUserDocument } from './user.model.js';
import { ConflictError, NotFoundError, AuthorizationError, ValidationError } from '../../core/errors/index.js';
import type { 
  CreateEmployeeInput, 
  UpdateEmployeeInput, 
  UpdateEmployeeStatusInput,
  EmployeeQueryInput
} from '@aurevia/validation';
import { UserRole, UserStatus, type UserRoleType, type UserStatusType } from '@aurevia/shared-types';
import { checkHierarchy } from '../../core/middleware/requireHierarchy.js';

// ─── Helpers ───────────────────────────────────────────────

export const MAX_EMPLOYEE_SEARCH_LENGTH = 100;

/**
 * Escape RegExp metacharacters in user-supplied search strings to prevent
 * invalid regex syntax errors or ReDoS vectors in MongoDB $regex filters.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatEmployeeResponse(user: IUserDocument) {
  return {
    id: user._id.toString(),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    status: user.status,
    department: user.department,
    designation: user.designation,
    avatar: user.avatar,
    lastLogin: user.lastLogin,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

// ─── Service Methods ───────────────────────────────────────

export async function createEmployee(
  data: CreateEmployeeInput,
  currentUserRole: UserRoleType
) {
  // Validate hierarchy
  checkHierarchy(currentUserRole, data.role as UserRoleType);

  const existingUser = await User.findOne({ email: data.email });
  if (existingUser) {
    throw new ConflictError('An account with this email already exists');
  }

  const user = await User.create({
    email: data.email,
    password: data.password,
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    role: data.role,
    status: 'active',
    department: data.department,
    designation: data.designation,
  });

  return formatEmployeeResponse(user);
}

export async function getEmployees(query: EmployeeQueryInput) {
  const { page, limit, search, role, status, sortBy, sortOrder } = query;
  
  const filter: FilterQuery<IUserDocument> = { 
    // Do not return end customers in employee management by default
    // Or we could explicitly filter out customers unless requested
    role: { $ne: 'customer' }
  };

  const trimmedSearch = search?.trim();
  if (trimmedSearch && trimmedSearch.length > MAX_EMPLOYEE_SEARCH_LENGTH) {
    throw new ValidationError(`Search query must not exceed ${MAX_EMPLOYEE_SEARCH_LENGTH} characters`);
  }
  if (trimmedSearch) {
    const escaped = escapeRegex(trimmedSearch);
    filter.$or = [
      { firstName: { $regex: escaped, $options: 'i' } },
      { lastName: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (role) filter.role = role;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 } as Record<string, SortOrder>;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .exec(),
    User.countDocuments(filter),
  ]);

  return {
    data: users.map(formatEmployeeResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  };
}

async function findInternalEmployeeOrThrow(id: string): Promise<IUserDocument> {
  const user = await User.findById(id);
  if (!user || user.role === UserRole.CUSTOMER) {
    throw new NotFoundError('Employee');
  }
  return user;
}

export async function getEmployeeById(id: string) {
  const user = await findInternalEmployeeOrThrow(id);
  return formatEmployeeResponse(user);
}

export async function updateEmployee(
  id: string,
  data: UpdateEmployeeInput,
  currentUserRole: UserRoleType,
  currentUserId: string
) {
  const user = await findInternalEmployeeOrThrow(id);

  // Prevent modifying Super Admin unless you are Super Admin
  if (user.role === 'super_admin' && currentUserRole !== 'super_admin') {
    throw new AuthorizationError('Cannot modify a Super Admin');
  }

  // If role is being changed, check hierarchy for both the current role and the new role
  if (data.role && data.role !== user.role) {
    // Current user must have hierarchy over the user's current role
    checkHierarchy(currentUserRole, user.role);
    // Current user must have hierarchy over the new role
    checkHierarchy(currentUserRole, data.role as UserRoleType);
  } else if (currentUserRole !== 'super_admin' && id !== currentUserId) {
    // If just modifying, must have hierarchy over the user (unless self)
    checkHierarchy(currentUserRole, user.role);
  }

  // Self-modification rules
  if (id === currentUserId && data.role && data.role !== user.role) {
    throw new AuthorizationError('You cannot change your own role');
  }

  Object.assign(user, data);
  await user.save();

  return formatEmployeeResponse(user);
}

export async function updateEmployeeStatus(
  id: string,
  data: UpdateEmployeeStatusInput,
  currentUserRole: UserRoleType,
  currentUserId: string
) {
  if (id === currentUserId) {
    throw new AuthorizationError('You cannot change your own status');
  }

  const user = await findInternalEmployeeOrThrow(id);

  // Prevent modifying Super Admin unless you are Super Admin
  if (user.role === 'super_admin' && currentUserRole !== 'super_admin') {
    throw new AuthorizationError('Cannot modify a Super Admin');
  }

  checkHierarchy(currentUserRole, user.role);

  const nextStatus = data.status as UserStatusType;
  const isNonActiveTarget = nextStatus !== UserStatus.ACTIVE;
  const isStatusChanging = user.status !== nextStatus;

  if (isNonActiveTarget || isStatusChanging) {
    const updatedUser = await User.findByIdAndUpdate(
      id,
      {
        $set: { status: nextStatus },
        // Increment tokenVersion so previously issued access & refresh tokens are immediately rejected,
        // and clear all refresh/reset token fields so reactivation can never restore old sessions.
        $inc: { tokenVersion: 1 },
        $unset: {
          refreshToken: 1,
          refreshTokenHash: 1,
          previousRefreshTokenHash: 1,
          refreshTokenRotatedAt: 1,
          refreshTokenRememberMe: 1,
          adminRefreshTokenHash: 1,
          adminPreviousRefreshTokenHash: 1,
          adminRefreshTokenRotatedAt: 1,
          adminRefreshTokenRememberMe: 1,
          resetToken: 1,
          resetTokenExpiry: 1,
        },
      },
      { new: true },
    );

    if (!updatedUser) {
      throw new NotFoundError('Employee');
    }

    return formatEmployeeResponse(updatedUser);
  }

  return formatEmployeeResponse(user);
}
