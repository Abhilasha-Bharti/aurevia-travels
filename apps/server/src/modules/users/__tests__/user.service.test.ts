import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock models BEFORE importing service ─────
vi.mock('../user.model.js', () => ({
  User: {
    findOne: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    find: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    exec: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

import { User, type IUserDocument } from '../user.model.js';
import { 
  createEmployee, 
  updateEmployee,
  updateEmployeeStatus,
  getEmployees,
  getEmployeeById,
  escapeRegex,
  MAX_EMPLOYEE_SEARCH_LENGTH,
} from '../user.service.js';
import { AuthorizationError, NotFoundError, ValidationError } from '../../../core/errors/index.js';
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

  describe('getEmployees — Search Regex Safety', () => {
    it('escapes regex metacharacters safely in escapeRegex helper', () => {
      expect(escapeRegex('a.b+c*d?^$()|[]\\')).toBe('a\\.b\\+c\\*d\\?\\^\\$\\(\\)\\|\\[\\]\\\\');
    });

    it('escapes special regex characters in search query before passing to MongoDB', async () => {
      vi.mocked((User as any).exec).mockResolvedValueOnce([]);
      vi.mocked(User.countDocuments).mockResolvedValueOnce(0);

      await getEmployees({
        page: 1,
        limit: 20,
        search: 'admin+1.*(test)[a]?',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(User.find).toHaveBeenCalledWith({
        role: { $ne: 'customer' },
        $or: [
          { firstName: { $regex: 'admin\\+1\\.\\*\\(test\\)\\[a\\]\\?', $options: 'i' } },
          { lastName: { $regex: 'admin\\+1\\.\\*\\(test\\)\\[a\\]\\?', $options: 'i' } },
          { email: { $regex: 'admin\\+1\\.\\*\\(test\\)\\[a\\]\\?', $options: 'i' } },
        ],
      });
    });

    it('preserves normal name search behavior', async () => {
      vi.mocked((User as any).exec).mockResolvedValueOnce([]);
      vi.mocked(User.countDocuments).mockResolvedValueOnce(0);

      await getEmployees({
        page: 1,
        limit: 20,
        search: 'Aarav',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(User.find).toHaveBeenCalledWith({
        role: { $ne: 'customer' },
        $or: [
          { firstName: { $regex: 'Aarav', $options: 'i' } },
          { lastName: { $regex: 'Aarav', $options: 'i' } },
          { email: { $regex: 'Aarav', $options: 'i' } },
        ],
      });
    });

    it('omits $or regex filter when search is empty or whitespace-only', async () => {
      vi.mocked((User as any).exec).mockResolvedValue([]);
      vi.mocked(User.countDocuments).mockResolvedValue(0);

      await getEmployees({
        page: 1,
        limit: 20,
        search: '',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      expect(User.find).toHaveBeenLastCalledWith({ role: { $ne: 'customer' } });

      await getEmployees({
        page: 1,
        limit: 20,
        search: '   ',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      expect(User.find).toHaveBeenLastCalledWith({ role: { $ne: 'customer' } });
    });

    it('rejects overly long search strings exceeding MAX_EMPLOYEE_SEARCH_LENGTH', async () => {
      await expect(
        getEmployees({
          page: 1,
          limit: 20,
          search: 'x'.repeat(MAX_EMPLOYEE_SEARCH_LENGTH + 1),
          sortBy: 'createdAt',
          sortOrder: 'desc',
        }),
      ).rejects.toThrow(ValidationError);
      expect(User.find).not.toHaveBeenCalled();
    });

    it('accepts search strings up to MAX_EMPLOYEE_SEARCH_LENGTH', async () => {
      vi.mocked((User as any).exec).mockResolvedValueOnce([]);
      vi.mocked(User.countDocuments).mockResolvedValueOnce(0);

      const maxQuery = 'a'.repeat(MAX_EMPLOYEE_SEARCH_LENGTH);
      await expect(
        getEmployees({
          page: 1,
          limit: 20,
          search: maxQuery,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        }),
      ).resolves.toMatchObject({ data: [] });
    });
  });

  describe('getEmployeeById & update guards — Internal Employee Isolation', () => {
    it('returns internal employee record for valid non-customer user', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        _id: 'emp-1',
        email: 'staff@aurevia.com',
        firstName: 'Asha',
        lastName: 'Rao',
        role: UserRole.MANAGER,
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const employee = await getEmployeeById('emp-1');
      expect(employee).toMatchObject({
        id: 'emp-1',
        email: 'staff@aurevia.com',
        role: UserRole.MANAGER,
      });
    });

    it('rejects customer account lookup in getEmployeeById with NotFoundError', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        _id: 'cust-1',
        email: 'customer@example.com',
        role: UserRole.CUSTOMER,
        status: 'active',
      } as any);

      await expect(getEmployeeById('cust-1')).rejects.toThrow(NotFoundError);
    });

    it('rejects customer account mutation in updateEmployee and updateEmployeeStatus with NotFoundError', async () => {
      vi.mocked(User.findById).mockResolvedValue({
        _id: 'cust-1',
        email: 'customer@example.com',
        role: UserRole.CUSTOMER,
        status: 'active',
      } as any);

      await expect(
        updateEmployee('cust-1', { firstName: 'Hack' }, UserRole.SUPER_ADMIN, 'sa-1'),
      ).rejects.toThrow(NotFoundError);

      await expect(
        updateEmployeeStatus('cust-1', { status: 'inactive' }, UserRole.SUPER_ADMIN, 'sa-1'),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateEmployeeStatus — Session & Reset Token Revocation', () => {
    it.each(['suspended', 'inactive'] as const)(
      'clears all refresh/reset token fields and increments tokenVersion when status changes to %s',
      async (targetStatus) => {
        vi.mocked(User.findById).mockResolvedValueOnce({
          _id: 'emp-1',
          email: 'staff@aurevia.com',
          role: UserRole.MANAGER,
          status: 'active',
        } as unknown as IUserDocument);

        const updatedDoc = {
          _id: { toString: () => 'emp-1' },
          email: 'staff@aurevia.com',
          firstName: 'Asha',
          lastName: 'Rao',
          role: UserRole.MANAGER,
          status: targetStatus,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        vi.mocked(User.findByIdAndUpdate).mockResolvedValueOnce(
          updatedDoc as unknown as IUserDocument,
        );

        const result = await updateEmployeeStatus(
          'emp-1',
          { status: targetStatus },
          UserRole.ADMIN,
          'admin-1',
        );

        expect(result.status).toBe(targetStatus);
        expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
          'emp-1',
          {
            $set: { status: targetStatus },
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
      },
    );

    it('keeps previously revoked sessions and reset tokens unset and bumps tokenVersion on reactivation', async () => {
      vi.mocked(User.findById).mockResolvedValueOnce({
        _id: 'emp-1',
        email: 'staff@aurevia.com',
        role: UserRole.MANAGER,
        status: 'suspended',
      } as unknown as IUserDocument);

      const reactivatedDoc = {
        _id: { toString: () => 'emp-1' },
        email: 'staff@aurevia.com',
        firstName: 'Asha',
        lastName: 'Rao',
        role: UserRole.MANAGER,
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(User.findByIdAndUpdate).mockResolvedValueOnce(
        reactivatedDoc as unknown as IUserDocument,
      );

      const result = await updateEmployeeStatus(
        'emp-1',
        { status: 'active' },
        UserRole.ADMIN,
        'admin-1',
      );

      expect(result.status).toBe('active');
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
        'emp-1',
        expect.objectContaining({
          $set: { status: 'active' },
          $inc: { tokenVersion: 1 },
          $unset: expect.objectContaining({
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
          }),
        }),
        { new: true },
      );
    });
  });
});
