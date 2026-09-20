import mongoose, { Schema, type Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole, type UserRoleType } from '@aurevia/shared-types';

const BCRYPT_ROUNDS = 12;

// ─── User Document Interface ───────────────────────────────

export interface IUserDocument extends Document {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRoleType;
  isActive: boolean;
  lastLogin?: Date;
  refreshToken?: string;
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
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
    refreshToken: {
      type: String,
      select: false, // Never returned in queries by default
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
