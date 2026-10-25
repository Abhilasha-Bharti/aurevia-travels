import { FilterQuery, SortOrder } from 'mongoose';
import { User, type IUserDocument } from './user.model.js';
import { ConflictError, NotFoundError, AuthorizationError } from '../../core/errors/index.js';
import type { 
  CreateEmployeeInput, 
  UpdateEmployeeInput, 
  UpdateEmployeeStatusInput,
  EmployeeQueryInput
} from '@aurevia/validation';
import type { UserRoleType, UserStatusType } from '@aurevia/shared-types';
import { checkHierarchy } from '../../core/middleware/requireHierarchy.js';

// ─── Helpers ───────────────────────────────────────────────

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

  if (search) {
    filter.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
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

export async function getEmployeeById(id: string) {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError('Employee');
  }
  return formatEmployeeResponse(user);
}

export async function updateEmployee(
  id: string,
  data: UpdateEmployeeInput,
  currentUserRole: UserRoleType,
  currentUserId: string
) {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError('Employee');
  }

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

  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError('Employee');
  }

  // Prevent modifying Super Admin unless you are Super Admin
  if (user.role === 'super_admin' && currentUserRole !== 'super_admin') {
    throw new AuthorizationError('Cannot modify a Super Admin');
  }

  checkHierarchy(currentUserRole, user.role);

  user.status = data.status as UserStatusType;
  
  
  await user.save();

  return formatEmployeeResponse(user);
}
