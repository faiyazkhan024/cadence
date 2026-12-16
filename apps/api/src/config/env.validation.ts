export type NodeEnv = 'development' | 'production' | 'test';

export const DEV_JWT_ACCESS_SECRET = 'cadence-dev-access-secret-change-in-production';
export const DEV_JWT_REFRESH_SECRET = 'cadence-dev-refresh-secret-change-in-production';

export interface AppEnvironment {
  NODE_ENV: NodeEnv;
  PORT: number;
  API_PREFIX: string;
  CORS_ORIGIN: string;
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_JWKS_URL?: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: number;
  JWT_REFRESH_EXPIRES_IN: number;
  BCRYPT_SALT_ROUNDS: number;
}

const VALID_NODE_ENVS: readonly NodeEnv[] = ['development', 'production', 'test'];

function readOptionalTrimmed(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function validateHttpUrl(name: string, value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error();
    }
  } catch {
    throw new Error(`Invalid ${name}. Expected a valid https:// or http:// URL.`);
  }
  return value;
}

function validatePostgresUrl(name: string, value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  if (!value.startsWith('postgresql://') && !value.startsWith('postgres://')) {
    throw new Error(`Invalid ${name}. Expected a postgresql:// or postgres:// connection URI.`);
  }
  return value;
}

const DURATION_MULTIPLIERS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

/**
 * Parses a duration string (e.g. "15m", "7d", "900") into positive integer seconds.
 */
export function parseDurationToSeconds(name: string, value: string): number {
  const match = /^(\d+)([smhd])?$/i.exec(value.trim());
  if (!match) {
    throw new Error(
      `Invalid ${name} "${value}". Expected positive integer seconds or a duration like 15m, 1h, 7d.`,
    );
  }

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const seconds = unit ? amount * DURATION_MULTIPLIERS[unit] : amount;

  if (!Number.isSafeInteger(seconds) || seconds < 1) {
    throw new Error(`Invalid ${name} "${value}". Duration must be at least 1 second.`);
  }

  return seconds;
}

function resolveJwtSecret(
  name: string,
  rawValue: unknown,
  nodeEnv: NodeEnv,
  devDefault: string,
): string {
  const trimmed = readOptionalTrimmed(rawValue);
  if (nodeEnv === 'production') {
    if (!trimmed || trimmed.length < 32) {
      throw new Error(`${name} must be set to at least 32 characters in production.`);
    }
    return trimmed;
  }

  if (!trimmed) {
    return devDefault;
  }
  if (trimmed.length < 16) {
    throw new Error(`Invalid ${name}. Expected at least 16 characters.`);
  }
  return trimmed;
}

/**
 * Validates and normalizes environment variables loaded by `@nestjs/config`.
 */
export function validateEnv(config: Record<string, unknown>): AppEnvironment {
  const rawEnv = typeof config.NODE_ENV === 'string' ? config.NODE_ENV : 'development';
  if (!VALID_NODE_ENVS.includes(rawEnv as NodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV "${rawEnv}". Expected one of: ${VALID_NODE_ENVS.join(', ')}.`,
    );
  }
  const nodeEnv = rawEnv as NodeEnv;

  const rawPort = config.PORT ?? 3001;
  const port = typeof rawPort === 'number' ? rawPort : Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${String(rawPort)}". Expected an integer between 1 and 65535.`);
  }

  const apiPrefix = readOptionalTrimmed(config.API_PREFIX)?.replace(/^\/+|\/+$/g, '') || 'api/v1';

  const corsOrigin = readOptionalTrimmed(config.CORS_ORIGIN) ?? 'http://localhost:5173';

  const databaseUrl = validatePostgresUrl('DATABASE_URL', readOptionalTrimmed(config.DATABASE_URL));
  const directUrl = validatePostgresUrl('DIRECT_URL', readOptionalTrimmed(config.DIRECT_URL));

  const supabaseUrl = validateHttpUrl('SUPABASE_URL', readOptionalTrimmed(config.SUPABASE_URL));
  const supabasePublishableKey = readOptionalTrimmed(config.SUPABASE_PUBLISHABLE_KEY);
  const supabaseSecretKey = readOptionalTrimmed(config.SUPABASE_SECRET_KEY);
  const supabaseJwksUrl = validateHttpUrl(
    'SUPABASE_JWKS_URL',
    readOptionalTrimmed(config.SUPABASE_JWKS_URL),
  );

  const jwtAccessSecret = resolveJwtSecret(
    'JWT_ACCESS_SECRET',
    config.JWT_ACCESS_SECRET,
    nodeEnv,
    DEV_JWT_ACCESS_SECRET,
  );
  const jwtRefreshSecret = resolveJwtSecret(
    'JWT_REFRESH_SECRET',
    config.JWT_REFRESH_SECRET,
    nodeEnv,
    DEV_JWT_REFRESH_SECRET,
  );

  const jwtAccessExpiresIn = parseDurationToSeconds(
    'JWT_ACCESS_EXPIRES_IN',
    readOptionalTrimmed(config.JWT_ACCESS_EXPIRES_IN) ?? '15m',
  );
  const jwtRefreshExpiresIn = parseDurationToSeconds(
    'JWT_REFRESH_EXPIRES_IN',
    readOptionalTrimmed(config.JWT_REFRESH_EXPIRES_IN) ?? '7d',
  );

  const rawSaltRounds = config.BCRYPT_SALT_ROUNDS ?? 10;
  const bcryptSaltRounds =
    typeof rawSaltRounds === 'number' ? rawSaltRounds : Number(rawSaltRounds);
  if (!Number.isInteger(bcryptSaltRounds) || bcryptSaltRounds < 4 || bcryptSaltRounds > 14) {
    throw new Error(
      `Invalid BCRYPT_SALT_ROUNDS "${String(rawSaltRounds)}". Expected an integer between 4 and 14.`,
    );
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    API_PREFIX: apiPrefix,
    CORS_ORIGIN: corsOrigin,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
    SUPABASE_SECRET_KEY: supabaseSecretKey,
    SUPABASE_JWKS_URL: supabaseJwksUrl,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_ACCESS_EXPIRES_IN: jwtAccessExpiresIn,
    JWT_REFRESH_EXPIRES_IN: jwtRefreshExpiresIn,
    BCRYPT_SALT_ROUNDS: bcryptSaltRounds,
  };
}
