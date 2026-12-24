import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCountryFindOne,
  mockCountryCreate,
  mockCountryUpdateOne,
  mockRegionFind,
  mockRegionCreate,
  mockRegionUpdateOne,
  mockDestinationCountDocuments,
  mockDestinationFind,
} = vi.hoisted(() => ({
  mockCountryFindOne: vi.fn(),
  mockCountryCreate: vi.fn(),
  mockCountryUpdateOne: vi.fn(),
  mockRegionFind: vi.fn(),
  mockRegionCreate: vi.fn(),
  mockRegionUpdateOne: vi.fn(),
  mockDestinationCountDocuments: vi.fn(),
  mockDestinationFind: vi.fn(),
}));

vi.mock('../../src/config/database.js', () => ({
  connectDatabase: vi.fn(),
  disconnectDatabase: vi.fn(),
  extractDatabaseName: vi.fn(() => 'aurevia_dev'),
}));

vi.mock('../../src/config/index.js', () => ({
  env: { nodeEnv: 'development', mongodbUri: 'mongodb://127.0.0.1:27017/aurevia_dev' },
  validateEnv: vi.fn(),
}));

vi.mock('../../src/modules/destinations/destination.model.js', () => ({
  Country: {
    findOne: mockCountryFindOne,
    create: mockCountryCreate,
    updateOne: mockCountryUpdateOne,
  },
  Region: {
    find: mockRegionFind,
    create: mockRegionCreate,
    updateOne: mockRegionUpdateOne,
  },
  Destination: {
    countDocuments: mockDestinationCountDocuments,
    find: mockDestinationFind,
  },
}));

import {
  INDIA_COUNTRY_REFERENCE,
  INDIA_REGIONS_REFERENCE,
  normalizeGeographyName,
} from '../../src/modules/destinations/data/india-geography.js';
import {
  findMatchingRegion,
  provisionIndiaGeographyData,
  runIndiaGeographyProvisionCli,
  type IndiaGeographyCliDeps,
  type ProvisionIndiaGeographySummary,
} from '../provision-india-geography.js';

const EXPECTED_28_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const EXPECTED_8_UTS = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

describe('India Geography Reference Data & Idempotent Provisioning', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('contains all 28 States and 8 Union Territories with unique codes and slugs', () => {
    expect(INDIA_COUNTRY_REFERENCE.code).toBe('IN');
    expect(INDIA_COUNTRY_REFERENCE.alpha3Code).toBe('IND');
    expect(INDIA_REGIONS_REFERENCE).toHaveLength(36);

    const states = INDIA_REGIONS_REFERENCE.filter((r) => r.type === 'STATE').map((r) => r.name);
    const uts = INDIA_REGIONS_REFERENCE.filter((r) => r.type === 'UNION_TERRITORY').map(
      (r) => r.name,
    );

    expect(states).toEqual(EXPECTED_28_STATES);
    expect(uts).toEqual(EXPECTED_8_UTS);

    const codes = new Set(INDIA_REGIONS_REFERENCE.map((r) => r.code));
    const slugs = new Set(INDIA_REGIONS_REFERENCE.map((r) => r.slug));
    expect(codes.size).toBe(36);
    expect(slugs.size).toBe(36);
  });

  it('matches legacy Jammu & Kashmir punctuation variants cleanly without duplicating', () => {
    const jkSeed = INDIA_REGIONS_REFERENCE.find((r) => r.code === 'IN-JK')!;
    const legacyRecord = {
      _id: '6acf07a1b485177abfb7e8a7',
      name: 'Jammu & Kashmir',
      slug: 'jammu-and-kashmir',
    };

    expect(normalizeGeographyName('Jammu & Kashmir')).toBe('jammu and kashmir');
    expect(findMatchingRegion(jkSeed, [legacyRecord])).toEqual(legacyRecord);
  });

  it('preserves existing Region IDs and Destination references, inserts missing 34 regions, and is idempotent on re-run', async () => {
    const indiaId = '6acf07a1b485177abfb7e8a4';
    const jkId = '6acf07a1b485177abfb7e8a7';
    const ladakhId = '6acf07a1b485177abfb7e8aa';

    const existingRegionsRun1 = [
      {
        _id: jkId,
        name: 'Jammu & Kashmir',
        slug: 'jammu-and-kashmir',
        description: 'Paradise on Earth',
        isActive: true,
      },
      {
        _id: ladakhId,
        name: 'Ladakh',
        slug: 'ladakh',
        description: 'The Land of High Passes',
        isActive: true,
      },
    ];

    mockCountryFindOne.mockResolvedValue({
      _id: indiaId,
      name: 'India',
      code: 'IN',
      slug: 'india',
      isActive: true,
    });

    // Run 1: India already exists (needs alpha3Code + sortOrder), 2 existing regions, 34 missing
    mockRegionFind
      .mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(existingRegionsRun1) })
      .mockReturnValueOnce({
        distinct: vi
          .fn()
          .mockResolvedValueOnce(INDIA_REGIONS_REFERENCE.map((r, i) => `reg-${i}-${r.code}`)),
      });
    mockDestinationCountDocuments.mockResolvedValueOnce(7);
    mockDestinationFind.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValueOnce([
          { region: 'reg-32-IN-JK' },
          { region: 'reg-26-IN-UT' },
        ]),
      }),
    });

    const run1 = await provisionIndiaGeographyData({ dryRun: false, database: 'aurevia_dev' });

    expect(run1.countryAction).toBe('updated');
    expect(run1.regionsCreated).toBe(34);
    expect(run1.regionsUpdated).toBe(2);
    expect(run1.regionsUnchanged).toBe(0);
    expect(run1.orphanedDestinationCount).toBe(0);
    expect(mockCountryUpdateOne).toHaveBeenCalledWith(
      { _id: indiaId },
      { $set: { alpha3Code: 'IND', sortOrder: 1 } },
    );
    expect(mockRegionUpdateOne).toHaveBeenCalledTimes(2);
    expect(mockRegionCreate).toHaveBeenCalledTimes(34);

    // Run 2: all 36 regions already up to date -> 0 created, 0 updated, 36 unchanged
    vi.clearAllMocks();
    mockCountryFindOne.mockResolvedValue({
      _id: indiaId,
      name: 'India',
      code: 'IN',
      alpha3Code: 'IND',
      sortOrder: 1,
      slug: 'india',
      isActive: true,
    });
    const fullPopulatedRegions = INDIA_REGIONS_REFERENCE.map((r, idx) => ({
      _id: r.code === 'IN-JK' ? jkId : r.code === 'IN-LA' ? ladakhId : `reg-${idx}`,
      name: r.name,
      slug: r.slug,
      code: r.code,
      type: r.type,
      sortOrder: r.sortOrder,
      description: r.description,
      isActive: true,
    }));
    mockRegionFind
      .mockReturnValueOnce({ lean: vi.fn().mockResolvedValueOnce(fullPopulatedRegions) })
      .mockReturnValueOnce({
        distinct: vi.fn().mockResolvedValueOnce(fullPopulatedRegions.map((r) => r._id)),
      });
    mockDestinationCountDocuments.mockResolvedValueOnce(7);
    mockDestinationFind.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValueOnce([{ region: jkId }, { region: ladakhId }]),
      }),
    });

    const run2 = await provisionIndiaGeographyData({ dryRun: false, database: 'aurevia_dev' });

    expect(run2.countryAction).toBe('unchanged');
    expect(run2.regionsCreated).toBe(0);
    expect(run2.regionsUpdated).toBe(0);
    expect(run2.regionsUnchanged).toBe(36);
    expect(mockRegionCreate).not.toHaveBeenCalled();
    expect(mockRegionUpdateOne).not.toHaveBeenCalled();
  });

  it('performs zero database mutations in dryRun mode', async () => {
    mockCountryFindOne.mockResolvedValue(null);
    mockRegionFind.mockReturnValueOnce({ distinct: vi.fn().mockResolvedValueOnce([]) });
    mockDestinationCountDocuments.mockResolvedValueOnce(0);
    mockDestinationFind.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValueOnce([]) }),
    });

    const summary = await provisionIndiaGeographyData({ dryRun: true, database: 'aurevia_dev' });

    expect(summary.dryRun).toBe(true);
    expect(summary.countryAction).toBe('created');
    expect(summary.regionsCreated).toBe(36);
    expect(mockCountryCreate).not.toHaveBeenCalled();
    expect(mockRegionCreate).not.toHaveBeenCalled();
    expect(mockRegionUpdateOne).not.toHaveBeenCalled();
  });
});

describe('runIndiaGeographyProvisionCli Safety Gates', () => {
  const originalAllowProvision = process.env.ALLOW_GEOGRAPHY_PROVISION;
  const originalTargetDb = process.env.PROVISION_TARGET_DB;

  function buildCliMocks(overrides: Partial<IndiaGeographyCliDeps> = {}) {
    const order: string[] = [];
    const validateEnvFn = vi.fn(() => {
      order.push('validateEnv');
    });
    const setMongooseOptionFn = vi.fn((key: 'autoIndex' | 'autoCreate', value: boolean) => {
      order.push(`set:${key}=${String(value)}`);
    });
    const connectDatabaseFn = vi.fn(async () => {
      order.push('connect');
    });
    const disconnectDatabaseFn = vi.fn(async () => {
      order.push('disconnect');
    });
    const summary: ProvisionIndiaGeographySummary = {
      dryRun: false,
      database: 'aurevia_staging',
      countryAction: 'created',
      countryId: 'id-1',
      regionsCreated: 36,
      regionsUpdated: 0,
      regionsUnchanged: 0,
      totalReferenceRegions: 36,
      existingDestinationCount: 0,
      orphanedDestinationCount: 0,
    };
    const provisionFn = vi.fn(async (opts: { dryRun?: boolean; database?: string }) => {
      order.push('provision');
      return {
        ...summary,
        dryRun: Boolean(opts.dryRun),
        database: opts.database ?? 'aurevia_staging',
      };
    });

    const deps: IndiaGeographyCliDeps = {
      validateEnvFn,
      extractDatabaseNameFn: vi.fn((uri: string) => {
        const clean = uri.split('?')[0] ?? '';
        const idx = clean.lastIndexOf('/');
        return idx >= 0 ? clean.slice(idx + 1) : '';
      }),
      connectDatabaseFn,
      disconnectDatabaseFn,
      provisionFn,
      setMongooseOptionFn,
      getConnectedDbNameFn: vi.fn(() => 'aurevia_staging'),
      getEnvFn: vi.fn(() => ({
        nodeEnv: 'production',
        mongodbUri: 'mongodb+srv://user:pass@cluster0.1ol8qgj.mongodb.net/aurevia_staging',
      })),
      ...overrides,
    };

    return {
      deps,
      order,
      validateEnvFn,
      setMongooseOptionFn,
      connectDatabaseFn,
      disconnectDatabaseFn,
      provisionFn,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    delete process.env.ALLOW_GEOGRAPHY_PROVISION;
    delete process.env.PROVISION_TARGET_DB;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAllowProvision === undefined) {
      delete process.env.ALLOW_GEOGRAPHY_PROVISION;
    } else {
      process.env.ALLOW_GEOGRAPHY_PROVISION = originalAllowProvision;
    }
    if (originalTargetDb === undefined) {
      delete process.env.PROVISION_TARGET_DB;
    } else {
      process.env.PROVISION_TARGET_DB = originalTargetDb;
    }
  });

  it('1. allows --dry-run without --confirm in both development and production', async () => {
    const devMocks = buildCliMocks({
      getEnvFn: () => ({
        nodeEnv: 'development',
        mongodbUri: 'mongodb://127.0.0.1:27017/aurevia_dev',
      }),
      getConnectedDbNameFn: () => 'aurevia_dev',
    });

    const devSummary = await runIndiaGeographyProvisionCli(['--dry-run'], devMocks.deps);
    expect(devSummary.dryRun).toBe(true);
    expect(devMocks.provisionFn).toHaveBeenCalledWith({ dryRun: true, database: 'aurevia_dev' });
    expect(devMocks.disconnectDatabaseFn).toHaveBeenCalledTimes(1);

    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    const prodMocks = buildCliMocks();
    const prodSummary = await runIndiaGeographyProvisionCli(['--dry-run'], prodMocks.deps);
    expect(prodSummary.dryRun).toBe(true);
    expect(prodMocks.provisionFn).toHaveBeenCalledWith({
      dryRun: true,
      database: 'aurevia_staging',
    });
    expect(prodMocks.disconnectDatabaseFn).toHaveBeenCalledTimes(1);
  });

  it('2. rejects non-dry-run invocation without --confirm in development', async () => {
    process.env.ALLOW_GEOGRAPHY_PROVISION = 'true';
    const mocks = buildCliMocks({
      getEnvFn: () => ({
        nodeEnv: 'development',
        mongodbUri: 'mongodb://127.0.0.1:27017/aurevia_dev',
      }),
    });

    await expect(runIndiaGeographyProvisionCli([], mocks.deps)).rejects.toThrow(/--confirm/);
    expect(mocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mocks.provisionFn).not.toHaveBeenCalled();
  });

  it('3. rejects non-dry-run invocation without --confirm in production', async () => {
    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    const mocks = buildCliMocks();

    await expect(runIndiaGeographyProvisionCli([], mocks.deps)).rejects.toThrow(/--confirm/);
    expect(mocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mocks.provisionFn).not.toHaveBeenCalled();
  });

  it('4. rejects production execution with --confirm when ALLOW_GEOGRAPHY_PROVISION is not "true"', async () => {
    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    const mocks = buildCliMocks();

    await expect(runIndiaGeographyProvisionCli(['--confirm'], mocks.deps)).rejects.toThrow(
      /ALLOW_GEOGRAPHY_PROVISION=true/,
    );
    expect(mocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mocks.provisionFn).not.toHaveBeenCalled();
  });

  it('5. rejects production execution with ALLOW_GEOGRAPHY_PROVISION=true when --confirm is missing', async () => {
    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    process.env.ALLOW_GEOGRAPHY_PROVISION = 'true';
    const mocks = buildCliMocks();

    await expect(runIndiaGeographyProvisionCli([], mocks.deps)).rejects.toThrow(/--confirm/);
    expect(mocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mocks.provisionFn).not.toHaveBeenCalled();
  });

  it('6. rejects production execution when PROVISION_TARGET_DB is missing', async () => {
    process.env.ALLOW_GEOGRAPHY_PROVISION = 'true';
    const mocks = buildCliMocks();

    await expect(runIndiaGeographyProvisionCli(['--confirm'], mocks.deps)).rejects.toThrow(
      /PROVISION_TARGET_DB must be explicitly set to "aurevia_staging"/,
    );
    expect(mocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mocks.provisionFn).not.toHaveBeenCalled();
  });

  it('7. rejects production execution when PROVISION_TARGET_DB is not "aurevia_staging" or mismatches URI DB', async () => {
    process.env.ALLOW_GEOGRAPHY_PROVISION = 'true';
    process.env.PROVISION_TARGET_DB = 'aurevia_production';
    const wrongTargetMocks = buildCliMocks();

    await expect(
      runIndiaGeographyProvisionCli(['--confirm'], wrongTargetMocks.deps),
    ).rejects.toThrow(/PROVISION_TARGET_DB must be explicitly set to "aurevia_staging"/);
    expect(wrongTargetMocks.connectDatabaseFn).not.toHaveBeenCalled();

    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    const mismatchMocks = buildCliMocks({
      getEnvFn: () => ({
        nodeEnv: 'production',
        mongodbUri: 'mongodb+srv://user:pass@cluster0.1ol8qgj.mongodb.net/other_db',
      }),
    });

    await expect(runIndiaGeographyProvisionCli(['--confirm'], mismatchMocks.deps)).rejects.toThrow(
      /Target DB mismatch/,
    );
    expect(mismatchMocks.connectDatabaseFn).not.toHaveBeenCalled();
    expect(mismatchMocks.provisionFn).not.toHaveBeenCalled();
  });

  it('8. passes in production when BOTH --confirm and ALLOW_GEOGRAPHY_PROVISION=true and PROVISION_TARGET_DB=aurevia_staging are provided, disabling autoIndex/autoCreate pre-connect', async () => {
    process.env.ALLOW_GEOGRAPHY_PROVISION = 'true';
    process.env.PROVISION_TARGET_DB = 'aurevia_staging';
    const mocks = buildCliMocks();

    const result = await runIndiaGeographyProvisionCli(['--confirm'], mocks.deps);

    expect(result.dryRun).toBe(false);
    expect(result.database).toBe('aurevia_staging');
    expect(mocks.order).toEqual([
      'validateEnv',
      'set:autoIndex=false',
      'set:autoCreate=false',
      'connect',
      'provision',
      'disconnect',
    ]);
    expect(mocks.provisionFn).toHaveBeenCalledWith({ dryRun: false, database: 'aurevia_staging' });
  });
});
