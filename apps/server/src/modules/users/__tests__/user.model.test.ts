import { describe, it, expect } from 'vitest';
import { User } from '../user.model.js';
import { UserRole, UserStatus } from '@aurevia/shared-types';

describe('User Model Schema & Serialization', () => {
  it('should define refreshTokenHash, previousRefreshTokenHash, and refreshTokenRotatedAt as select: false', () => {
    const paths = User.schema.paths;

    expect(paths['refreshToken']).toBeDefined();
    expect(paths['refreshToken'].options.select).toBe(false);

    expect(paths['refreshTokenHash']).toBeDefined();
    expect(paths['refreshTokenHash'].options.select).toBe(false);

    expect(paths['previousRefreshTokenHash']).toBeDefined();
    expect(paths['previousRefreshTokenHash'].options.select).toBe(false);

    expect(paths['refreshTokenRotatedAt']).toBeDefined();
    expect(paths['refreshTokenRotatedAt'].options.select).toBe(false);

    expect(paths['refreshTokenRememberMe']).toBeDefined();
    expect(paths['refreshTokenRememberMe'].options.select).toBe(false);

    expect(paths['adminRefreshTokenHash']).toBeDefined();
    expect(paths['adminRefreshTokenHash'].options.select).toBe(false);

    expect(paths['adminPreviousRefreshTokenHash']).toBeDefined();
    expect(paths['adminPreviousRefreshTokenHash'].options.select).toBe(false);

    expect(paths['adminRefreshTokenRotatedAt']).toBeDefined();
    expect(paths['adminRefreshTokenRotatedAt'].options.select).toBe(false);

    expect(paths['adminRefreshTokenRememberMe']).toBeDefined();
    expect(paths['adminRefreshTokenRememberMe'].options.select).toBe(false);

    expect(paths['tokenVersion']).toBeDefined();
    expect(paths['tokenVersion'].options.select).toBe(false);
    expect(paths['tokenVersion'].options.default).toBe(0);
  });

  it('should exclude all refresh token fields and password from toJSON and toSafeObject serialization', () => {
    const userDoc = new User({
      email: 'test@aurevia.com',
      password: 'SamplePassword123!',
      firstName: 'Test',
      lastName: 'User',
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
      refreshToken: 'legacy-refresh-token',
      refreshTokenHash: 'sha256-current-hash',
      previousRefreshTokenHash: 'sha256-previous-hash',
      refreshTokenRotatedAt: new Date(),
      refreshTokenRememberMe: true,
      adminRefreshTokenHash: 'sha256-admin-current-hash',
      adminPreviousRefreshTokenHash: 'sha256-admin-previous-hash',
      adminRefreshTokenRotatedAt: new Date(),
      adminRefreshTokenRememberMe: false,
      tokenVersion: 2,
      resetToken: 'reset-token-value',
    });

    const json = userDoc.toJSON();

    expect(json.id).toBeDefined();
    expect(json._id).toBeUndefined();
    expect(json.password).toBeUndefined();
    expect(json.refreshToken).toBeUndefined();
    expect(json.refreshTokenHash).toBeUndefined();
    expect(json.previousRefreshTokenHash).toBeUndefined();
    expect(json.refreshTokenRotatedAt).toBeUndefined();
    expect(json.refreshTokenRememberMe).toBeUndefined();
    expect(json.adminRefreshTokenHash).toBeUndefined();
    expect(json.adminPreviousRefreshTokenHash).toBeUndefined();
    expect(json.adminRefreshTokenRotatedAt).toBeUndefined();
    expect(json.adminRefreshTokenRememberMe).toBeUndefined();
    expect(json.tokenVersion).toBeUndefined();
    expect(json.resetToken).toBeUndefined();

    // Verify safe object method
    const safeObj = userDoc.toSafeObject();
    expect(safeObj.password).toBeUndefined();
    expect(safeObj.refreshToken).toBeUndefined();
    expect(safeObj.refreshTokenHash).toBeUndefined();
    expect(safeObj.previousRefreshTokenHash).toBeUndefined();
    expect(safeObj.refreshTokenRotatedAt).toBeUndefined();
    expect(safeObj.refreshTokenRememberMe).toBeUndefined();
    expect(safeObj.adminRefreshTokenHash).toBeUndefined();
    expect(safeObj.adminPreviousRefreshTokenHash).toBeUndefined();
    expect(safeObj.adminRefreshTokenRotatedAt).toBeUndefined();
    expect(safeObj.adminRefreshTokenRememberMe).toBeUndefined();
    expect(safeObj.tokenVersion).toBeUndefined();
  });

  it('should preserve backward compatibility for the existing refreshToken field', () => {
    const userDoc = new User({
      email: 'legacy@aurevia.com',
      password: 'SamplePassword123!',
      firstName: 'Legacy',
      lastName: 'User',
      refreshToken: 'legacy-token-data',
    });

    expect(userDoc.refreshToken).toBe('legacy-token-data');
    expect(userDoc.refreshTokenHash).toBeUndefined();
    expect(userDoc.previousRefreshTokenHash).toBeUndefined();
    expect(userDoc.refreshTokenRotatedAt).toBeUndefined();
  });
});
