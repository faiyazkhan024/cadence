export type NodeEnv = 'development' | 'production' | 'test';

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

  return {
    NODE_ENV: rawEnv as NodeEnv,
    PORT: port,
    API_PREFIX: apiPrefix,
    CORS_ORIGIN: corsOrigin,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
    SUPABASE_SECRET_KEY: supabaseSecretKey,
    SUPABASE_JWKS_URL: supabaseJwksUrl,
  };
}
