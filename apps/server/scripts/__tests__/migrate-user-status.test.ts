import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/config/index.js', () => ({
  env: { mongodbUri: 'mongodb://mock' },
  validateEnv: vi.fn(),
}));

vi.mock('mongoose', () => ({
  default: {
    connect: vi.fn(),
    connection: { close: vi.fn() },
  },
}));

vi.mock('../../src/modules/users/user.model.js', () => ({
  User: {
    updateMany: vi.fn().mockResolvedValue({ modifiedCount: 3 }),
  },
}));

vi.mock('../../src/core/logger/index.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
}));

import { User } from '../../src/modules/users/user.model.js';
import { migrateUserStatus } from '../migrate-user-status.js';
import { UserStatus } from '@aurevia/shared-types';

describe('Migrate User Status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should update users where status is missing', async () => {
    await migrateUserStatus();
    
    // Verifies it converts missing status -> ACTIVE
    expect(User.updateMany).toHaveBeenCalledWith(
      { status: { $exists: false } },
      { $set: { status: UserStatus.ACTIVE } }
    );
  });
});
