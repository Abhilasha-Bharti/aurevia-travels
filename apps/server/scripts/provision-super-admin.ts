/**
 * Dedicated one-time CLI utility to provision the initial staging Super Admin account.
 *
 * Security guarantees:
 * - Strictly CLI-only (never mounted as an HTTP endpoint or executed on server startup).
 * - Requires explicit staging opt-in, NODE_ENV=production, target DB=aurevia_staging, and exact
 *   approved staging cluster hostname matching every host in MONGODB_URI.
 * - Rejects password environment variables, CLI password arguments, and shared/seed passwords.
 * - Reads passwords exclusively from a masked raw-mode interactive TTY prompt and always restores
 *   terminal settings on success, failure, and Ctrl+C/SIGINT/SIGTERM interruption.
 * - Refuses execution with zero database writes if any super_admin or target email already exists.
 * - Relies on User.create() + userSchema.pre('save') once (12-round bcryptjs); never double-hashes.
 */

import { pathToFileURL } from 'url';
import mongoose from 'mongoose';
import { z } from 'zod';
import { UserRole, UserStatus } from '@aurevia/shared-types';
import {
  env,
  validateEnv,
  connectDatabase,
  disconnectDatabase,
  parseMongoUri,
} from '../src/config/index.js';
import { User } from '../src/modules/users/user.model.js';

export const ALLOWED_STAGING_DB_NAME = 'aurevia_staging';
export const MIN_SUPER_ADMIN_PASSWORD_LENGTH = 12;

const FORBIDDEN_PASSWORD_ENV_KEYS = [
  'BOOTSTRAP_ADMIN_PASSWORD',
  'ADMIN_PASSWORD',
  'SUPER_ADMIN_PASSWORD',
  'INITIAL_ADMIN_PASSWORD',
  'PROVISION_ADMIN_PASSWORD',
  'USER_PASSWORD',
  'PASSWORD',
] as const;

const DISALLOWED_ADMIN_PASSWORD_PATTERNS = [
  /^change_?me/i,
  /^placeholder/i,
  /^your[-_]/i,
  /^example/i,
  /^password/i,
  /^admin/i,
  /^(secret|default|dev[-_]?secret|test[-_]?secret)$/i,
];

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);
const FQDN_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

export interface TtyInputStream {
  isTTY?: boolean;
  isRaw?: boolean;
  setRawMode?: (mode: boolean) => unknown;
  setEncoding?: (encoding: BufferEncoding) => unknown;
  resume: () => unknown;
  pause: () => unknown;
  on: (event: string, listener: (...args: unknown[]) => void) => unknown;
  removeListener: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

export interface TtyOutputStream {
  write: (chunk: string) => unknown;
}

export interface ProcessSignalTarget {
  on: (event: 'SIGINT' | 'SIGTERM', listener: () => void) => unknown;
  removeListener: (event: 'SIGINT' | 'SIGTERM', listener: () => void) => unknown;
}

export interface ProvisioningSummary {
  database: string;
  userId: string;
  email: string;
  role: string;
  status: string;
}

export interface ProvisionSuperAdminDeps {
  argv?: string[];
  envMap?: NodeJS.ProcessEnv;
  runtimeConfig?: {
    nodeEnv: string;
    isProduction: boolean;
    mongodbUri: string;
    mongodbDbName?: string;
  };
  stdin?: TtyInputStream;
  stdout?: TtyOutputStream;
  signalTarget?: ProcessSignalTarget;
  validateEnvFn?: () => void;
  disableAutoWriteOptionsFn?: () => void;
  connectDatabaseFn?: () => Promise<void>;
  disconnectDatabaseFn?: () => Promise<void>;
  getActiveDbNameFn?: () => string;
  getConnectionReadyStateFn?: () => number;
  userModel?: Pick<typeof User, 'exists' | 'create' | 'findById'>;
  readMaskedPasswordFn?: (label: string) => Promise<string>;
  readPlainLineFn?: (label: string) => Promise<string>;
  logFn?: (message: string) => void;
}

const bootstrapAdminSchema = z.object({
  email: z
    .string()
    .email('Please enter a valid email address')
    .max(255, 'Email must be at most 255 characters')
    .transform((val) => val.toLowerCase().trim()),
  firstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(100, 'First name must be at most 100 characters'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(100, 'Last name must be at most 100 characters'),
  designation: z
    .string()
    .trim()
    .max(100, 'Designation must be at most 100 characters')
    .optional(),
  password: z
    .string()
    .min(
      MIN_SUPER_ADMIN_PASSWORD_LENGTH,
      `Initial Super Admin password must be at least ${MIN_SUPER_ADMIN_PASSWORD_LENGTH} characters`,
    )
    .max(128, 'Password must be at most 128 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must include uppercase, lowercase, and a number',
    ),
});

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return LOCAL_HOSTNAMES.has(normalized);
}

/**
 * Reject any CLI arguments that look like credentials or unexpected positional inputs.
 */
export function assertNoPasswordArgs(argv: string[]): void {
  if (argv.length > 0) {
    throw new Error(
      'Refused: CLI flags or positional arguments (including password arguments) are not permitted. ' +
        'Run without arguments and enter the password via masked interactive TTY prompt.',
    );
  }
}

/**
 * Reject any password-bearing environment variables so credentials never come from env.
 */
export function assertNoPasswordEnvVars(envMap: NodeJS.ProcessEnv): void {
  const presentForbidden = FORBIDDEN_PASSWORD_ENV_KEYS.filter((key) => {
    const val = envMap[key];
    return typeof val === 'string' && val.trim().length > 0;
  });

  if (presentForbidden.length > 0) {
    throw new Error(
      `Refused: password environment variables are prohibited (${presentForbidden.join(', ')}). ` +
        'Unset them and use the masked interactive TTY prompt.',
    );
  }
}

/**
 * Ensure raw-mode interactive TTY input is available before doing any work.
 */
export function assertInteractiveTtyAvailable(stdin: TtyInputStream): void {
  if (stdin.isTTY !== true || typeof stdin.setRawMode !== 'function') {
    throw new Error(
      'Refused: secure masked interactive TTY input is unavailable. ' +
        'Cannot provision Super Admin without guaranteed terminal echo suppression.',
    );
  }
}

/**
 * Validate staging opt-in, NODE_ENV, target DB, and exact staging Atlas cluster hostname.
 * Never embeds MONGODB_URI or credentials in thrown errors.
 */
export function validateStagingProvisionTarget(
  envMap: NodeJS.ProcessEnv,
  runtimeConfig: {
    nodeEnv: string;
    isProduction: boolean;
    mongodbUri: string;
    mongodbDbName?: string;
  },
  validateEnvFn: () => void,
): { targetDb: string; allowedHost: string } {
  if (envMap.ALLOW_INITIAL_ADMIN_PROVISION !== 'true') {
    throw new Error(
      'Refused: ALLOW_INITIAL_ADMIN_PROVISION=true is required for one-time staging provisioning.',
    );
  }

  validateEnvFn();

  if (!runtimeConfig.isProduction || runtimeConfig.nodeEnv !== 'production') {
    throw new Error(
      `Refused: NODE_ENV must be "production" for staging provisioning (received "${runtimeConfig.nodeEnv}").`,
    );
  }

  const targetDb = envMap.PROVISION_TARGET_DB?.trim() || '';
  if (targetDb !== ALLOWED_STAGING_DB_NAME) {
    throw new Error(
      `Refused: PROVISION_TARGET_DB must strictly equal "${ALLOWED_STAGING_DB_NAME}".`,
    );
  }

  const allowedHostRaw = envMap.PROVISION_ALLOWED_STAGING_HOST?.trim() || '';
  if (!allowedHostRaw || /[*?/\s:@,]/.test(allowedHostRaw)) {
    throw new Error(
      'Refused: PROVISION_ALLOWED_STAGING_HOST must be an exact single cluster hostname without wildcards, schemes, or ports.',
    );
  }

  const allowedHost = allowedHostRaw.toLowerCase();
  if (isLocalHostname(allowedHost) || !FQDN_REGEX.test(allowedHost)) {
    throw new Error(
      'Refused: PROVISION_ALLOWED_STAGING_HOST must be a valid non-local fully qualified staging cluster hostname.',
    );
  }

  let parsedUri: { hosts: string[]; dbName: string };
  try {
    parsedUri = parseMongoUri(runtimeConfig.mongodbUri);
  } catch {
    throw new Error(
      'Refused: MONGODB_URI failed syntax or credential-encoding validation.',
    );
  }

  if (
    parsedUri.hosts.length === 0 ||
    parsedUri.hosts.some((host) => isLocalHostname(host) || host.toLowerCase() !== allowedHost)
  ) {
    throw new Error(
      `Refused: MONGODB_URI cluster host does not match approved PROVISION_ALLOWED_STAGING_HOST "${allowedHost}".`,
    );
  }

  if (parsedUri.dbName !== ALLOWED_STAGING_DB_NAME) {
    throw new Error(
      `Refused: MONGODB_URI database path must strictly equal "${ALLOWED_STAGING_DB_NAME}".`,
    );
  }

  if (runtimeConfig.mongodbDbName && runtimeConfig.mongodbDbName !== ALLOWED_STAGING_DB_NAME) {
    throw new Error(
      `Refused: MONGODB_DB_NAME must strictly equal "${ALLOWED_STAGING_DB_NAME}".`,
    );
  }

  return { targetDb, allowedHost };
}

/**
 * Validate password strength and forbid placeholder or shared seed passwords.
 */
export function validateAdminPassword(
  password: string,
  envMap: NodeJS.ProcessEnv,
): void {
  const seedPassword = envMap.SEED_DEFAULT_PASSWORD?.trim();
  if (password === 'change-me-locally' || (seedPassword && password === seedPassword)) {
    throw new Error(
      'Refused: initial Super Admin password must not use SEED_DEFAULT_PASSWORD or default local placeholder.',
    );
  }

  if (DISALLOWED_ADMIN_PASSWORD_PATTERNS.some((pattern) => pattern.test(password.trim()))) {
    throw new Error(
      'Refused: initial Super Admin password cannot match a placeholder or trivial pattern.',
    );
  }
}

/**
 * Read a secret line from a raw-mode TTY stream with terminal echo disabled.
 * Always restores prior isRaw state and pauses stdin on success, error, or Ctrl+C/SIGINT/SIGTERM.
 */
export async function readMaskedLineFromTty(
  promptLabel: string,
  stdin: TtyInputStream,
  stdout: TtyOutputStream,
  signalTarget: ProcessSignalTarget = process,
): Promise<string> {
  assertInteractiveTtyAvailable(stdin);

  const wasRaw = Boolean(stdin.isRaw);
  const chars: string[] = [];

  return new Promise<string>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      stdin.removeListener('data', onData);
      signalTarget.removeListener('SIGINT', onSignal);
      signalTarget.removeListener('SIGTERM', onSignal);
      try {
        stdin.setRawMode?.(wasRaw);
      } catch {
        // Best-effort terminal restoration even if stream closed unexpectedly
      }
      try {
        stdin.pause();
      } catch {
        // Ignore pause failures on closed stream
      }
    };

    const failCleanly = (err: Error) => {
      if (settled) return;
      settled = true;
      chars.fill('');
      chars.length = 0;
      cleanup();
      stdout.write('\n');
      reject(err);
    };

    const onSignal = () => {
      failCleanly(new Error('Provisioning aborted due to terminal interrupt signal.'));
    };

    const onData = (chunk: unknown) => {
      const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);

      // Ignore ANSI escape sequences (e.g., arrow keys)
      if (text.startsWith('\u001b')) {
        return;
      }

      for (const ch of text) {
        if (ch === '\u0003') {
          failCleanly(new Error('Provisioning cancelled by operator (Ctrl+C).'));
          return;
        }

        if (ch === '\r' || ch === '\n') {
          if (settled) return;
          settled = true;
          const result = chars.join('');
          chars.fill('');
          chars.length = 0;
          cleanup();
          stdout.write('\n');
          resolve(result);
          return;
        }

        if (ch === '\u007f' || ch === '\b') {
          if (chars.length > 0) {
            chars.pop();
            stdout.write('\b \b');
          }
          continue;
        }

        if (ch.charCodeAt(0) < 0x20) {
          continue;
        }

        chars.push(ch);
        stdout.write('*');
      }
    };

    try {
      stdin.setRawMode?.(true);
      stdin.setEncoding?.('utf8');
      stdin.resume();
      stdout.write(promptLabel);
      stdin.on('data', onData);
      signalTarget.on('SIGINT', onSignal);
      signalTarget.on('SIGTERM', onSignal);
    } catch (err) {
      failCleanly(err instanceof Error ? err : new Error('Failed to initialize TTY input.'));
    }
  });
}

/**
 * Read a standard non-secret single-line input from TTY.
 */
export async function readPlainLineFromTty(
  promptLabel: string,
  stdin: TtyInputStream,
  stdout: TtyOutputStream,
  signalTarget: ProcessSignalTarget = process,
): Promise<string> {
  assertInteractiveTtyAvailable(stdin);
  const chars: string[] = [];

  return new Promise<string>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      stdin.removeListener('data', onData);
      signalTarget.removeListener('SIGINT', onSignal);
      signalTarget.removeListener('SIGTERM', onSignal);
      try {
        stdin.pause();
      } catch {
        // Ignore pause error
      }
    };

    const onSignal = () => {
      if (settled) return;
      settled = true;
      chars.length = 0;
      cleanup();
      stdout.write('\n');
      reject(new Error('Provisioning aborted due to terminal interrupt signal.'));
    };

    const onData = (chunk: unknown) => {
      const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
      for (const ch of text) {
        if (ch === '\u0003') {
          onSignal();
          return;
        }
        if (ch === '\r' || ch === '\n') {
          if (settled) return;
          settled = true;
          const value = chars.join('').trim();
          chars.length = 0;
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }
        chars.push(ch);
      }
    };

    stdin.setEncoding?.('utf8');
    stdin.resume();
    stdout.write(promptLabel);
    stdin.on('data', onData);
    signalTarget.on('SIGINT', onSignal);
    signalTarget.on('SIGTERM', onSignal);
  });
}

/**
 * Disable Mongoose automatic index and collection creation for this one-time CLI process
 * without altering global database.ts, user.model.ts, or server.ts behavior.
 */
export function disableMongooseAutoWriteOptions(
  mongooseInstance: Pick<typeof mongoose, 'set'> = mongoose,
): void {
  mongooseInstance.set('autoIndex', false);
  mongooseInstance.set('autoCreate', false);
}

/**
 * Execute the one-time, fail-closed initial staging Super Admin provisioning workflow.
 */
export async function provisionInitialSuperAdmin(
  deps: ProvisionSuperAdminDeps = {},
): Promise<ProvisioningSummary> {
  const argv = deps.argv ?? process.argv.slice(2);
  const envMap = deps.envMap ?? process.env;
  const runtimeConfig = deps.runtimeConfig ?? {
    nodeEnv: env.nodeEnv,
    isProduction: env.isProduction,
    mongodbUri: env.mongodbUri,
    mongodbDbName: env.mongodbDbName,
  };
  const stdin: TtyInputStream = deps.stdin ?? process.stdin;
  const stdout: TtyOutputStream = deps.stdout ?? process.stdout;
  const signalTarget: ProcessSignalTarget = deps.signalTarget ?? process;
  const validateEnvFn = deps.validateEnvFn ?? validateEnv;
  const disableAutoWriteOptionsFn =
    deps.disableAutoWriteOptionsFn ?? (() => disableMongooseAutoWriteOptions(mongoose));
  const connectDatabaseFn = deps.connectDatabaseFn ?? connectDatabase;
  const disconnectDatabaseFn = deps.disconnectDatabaseFn ?? disconnectDatabase;
  const getActiveDbNameFn = deps.getActiveDbNameFn ?? (() => mongoose.connection.name);
  const getConnectionReadyStateFn =
    deps.getConnectionReadyStateFn ?? (() => mongoose.connection.readyState);
  const userModel = deps.userModel ?? User;
  const logFn = deps.logFn ?? ((msg: string) => console.log(msg));

  const readMasked =
    deps.readMaskedPasswordFn ??
    ((label: string) => readMaskedLineFromTty(label, stdin, stdout, signalTarget));
  const readPlain =
    deps.readPlainLineFn ??
    ((label: string) => readPlainLineFromTty(label, stdin, stdout, signalTarget));

  // 1. Reject CLI password args and env-var passwords before doing anything
  assertNoPasswordArgs(argv);
  assertNoPasswordEnvVars(envMap);

  // 2. Require masked interactive TTY support unless unit-test reader was explicitly injected
  if (!deps.readMaskedPasswordFn) {
    assertInteractiveTtyAvailable(stdin);
  }

  // 3. Enforce opt-in, NODE_ENV=production, target DB, and exact staging cluster FQDN
  const { targetDb } = validateStagingProvisionTarget(envMap, runtimeConfig, validateEnvFn);

  // 4. Collect identity fields + masked password (twice for confirmation)
  const emailRaw = envMap.BOOTSTRAP_ADMIN_EMAIL?.trim() || (await readPlain('Super Admin email: '));
  const firstNameRaw =
    envMap.BOOTSTRAP_ADMIN_FIRST_NAME?.trim() || (await readPlain('Super Admin first name: '));
  const lastNameRaw =
    envMap.BOOTSTRAP_ADMIN_LAST_NAME?.trim() || (await readPlain('Super Admin last name: '));
  const designationRaw = envMap.BOOTSTRAP_ADMIN_DESIGNATION?.trim() || 'Initial Super Admin';

  let passwordInput = '';
  let confirmInput = '';
  let connected = false;

  try {
    passwordInput = await readMasked(
      `Enter initial Super Admin password (min ${MIN_SUPER_ADMIN_PASSWORD_LENGTH} chars): `,
    );
    confirmInput = await readMasked('Confirm initial Super Admin password: ');

    if (passwordInput !== confirmInput) {
      throw new Error('Refused: entered passwords do not match.');
    }
    confirmInput = '';

    validateAdminPassword(passwordInput, envMap);

    const parsed = bootstrapAdminSchema.safeParse({
      email: emailRaw,
      firstName: firstNameRaw,
      lastName: lastNameRaw,
      designation: designationRaw,
      password: passwordInput,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(`Invalid provisioning input (${issue?.path.join('.') || 'field'}): ${issue?.message}`);
    }

    const validated = parsed.data;
    passwordInput = '';

    // 5. Disable Mongoose automatic index/collection DDL for this CLI process BEFORE connecting
    disableAutoWriteOptionsFn();

    // 6. Connect to MongoDB with approved isolation safeguards and verify active DB
    await connectDatabaseFn();
    connected = true;

    const activeDb = getActiveDbNameFn();
    if (activeDb !== targetDb) {
      throw new Error(
        `Refused: active database "${activeDb}" does not match required target "${targetDb}".`,
      );
    }

    // 7. Refuse duplicate super_admin or existing email without writes
    const existingSuperAdmin = await userModel.exists({ role: UserRole.SUPER_ADMIN });
    if (existingSuperAdmin) {
      throw new Error(
        `Aborted: a ${UserRole.SUPER_ADMIN} account already exists in "${targetDb}". No records created or modified.`,
      );
    }

    const existingEmailUser = await userModel.exists({ email: validated.email });
    if (existingEmailUser) {
      throw new Error(
        `Aborted: an account with email "${validated.email}" already exists in "${targetDb}". Existing accounts are never overwritten.`,
      );
    }

    // 8. Create exactly one document via User.create() so pre('save') hashes once (12-round bcryptjs)
    const created = await userModel.create({
      email: validated.email,
      password: validated.password,
      firstName: validated.firstName,
      lastName: validated.lastName,
      designation: validated.designation,
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    });
    validated.password = '';

    // 9. Verify created record without selecting or printing sensitive fields
    const verified = await userModel
      .findById(created._id)
      .select('_id email role status createdAt');

    if (
      !verified ||
      verified.role !== UserRole.SUPER_ADMIN ||
      verified.status !== UserStatus.ACTIVE
    ) {
      throw new Error('Verification failed: created account did not match active super_admin invariants.');
    }

    const summary: ProvisioningSummary = {
      database: activeDb,
      userId: verified._id.toString(),
      email: verified.email,
      role: verified.role,
      status: verified.status,
    };

    logFn(
      `Provisioned initial Super Admin in "${summary.database}" (userId=${summary.userId}, email=${summary.email}, role=${summary.role}, status=${summary.status}).`,
    );

    return summary;
  } finally {
    passwordInput = '';
    confirmInput = '';
    if (connected || getConnectionReadyStateFn() !== 0) {
      await disconnectDatabaseFn().catch(() => {});
    }
  }
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  provisionInitialSuperAdmin()
    .then(() => {
      process.exit(0);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Initial Super Admin provisioning failed.';
      console.error(message);
      process.exit(1);
    });
}
