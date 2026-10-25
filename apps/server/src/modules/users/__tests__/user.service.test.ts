import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock models BEFORE importing service ─────
vi.mock('../user.model.js', () => ({
  User: {
    findOne: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    find: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    exec: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

import { User } from '../user.model.js';
import { 
  createEmployee, 
  updateEmployee
} from '../user.service.js';
import { AuthorizationError } from '../../../core/errors/index.js';
import { UserRole } from '@aurevia/shared-types';

describe('User Service - RBAC & Hierarchy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createEmployee', () => {
    it('SUPER_ADMIN can create ADMIN', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null);
      vi.mocked(User.create).mockResolvedValueOnce({
        _id: '1', email: 'admin@aurevia.com', role: UserRole.ADMIN, status: 'active'
      } as any);

      const result = await createEmployee({
        email: 'admin@aurevia.com',
        password: 'Pass',
        firstName: 'A',
        lastName: 'B',
        role: UserRole.ADMIN
      }, UserRole.SUPER_ADMIN);

      expect(result.role).toBe(UserRole.ADMIN);
    });

    it('ADMIN cannot create SUPER_ADMIN', async () => {
      await expect(
        createEmployee({
          email: 'sa@aurevia.com',
          password: 'Pass',
          firstName: 'A',
          lastName: 'B',
          role: UserRole.SUPER_ADMIN
        }, UserRole.ADMIN)
      ).rejects.toThrow(AuthorizationError);
    });

    it('MANAGER cannot create ADMIN', async () => {
      await expect(
        createEmployee({
          email: 'admin@aurevia.com',
          password: 'Pass',
          firstName: 'A',
          lastName: 'B',
          role: UserRole.ADMIN
        }, UserRole.MANAGER)
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('updateEmployee', () => {
    it('ADMIN cannot update SUPER_ADMIN', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        _id: '1',
        role: UserRole.SUPER_ADMIN
      } as any);

      await expect(
        updateEmployee('1', { firstName: 'New' }, UserRole.ADMIN, 'admin-id')
      ).rejects.toThrow(AuthorizationError);
    });

    it('User cannot elevate their own role', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        _id: 'manager-id',
        role: UserRole.MANAGER
      } as any);

      await expect(
        updateEmployee('manager-id', { role: UserRole.ADMIN }, UserRole.MANAGER, 'manager-id')
      ).rejects.toThrow(AuthorizationError);
    });
  });
});
