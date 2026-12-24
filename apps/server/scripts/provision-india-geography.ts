/**
 * Idempotent India Geography Provisioning Script
 *
 * Ensures Country (India) and all 36 Indian States & Union Territories
 * exist cleanly with ISO 3166-2:IN codes, administrative types, and sort order.
 *
 * Safety Guarantees:
 * - Preserves existing Country and Region `_id`s (matches via code, slug, or normalized name)
 * - Never deletes, drops, or resets Countries, Regions, or Destinations
 * - Never creates tourist Destinations automatically
 * - Disables Mongoose `autoIndex` and `autoCreate` before DB connection
 * - Supports `--dry-run` preview mode without writing to MongoDB
 * - Refuses execution against implicit `test` DB or unconfirmed non-dev targets unless explicitly confirmed
 */

import path from 'path';
import { pathToFileURL } from 'url';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase, extractDatabaseName } from '../src/config/database.js';
import { env, validateEnv } from '../src/config/index.js';
import {
  Country,
  Destination,
  Region,
} from '../src/modules/destinations/destination.model.js';
import {
  INDIA_COUNTRY_REFERENCE,
  INDIA_REGIONS_REFERENCE,
  normalizeGeographyName,
  type RegionReferenceSeed,
} from '../src/modules/destinations/data/india-geography.js';

export interface ProvisionIndiaGeographyOptions {
  dryRun?: boolean;
  targetDb?: string;
  confirmNonDev?: boolean;
}

export interface ProvisionIndiaGeographySummary {
  dryRun: boolean;
  database: string;
  countryAction: 'created' | 'updated' | 'unchanged';
  countryId: string;
  regionsCreated: number;
  regionsUpdated: number;
  regionsUnchanged: number;
  totalReferenceRegions: number;
  existingDestinationCount: number;
  orphanedDestinationCount: number;
}

interface ExistingRegionRecord {
  _id: unknown;
  name: string;
  slug: string;
  code?: string;
  type?: string;
  sortOrder?: number;
  description?: string;
  isActive?: boolean;
}

export function findMatchingRegion(
  seedItem: RegionReferenceSeed,
  existingRegions: readonly ExistingRegionRecord[],
): ExistingRegionRecord | undefined {
  const targetCode = seedItem.code.toUpperCase();
  const aliasCodes = (seedItem.aliasCodes ?? []).map((c) => c.toUpperCase());

  const byCode = existingRegions.find((r) => {
    const code = r.code?.trim().toUpperCase();
    return code === targetCode || (code ? aliasCodes.includes(code) : false);
  });
  if (byCode) return byCode;

  const bySlug = existingRegions.find(
    (r) => r.slug?.trim().toLowerCase() === seedItem.slug.toLowerCase(),
  );
  if (bySlug) return bySlug;

  const normalizedSeedName = normalizeGeographyName(seedItem.name);
  return existingRegions.find(
    (r) => normalizeGeographyName(r.name) === normalizedSeedName,
  );
}

/**
 * Provision India and all 36 States/UTs idempotently against connected Mongoose models.
 */
export async function provisionIndiaGeographyData(
  options: { dryRun?: boolean; database?: string } = {},
): Promise<ProvisionIndiaGeographySummary> {
  const dryRun = Boolean(options.dryRun);
  const database = options.database ?? (mongoose.connection.name || 'unknown');

  let countryDoc = await Country.findOne({
    $or: [{ code: INDIA_COUNTRY_REFERENCE.code }, { slug: INDIA_COUNTRY_REFERENCE.slug }],
  });

  let countryAction: 'created' | 'updated' | 'unchanged' = 'unchanged';
  let countryId: string;

  if (!countryDoc) {
    countryAction = 'created';
    if (dryRun) {
      countryId = 'dry-run-india-id';
    } else {
      countryDoc = await Country.create(INDIA_COUNTRY_REFERENCE);
      countryId = String(countryDoc._id);
    }
  } else {
    countryId = String(countryDoc._id);
    const updates: Record<string, unknown> = {};
    if (countryDoc.alpha3Code !== INDIA_COUNTRY_REFERENCE.alpha3Code) {
      updates.alpha3Code = INDIA_COUNTRY_REFERENCE.alpha3Code;
    }
    if ((countryDoc.sortOrder ?? 0) !== INDIA_COUNTRY_REFERENCE.sortOrder) {
      updates.sortOrder = INDIA_COUNTRY_REFERENCE.sortOrder;
    }
    if (countryDoc.isActive === false) {
      updates.isActive = true;
    }

    if (Object.keys(updates).length > 0) {
      countryAction = 'updated';
      if (!dryRun) {
        await Country.updateOne({ _id: countryDoc._id }, { $set: updates });
      }
    }
  }

  const existingRegions: ExistingRegionRecord[] = countryDoc
    ? await Region.find({ country: countryDoc._id }).lean()
    : [];

  let regionsCreated = 0;
  let regionsUpdated = 0;
  let regionsUnchanged = 0;

  for (const seedItem of INDIA_REGIONS_REFERENCE) {
    const matched = findMatchingRegion(seedItem, existingRegions);

    if (!matched) {
      regionsCreated += 1;
      if (!dryRun && countryDoc) {
        await Region.create({
          name: seedItem.name,
          slug: seedItem.slug,
          country: countryDoc._id,
          code: seedItem.code,
          type: seedItem.type,
          description: seedItem.description,
          sortOrder: seedItem.sortOrder,
          isActive: seedItem.isActive,
        });
      }
      continue;
    }

    const updates: Record<string, unknown> = {};
    if (matched.code?.toUpperCase() !== seedItem.code) {
      updates.code = seedItem.code;
    }
    if (matched.type !== seedItem.type) {
      updates.type = seedItem.type;
    }
    if ((matched.sortOrder ?? 0) !== seedItem.sortOrder) {
      updates.sortOrder = seedItem.sortOrder;
    }
    if (matched.isActive === false) {
      updates.isActive = true;
    }
    if (!matched.description || !matched.description.trim()) {
      updates.description = seedItem.description;
    }

    if (Object.keys(updates).length > 0) {
      regionsUpdated += 1;
      if (!dryRun) {
        await Region.updateOne({ _id: matched._id }, { $set: updates });
      }
    } else {
      regionsUnchanged += 1;
    }
  }

  const [existingDestinationCount, destinationRefs, allRegionIds] = await Promise.all([
    Destination.countDocuments({}),
    Destination.find({ region: { $exists: true, $ne: null } }).select('region').lean(),
    Region.find({}).distinct('_id'),
  ]);

  const validRegionIdSet = new Set(allRegionIds.map((id) => String(id)));
  const orphanedDestinationCount = destinationRefs.filter(
    (d) => d.region && !validRegionIdSet.has(String(d.region)),
  ).length;

  return {
    dryRun,
    database,
    countryAction,
    countryId,
    regionsCreated,
    regionsUpdated,
    regionsUnchanged,
    totalReferenceRegions: INDIA_REGIONS_REFERENCE.length,
    existingDestinationCount,
    orphanedDestinationCount,
  };
}

export interface IndiaGeographyCliDeps {
  validateEnvFn?: () => void;
  extractDatabaseNameFn?: (uri: string) => string;
  connectDatabaseFn?: () => Promise<void>;
  disconnectDatabaseFn?: () => Promise<void>;
  provisionFn?: (options: {
    dryRun?: boolean;
    database?: string;
  }) => Promise<ProvisionIndiaGeographySummary>;
  setMongooseOptionFn?: (key: 'autoIndex' | 'autoCreate', value: boolean) => void;
  getConnectedDbNameFn?: () => string;
  getEnvFn?: () => { nodeEnv: string; mongodbUri: string };
}

export async function runIndiaGeographyProvisionCli(
  args: readonly string[] = process.argv.slice(2),
  deps: IndiaGeographyCliDeps = {},
): Promise<ProvisionIndiaGeographySummary> {
  const {
    validateEnvFn = validateEnv,
    extractDatabaseNameFn = extractDatabaseName,
    connectDatabaseFn = connectDatabase,
    disconnectDatabaseFn = disconnectDatabase,
    provisionFn = provisionIndiaGeographyData,
    setMongooseOptionFn = (key, value) => {
      mongoose.set(key, value);
    },
    getConnectedDbNameFn = () => mongoose.connection.name,
    getEnvFn = () => env,
  } = deps;

  const dryRun = args.includes('--dry-run');
  const hasConfirm = args.includes('--confirm');

  validateEnvFn();

  const currentEnv = getEnvFn();
  const isProductionEnv = currentEnv.nodeEnv === 'production';
  const uriDb = extractDatabaseNameFn(currentEnv.mongodbUri);
  const expectedTargetDb = process.env.PROVISION_TARGET_DB?.trim();

  if (isProductionEnv) {
    if (!expectedTargetDb || expectedTargetDb !== 'aurevia_staging') {
      throw new Error(
        'Refusing staging/production geography operation: PROVISION_TARGET_DB must be explicitly set to "aurevia_staging".',
      );
    }
  }

  if (expectedTargetDb && uriDb !== expectedTargetDb) {
    throw new Error(
      `Target DB mismatch: configured URI database "${uriDb}" does not match PROVISION_TARGET_DB "${expectedTargetDb}".`,
    );
  }

  if (!dryRun) {
    if (!hasConfirm) {
      throw new Error(
        'Refusing to mutate geography without --confirm flag. Pass --dry-run to preview or --confirm to execute.',
      );
    }
    if (isProductionEnv && process.env.ALLOW_GEOGRAPHY_PROVISION !== 'true') {
      throw new Error(
        'Refusing to mutate production/staging geography without ALLOW_GEOGRAPHY_PROVISION=true.',
      );
    }
  }

  setMongooseOptionFn('autoIndex', false);
  setMongooseOptionFn('autoCreate', false);

  await connectDatabaseFn();
  try {
    const connectedDb = getConnectedDbNameFn();
    if (isProductionEnv && connectedDb !== 'aurevia_staging') {
      throw new Error(
        `Connected database mismatch: connected to "${connectedDb}" instead of "aurevia_staging".`,
      );
    }
    if (expectedTargetDb && connectedDb !== expectedTargetDb) {
      throw new Error(
        `Connected database mismatch: connected to "${connectedDb}" instead of PROVISION_TARGET_DB "${expectedTargetDb}".`,
      );
    }

    const summary = await provisionFn({
      dryRun,
      database: connectedDb,
    });
    console.log(JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    await disconnectDatabaseFn();
  }
}

const isMainModule =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMainModule) {
  runIndiaGeographyProvisionCli().catch((err: unknown) => {
    console.error(
      'India geography provisioning failed:',
      err instanceof Error ? err.message : String(err),
    );
    process.exit(1);
  });
}
