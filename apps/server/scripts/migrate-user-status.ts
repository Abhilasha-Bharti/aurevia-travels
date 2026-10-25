import mongoose from 'mongoose';
import { env, validateEnv } from '../src/config/index.js';
import { User } from '../src/modules/users/user.model.js';
import { UserStatus } from '@aurevia/shared-types';
import { logger } from '../src/core/logger/index.js';

export async function migrateUserStatus(): Promise<void> {
  try {
    validateEnv();
    await mongoose.connect(env.mongodbUri);
    logger.info('Connected to MongoDB for user status migration');

    // Find users where status field is strictly missing
    const result = await User.updateMany(
      { status: { $exists: false } },
      { $set: { status: UserStatus.ACTIVE } }
    );

    logger.info(`Migration complete: ${result.modifiedCount} legacy users updated to ACTIVE status.`);

  } catch (error) {
    logger.error({ err: error }, 'User status migration failed');
    throw error;
  }
}

// Run only if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateUserStatus().then(() => {
    mongoose.connection.close();
    process.exit(0);
  }).catch(() => {
    mongoose.connection.close();
    process.exit(1);
  });
}
