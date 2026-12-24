import mongoose, { Schema, type Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole, type UserRoleType, UserStatus, type UserStatusType } from '@aurevia/shared-types';

const BCRYPT_ROUNDS = 12;

// ─── User Document Interface ───────────────────────────────

export interface IUserDocument extends Document {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  status: UserStatusType;
  department?: string;
  designation?: string;
  avatar?: string;
  
  lastLogin?: Date;
  refreshToken?: string;
  refreshTokenHash?: string;
  previousRefreshTokenHash?: string;
  refreshTokenRotatedAt?: Date;
  refreshTokenRememberMe?: boolean;
  adminRefreshTokenHash?: string;
  adminPreviousRefreshTokenHash?: string;
  adminRefreshTokenRotatedAt?: Date;
  adminRefreshTokenRememberMe?: boolean;
  tokenVersion?: number;
  resetToken?: string;
  resetTokenExpiry?: Date;
  createdAt: Date;
  updatedAt: Date;

  /** Compare a plain-text password against the stored hash */
  comparePassword(candidate: string): Promise<boolean>;

  /** Return user data safe for API responses (no password/refreshToken) */
  toSafeObject(): Record<string, unknown>;
}

// ─── Schema ────────────────────────────────────────────────

const userSchema = new Schema<IUserDocument>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false, // Never returned in queries by default
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: 100,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: 100,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.CUSTOMER,
    },
    status: {
      type: String,
      enum: Object.values(UserStatus),
      default: UserStatus.ACTIVE,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    avatar: {
      type: String,
    },
    lastLogin: {
      type: Date,
    },
    refreshToken: {
      type: String,
      select: false, // Never returned in queries by default
    },
    refreshTokenHash: {
      type: String,
      select: false,
    },
    previousRefreshTokenHash: {
      type: String,
      select: false,
    },
    refreshTokenRotatedAt: {
      type: Date,
      select: false,
    },
    refreshTokenRememberMe: {
      type: Boolean,
      select: false,
    },
    adminRefreshTokenHash: {
      type: String,
      select: false,
    },
    adminPreviousRefreshTokenHash: {
      type: String,
      select: false,
    },
    adminRefreshTokenRotatedAt: {
      type: Date,
      select: false,
    },
    adminRefreshTokenRememberMe: {
      type: Boolean,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    resetToken: {
      type: String,
      select: false,
    },
    resetTokenExpiry: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.refreshToken;
        delete ret.refreshTokenHash;
        delete ret.previousRefreshTokenHash;
        delete ret.refreshTokenRotatedAt;
        delete ret.refreshTokenRememberMe;
        delete ret.adminRefreshTokenHash;
        delete ret.adminPreviousRefreshTokenHash;
        delete ret.adminRefreshTokenRotatedAt;
        delete ret.adminRefreshTokenRememberMe;
        delete ret.tokenVersion;
        delete ret.resetToken;
        delete ret.resetTokenExpiry;
        return ret;
      },
    },
  },
);

// ─── Indexes ───────────────────────────────────────────────

// Note: email index is defined in the schema field (unique: true)
userSchema.index({ role: 1 });

// ─── Pre-save: hash password ───────────────────────────────

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// ─── Methods ───────────────────────────────────────────────

userSchema.methods.comparePassword = async function (
  candidate: string,
): Promise<boolean> {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeObject = function (): Record<string, unknown> {
  const obj = this.toJSON();
  return obj;
};

// ─── Model ─────────────────────────────────────────────────

export const User = mongoose.model<IUserDocument>('User', userSchema);
