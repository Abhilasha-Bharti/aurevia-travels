import mongoose from 'mongoose';
import { env, validateEnv } from '../src/config/index.js';
import { User } from '../src/modules/users/user.model.js';

async function checkAdmin(): Promise<void> {
  try {
    validateEnv();
    await mongoose.connect(env.mongodbUri);
    const existingAdmin = await User.findOne({ email: 'admin@aurevia.com' });
    
    if (existingAdmin) {
      console.log('ADMIN_EXISTS: true');
    } else {
      console.log('ADMIN_EXISTS: false');
    }
  } catch (error) {
    console.error('Check failed:', error);
  } finally {
    await mongoose.connection.close();
  }
}

checkAdmin();
