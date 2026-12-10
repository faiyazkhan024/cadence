export type NodeEnv = 'development' | 'production' | 'test';

export interface AppEnvironment {
  NODE_ENV: NodeEnv;
  PORT: number;
  API_PREFIX: string;
  CORS_ORIGIN: string;
}

const VALID_NODE_ENVS: readonly NodeEnv[] = ['development', 'production', 'test'];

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

  const apiPrefix =
    typeof config.API_PREFIX === 'string' && config.API_PREFIX.trim().length > 0
      ? config.API_PREFIX.trim().replace(/^\/+|\/+$/g, '')
      : 'api/v1';

  const corsOrigin =
    typeof config.CORS_ORIGIN === 'string' && config.CORS_ORIGIN.trim().length > 0
      ? config.CORS_ORIGIN.trim()
      : 'http://localhost:5173';

  return {
    NODE_ENV: rawEnv as NodeEnv,
    PORT: port,
    API_PREFIX: apiPrefix,
    CORS_ORIGIN: corsOrigin,
  };
}
