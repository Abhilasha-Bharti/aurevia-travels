/**
 * Seed script — populates the database with initial development fixtures.
 *
 * Run with: npm run seed -w apps/server
 *
 * This script is idempotent — it skips records that already exist.
 * NEVER mix seed data with production business inventory.
 * Production business data should be managed via Admin UI -> APIs -> DB.
 */

import mongoose from 'mongoose';
import { env, validateEnv } from '../src/config/index.js';
import { User } from '../src/modules/users/user.model.js';
import {
  Country,
  Region,
  Destination,
} from '../src/modules/destinations/destination.model.js';
import { UserRole, UserStatus, DestinationStatus } from '@aurevia/shared-types';

async function seedUsers(defaultPassword: string) {
  console.log('--- Seeding development users ---');
  const devUsers = [
    {
      email: 'superadmin@aurevia.com',
      firstName: 'Super',
      lastName: 'Admin',
      role: UserRole.SUPER_ADMIN,
      designation: 'System Architect',
    },
    {
      email: 'admin@aurevia.com',
      firstName: 'System',
      lastName: 'Admin',
      role: UserRole.ADMIN,
      designation: 'Platform Administrator',
    },
    {
      email: 'manager@aurevia.com',
      firstName: 'General',
      lastName: 'Manager',
      role: UserRole.MANAGER,
      department: 'Operations',
    },
    {
      email: 'sales@aurevia.com',
      firstName: 'Sales',
      lastName: 'Executive',
      role: UserRole.SALES_EXECUTIVE,
      department: 'Sales',
    },
    {
      email: 'operations@aurevia.com',
      firstName: 'Ops',
      lastName: 'Executive',
      role: UserRole.OPERATIONS_EXECUTIVE,
      department: 'Operations',
    },
    {
      email: 'content@aurevia.com',
      firstName: 'Content',
      lastName: 'Manager',
      role: UserRole.CONTENT_MANAGER,
      department: 'Marketing',
    },
    {
      email: 'finance@aurevia.com',
      firstName: 'Finance',
      lastName: 'Manager',
      role: UserRole.FINANCE_MANAGER,
      department: 'Finance',
    },
    {
      email: 'support@aurevia.com',
      firstName: 'Support',
      lastName: 'Executive',
      role: UserRole.SUPPORT_EXECUTIVE,
      department: 'Customer Success',
    },
  ];

  for (const userData of devUsers) {
    const existingUser = await User.findOne({ email: userData.email });
    if (!existingUser) {
      await User.create({
        ...userData,
        password: defaultPassword,
        status: UserStatus.ACTIVE,
      });
      console.log(`✓ User created: ${userData.email} (${userData.role})`);
    } else {
      console.log(`→ User already exists: ${userData.email}, skipping`);
    }
  }
}

async function seedGeographicData() {
  console.log('\n--- Seeding geographic fixtures ---');
  // Country: India
  let india = await Country.findOne({ code: 'IN' });
  if (!india) {
    india = await Country.create({
      name: 'India',
      code: 'IN',
      slug: 'india',
    });
    console.log('✓ Country: India created');
  } else {
    console.log('→ Country: India already exists, skipping');
  }

  // Region: Jammu & Kashmir
  let jk = await Region.findOne({ slug: 'jammu-and-kashmir' });
  if (!jk) {
    jk = await Region.create({
      name: 'Jammu & Kashmir',
      slug: 'jammu-and-kashmir',
      country: india._id,
      description: 'Paradise on Earth — the crown of India',
    });
    console.log('✓ Region: Jammu & Kashmir created');
  } else {
    console.log('→ Region: Jammu & Kashmir already exists, skipping');
  }

  // Region: Ladakh
  let ladakh = await Region.findOne({ slug: 'ladakh' });
  if (!ladakh) {
    ladakh = await Region.create({
      name: 'Ladakh',
      slug: 'ladakh',
      country: india._id,
      description: 'The Land of High Passes — a high-altitude desert',
    });
    console.log('✓ Region: Ladakh created');
  } else {
    console.log('→ Region: Ladakh already exists, skipping');
  }

  // Destinations: Kashmir
  const kashmirDestinations = [
    {
      name: 'Srinagar',
      slug: 'srinagar',
      shortDescription: 'The summer capital of Jammu & Kashmir, famous for Dal Lake and houseboats',
      isFeatured: true,
      altitude: 1585,
      bestTimeToVisit: ['March', 'April', 'May', 'June', 'September', 'October', 'November'],
      tags: ['lake', 'houseboat', 'gardens', 'city', 'culture'],
    },
    {
      name: 'Gulmarg',
      slug: 'gulmarg',
      shortDescription: 'Meadow of Flowers — Asia\'s highest gondola and premier ski resort',
      isFeatured: true,
      altitude: 2650,
      bestTimeToVisit: ['December', 'January', 'February', 'March', 'June', 'July'],
      tags: ['skiing', 'gondola', 'meadow', 'snow', 'adventure'],
    },
    {
      name: 'Pahalgam',
      slug: 'pahalgam',
      shortDescription: 'Valley of Shepherds — gateway to trekking and the Amarnath Yatra',
      isFeatured: true,
      altitude: 2740,
      bestTimeToVisit: ['April', 'May', 'June', 'July', 'August', 'September'],
      tags: ['trekking', 'river', 'valley', 'nature', 'adventure'],
    },
    {
      name: 'Sonmarg',
      slug: 'sonmarg',
      shortDescription: 'Meadow of Gold — glaciers, alpine lakes, and the gateway to Ladakh',
      altitude: 2800,
      bestTimeToVisit: ['May', 'June', 'July', 'August', 'September'],
      tags: ['glacier', 'lake', 'meadow', 'trekking'],
    },
  ];

  for (const dest of kashmirDestinations) {
    const existing = await Destination.findOne({ slug: dest.slug });
    if (!existing) {
      await Destination.create({ ...dest, region: jk._id, status: DestinationStatus.PUBLISHED });
      console.log(`✓ Destination: ${dest.name} created`);
    } else {
      console.log(`→ Destination: ${dest.name} already exists, skipping`);
    }
  }

  // Destinations: Ladakh
  const ladakhDestinations = [
    {
      name: 'Leh',
      slug: 'leh',
      shortDescription: 'The capital of Ladakh — monasteries, markets, and mountain passes',
      isFeatured: true,
      altitude: 3500,
      bestTimeToVisit: ['June', 'July', 'August', 'September'],
      tags: ['monastery', 'culture', 'mountains', 'city', 'adventure'],
    },
    {
      name: 'Nubra Valley',
      slug: 'nubra-valley',
      shortDescription: 'The Valley of Flowers of Ladakh — sand dunes, camels, and monasteries',
      altitude: 3048,
      bestTimeToVisit: ['June', 'July', 'August', 'September'],
      tags: ['valley', 'desert', 'monastery', 'adventure'],
    },
    {
      name: 'Pangong Lake',
      slug: 'pangong-lake',
      shortDescription: 'One of the highest saltwater lakes in the world — stunning blue waters',
      isFeatured: true,
      altitude: 4350,
      bestTimeToVisit: ['June', 'July', 'August', 'September'],
      tags: ['lake', 'landscape', 'photography', 'camping'],
    },
  ];

  for (const dest of ladakhDestinations) {
    const existing = await Destination.findOne({ slug: dest.slug });
    if (!existing) {
      await Destination.create({ ...dest, region: ladakh._id, status: DestinationStatus.PUBLISHED });
      console.log(`✓ Destination: ${dest.name} created`);
    } else {
      console.log(`→ Destination: ${dest.name} already exists, skipping`);
    }
  }
}

async function main(): Promise<void> {
  // Production guard: strictly disabled in production unless authorized staging environment
  if (env.nodeEnv === 'production') {
    const allowStaging = process.env.ALLOW_STAGING_SEED === 'true';
    const isExplicitlyStaging = env.mongodbUri.includes('staging') || env.mongodbUri.includes('dev');
    if (!allowStaging || !isExplicitlyStaging) {
      console.error('ERROR: Seed script is strictly disabled in production.');
      console.error('To seed a staging database, set ALLOW_STAGING_SEED=true and verify MONGODB_URI points to a staging database.');
      process.exit(1);
    }
    console.log('⚠️ Running seed script in authorized staging mode against:', env.mongodbUri.replace(/:([^:@]+)@/, ':***@'));
  }

  const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
  if (!seedPassword || seedPassword === 'change-me-locally') {
    console.error('ERROR: SEED_DEFAULT_PASSWORD environment variable is missing or using default value.');
    console.error('Please set it in apps/server/.env before running the seed script.');
    process.exit(1);
  }

  try {
    validateEnv();
    await mongoose.connect(env.mongodbUri);
    console.log('Connected to MongoDB for seeding');

    await seedUsers(seedPassword);
    await seedGeographicData();

    console.log('\n✅ Seed complete');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log('MongoDB connection closed.');
    }
  }
}

main();
