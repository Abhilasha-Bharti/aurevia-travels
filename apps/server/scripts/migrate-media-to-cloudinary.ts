/**
 * Aurevia Travels — Media Migration Script
 * Migrates local development media assets to durable Cloudinary storage.
 *
 * Usage:
 *   npx tsx scripts/migrate-media-to-cloudinary.ts [--dry-run] [--rollback <backup-file>]
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import { env, validateEnv } from '../src/config/env.js';
import { Destination } from '../src/modules/destinations/destination.model.js';

interface MigrationBackupItem {
  destinationId: string;
  name: string;
  media: any[];
}

async function run() {
  validateEnv();
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const rollbackIdx = args.indexOf('--rollback');
  const rollbackFile = rollbackIdx !== -1 ? args[rollbackIdx + 1] : null;

  // Database isolation check: prevent accidental execution in production without explicit flag
  if (env.nodeEnv === 'production') {
    const allowProd = process.env.ALLOW_PRODUCTION_MIGRATION === 'true';
    if (!allowProd) {
      console.error('ERROR: Media migration script is locked in production mode.');
      console.error('Set ALLOW_PRODUCTION_MIGRATION=true to proceed after verifying target database and backups.');
      process.exit(1);
    }
    console.log('⚠️ Running media migration in authorized production/staging mode.');
  }

  const sanitizedUri = env.mongodbUri.replace(/:([^:@]+)@/, ':***@');
  console.log(`Connecting to MongoDB (${sanitizedUri})...`);
  await mongoose.connect(env.mongodbUri);
  console.log('✓ Connected to MongoDB');

  // ── Rollback Mode ───────────────────────────────────────────
  if (rollbackFile) {
    console.log(`\nInitiating rollback from backup: ${rollbackFile}`);
    if (!fs.existsSync(rollbackFile)) {
      console.error(`Backup file not found: ${rollbackFile}`);
      process.exit(1);
    }

    const backupData: MigrationBackupItem[] = JSON.parse(
      fs.readFileSync(rollbackFile, 'utf-8'),
    );

    for (const item of backupData) {
      await Destination.findByIdAndUpdate(item.destinationId, {
        $set: { media: item.media },
      });
      console.log(`✓ Rolled back destination: ${item.name} (${item.destinationId})`);
    }

    console.log('\n✅ Rollback completed successfully.');
    await mongoose.disconnect();
    return;
  }

  // ── Migration Mode ──────────────────────────────────────────
  console.log(`\nScanning destinations for local media (Dry Run: ${isDryRun})...`);

  const destinations = await Destination.find({
    'media.0': { $exists: true },
  });

  const eligibleDestinations: any[] = [];
  for (const dest of destinations) {
    const hasLocalMedia = dest.media.some(
      (m: any) =>
        m.url?.startsWith('/uploads/') ||
        m.providerId?.startsWith('local:') ||
        !m.url?.startsWith('http'),
    );
    if (hasLocalMedia) {
      eligibleDestinations.push(dest);
    }
  }

  console.log(`Found ${eligibleDestinations.length} destination(s) with local media.`);
  if (eligibleDestinations.length === 0) {
    console.log('No local media found requiring migration.');
    await mongoose.disconnect();
    return;
  }

  // Check Cloudinary configuration
  const isCloudinaryConfigured = Boolean(
    env.cloudinary.cloudName &&
    env.cloudinary.apiKey &&
    env.cloudinary.apiSecret &&
    !env.cloudinary.apiKey.startsWith('CHANGE_ME'),
  );

  if (!isCloudinaryConfigured && !isDryRun) {
    console.error(
      '❌ Cloudinary is not configured! Please provide CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  if (isCloudinaryConfigured) {
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    });
  }

  // Create backup snapshot before applying modifications
  const backupData: MigrationBackupItem[] = eligibleDestinations.map((d) => ({
    destinationId: d._id.toString(),
    name: d.name,
    media: JSON.parse(JSON.stringify(d.media)),
  }));

  const backupDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const backupPath = path.join(
    backupDir,
    `media-migration-backup-${Date.now()}.json`,
  );
  fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2));
  console.log(`✓ Pre-migration backup snapshot saved to: ${backupPath}`);

  let totalMigrated = 0;
  let totalErrors = 0;

  for (const dest of eligibleDestinations) {
    console.log(`\nProcessing destination: ${dest.name} (${dest._id})`);
    let modified = false;

    for (const media of dest.media) {
      const isLocal =
        media.url?.startsWith('/uploads/') ||
        media.providerId?.startsWith('local:') ||
        !media.url?.startsWith('http');

      if (!isLocal) continue;

      // Locate local file
      const relativePath = media.url.replace(/^\/uploads\//, '');
      const candidatePaths = [
        path.resolve(process.cwd(), 'uploads', relativePath),
        path.resolve(process.cwd(), '..', '..', 'uploads', relativePath),
        path.resolve(process.cwd(), 'apps', 'server', 'uploads', relativePath),
      ];

      const localFilePath = candidatePaths.find((p) => fs.existsSync(p));

      if (!localFilePath) {
        console.warn(`  ⚠️ Local file not found on disk: ${media.url}`);
        totalErrors++;
        continue;
      }

      console.log(`  Found local file: ${localFilePath} (${media.type})`);

      if (isDryRun) {
        console.log(`  [DRY RUN] Would upload to Cloudinary: aurevia/destinations/${dest._id}`);
        totalMigrated++;
        continue;
      }

      try {
        const resourceType: 'image' | 'video' = media.type === 'video' ? 'video' : 'image';
        const uploadResult = await cloudinary.uploader.upload(localFilePath, {
          folder: `aurevia/destinations/${dest._id}`,
          resource_type: resourceType,
        });

        console.log(`  ✓ Uploaded to Cloudinary: ${uploadResult.secure_url}`);
        media.url = uploadResult.secure_url;
        media.providerId = `cloudinary:${resourceType}:${uploadResult.public_id}`;

        if (resourceType === 'video') {
          media.thumbnailUrl = cloudinary.url(uploadResult.public_id, {
            resource_type: 'video',
            format: 'jpg',
            secure: true,
          });
        }

        modified = true;
        totalMigrated++;
      } catch (err: any) {
        console.error(`  ❌ Failed to upload ${localFilePath}:`, err.message);
        totalErrors++;
      }
    }

    if (modified && !isDryRun) {
      await dest.save();
      console.log(`✓ Destination ${dest.name} updated in MongoDB.`);
    }
  }

  console.log(`\n========================================`);
  console.log(`Migration Summary:`);
  console.log(`  Mode: ${isDryRun ? 'Dry Run' : 'Live'}`);
  console.log(`  Assets Migrated: ${totalMigrated}`);
  console.log(`  Errors: ${totalErrors}`);
  console.log(`  Backup: ${backupPath}`);
  console.log(`========================================\n`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Fatal error during migration:', err);
  process.exit(1);
});
