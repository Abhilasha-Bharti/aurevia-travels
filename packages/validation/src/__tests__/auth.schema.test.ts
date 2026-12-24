import { describe, it, expect } from 'vitest';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  passwordPolicySchema,
  resetPasswordSchema,
} from '../auth.schema.js';

describe('Auth & Password Recovery Schemas', () => {
  describe('passwordPolicySchema', () => {
    it('accepts strong passwords meeting length and complexity policy', () => {
      expect(passwordPolicySchema.safeParse('StrongPass123!').success).toBe(true);
    });

    it('rejects weak passwords missing length, uppercase, lowercase, or digit', () => {
      for (const weak of ['Short1A', 'alllowercase123', 'ALLUPPERCASE123', 'NoDigitsHere!']) {
        expect(passwordPolicySchema.safeParse(weak).success).toBe(false);
      }
    });
  });

  describe('changePasswordSchema', () => {
    it('accepts valid currentPassword, strong newPassword, and matching confirmation', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'OldPassword123!',
        newPassword: 'NewStrongPassword123!',
        confirmNewPassword: 'NewStrongPassword123!',
      });
      expect(result.success).toBe(true);
    });

    it('accepts omission of confirmNewPassword for server-to-server callers', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'OldPassword123!',
        newPassword: 'NewStrongPassword123!',
      });
      expect(result.success).toBe(true);
    });

    it('rejects reusing the same password as currentPassword', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'SamePassword123!',
        newPassword: 'SamePassword123!',
        confirmNewPassword: 'SamePassword123!',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toMatch(/different from your current password/i);
      }
    });

    it('rejects mismatched confirmNewPassword', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'OldPassword123!',
        newPassword: 'NewStrongPassword123!',
        confirmNewPassword: 'DifferentPassword123!',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toMatch(/do not match/i);
      }
    });
  });

  describe('forgotPasswordSchema & resetPasswordSchema', () => {
    it('normalizes email in forgotPasswordSchema, supports optional portal values, and trims reset token', () => {
      expect(forgotPasswordSchema.parse({ email: '  ADMIN@Aurevia.com ' })).toEqual({
        email: 'admin@aurevia.com',
      });
      expect(
        forgotPasswordSchema.parse({ email: 'guest@aurevia.com', portal: 'client' }),
      ).toEqual({
        email: 'guest@aurevia.com',
        portal: 'client',
      });
      expect(
        forgotPasswordSchema.parse({ email: 'staff@aurevia.com', portal: 'admin' }),
      ).toEqual({
        email: 'staff@aurevia.com',
        portal: 'admin',
      });
      expect(
        forgotPasswordSchema.safeParse({ email: 'guest@aurevia.com', portal: 'https://evil.com' })
          .success,
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({ token: '   ', password: 'NewStrongPassword123!' }).success,
      ).toBe(false);
    });
  });
});
