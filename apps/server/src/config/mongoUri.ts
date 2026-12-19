/**
 * Pure MongoDB URI parser with strict credential-encoding and path sanity checks.
 * Never embeds credentials or secrets in thrown error messages.
 */
export interface ParsedMongoUri {
  hosts: string[];
  dbName: string;
}

const VALID_HOST_PORT_REGEX = /^(?:\[[^\]]+\]|[^:]+)(?::(\d+))?$/;

function validatePercentEncodedUserinfo(userinfo: string): void {
  if (!userinfo || !userinfo.includes(':')) {
    if (!userinfo) {
      throw new Error('Invalid MONGODB_URI: empty userinfo before "@".');
    }
  }
  if (/%(?![0-9A-Fa-f]{2})/.test(userinfo)) {
    throw new Error(
      'Invalid MONGODB_URI: malformed percent-encoding in credentials. Encode "%" as "%25" and special characters properly.',
    );
  }
  try {
    decodeURIComponent(userinfo);
  } catch {
    throw new Error('Invalid MONGODB_URI: malformed percent-encoding in credentials.');
  }
}

/**
 * Parse a MongoDB connection URI (`mongodb://` or `mongodb+srv://`) into hosts and database name.
 * Accepts valid URL-encoded credentials (`%40`, `%2F`, `%3F`, `%23`, etc.) and rejects
 * unencoded delimiters, whitespace, or ambiguous multi-segment database paths.
 */
export function parseMongoUri(uri: string): ParsedMongoUri {
  const trimmed = uri.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    throw new Error('Invalid MONGODB_URI format: URI cannot be empty or contain whitespace.');
  }

  const schemeMatch = trimmed.match(/^(mongodb(?:\+srv)?):\/\//i);
  if (!schemeMatch) {
    throw new Error('Invalid MONGODB_URI format: must start with mongodb:// or mongodb+srv://.');
  }

  const rest = trimmed.slice(schemeMatch[0].length);
  const queryIdx = rest.indexOf('?');
  const beforeQuery = queryIdx === -1 ? rest : rest.slice(0, queryIdx);
  const slashIdx = beforeQuery.indexOf('/');

  if (queryIdx !== -1 && rest.slice(queryIdx).includes('@')) {
    throw new Error(
      'Invalid MONGODB_URI: unencoded "?" in credentials or authority. Percent-encode "?" as "%3F".',
    );
  }

  const authoritySection = slashIdx === -1 ? beforeQuery : beforeQuery.slice(0, slashIdx);
  const pathSection = slashIdx === -1 ? '' : beforeQuery.slice(slashIdx + 1);

  const firstAt = authoritySection.indexOf('@');
  const lastAt = authoritySection.lastIndexOf('@');
  if (firstAt !== lastAt) {
    throw new Error(
      'Invalid MONGODB_URI: unencoded "@" in credentials or authority. Percent-encode "@" as "%40".',
    );
  }

  let hostsRaw = authoritySection;
  if (firstAt !== -1) {
    const userinfo = authoritySection.slice(0, firstAt);
    validatePercentEncodedUserinfo(userinfo);
    hostsRaw = authoritySection.slice(firstAt + 1);
  }

  if (!hostsRaw) {
    throw new Error('Invalid MONGODB_URI: missing cluster or host.');
  }

  const rawHosts = hostsRaw.split(',');
  if (rawHosts.some((entry) => !entry.trim())) {
    throw new Error('Invalid MONGODB_URI: empty host entry in connection string.');
  }

  const hosts = rawHosts.map((entry) => {
    const clean = entry.trim();
    const hostMatch = clean.match(VALID_HOST_PORT_REGEX);
    if (!hostMatch) {
      throw new Error('Invalid MONGODB_URI: malformed host or port in authority.');
    }
    if (hostMatch[1]) {
      const port = Number(hostMatch[1]);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('Invalid MONGODB_URI: port number must be between 1 and 65535.');
      }
    }
    return clean.replace(/:\d+$/, '');
  });

  const dbName = pathSection.replace(/\/+$/, '').trim();
  if (dbName && (dbName.includes('/') || dbName.includes('@') || /[\\<>:"|?*$]/.test(dbName))) {
    throw new Error(
      'Invalid MONGODB_URI: malformed database path or unencoded "/" in credentials (encode "/" as "%2F").',
    );
  }

  return { hosts, dbName };
}
