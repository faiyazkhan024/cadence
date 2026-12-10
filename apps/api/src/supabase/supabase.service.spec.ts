import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnvironment } from '../config/env.validation';
import { SupabaseService } from './supabase.service';

function createMockConfigService(
  values: Partial<AppEnvironment>,
): ConfigService<AppEnvironment, true> {
  return {
    get: jest.fn((key: keyof AppEnvironment) => values[key]),
  } as unknown as ConfigService<AppEnvironment, true>;
}

describe('SupabaseService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('remains unconfigured when SUPABASE_URL is missing', () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const service = new SupabaseService(createMockConfigService({}));

    service.onModuleInit();

    expect(service.isConfigured()).toBe(false);
    expect(service.getResolvedEnv()).toBeNull();
    expect(() => service.getAdminClient()).toThrow('SUPABASE_URL and SUPABASE_SECRET_KEY');
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('resolves env and constructs admin and user clients when configured', () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const service = new SupabaseService(
      createMockConfigService({
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
        SUPABASE_SECRET_KEY: 'sb_secret_test',
        SUPABASE_JWKS_URL: 'https://example.supabase.co/auth/v1/.well-known/jwks.json',
      }),
    );

    service.onModuleInit();

    const env = service.getResolvedEnv();
    expect(service.isConfigured()).toBe(true);
    expect(env?.url).toBe('https://example.supabase.co');
    expect(env?.publishableKeys.default).toBe('sb_publishable_test');
    expect(env?.secretKeys.default).toBe('sb_secret_test');
    expect(service.getAdminClient()).toBeDefined();
    expect(service.createUserClient('test.jwt.token')).toBeDefined();
    expect(logSpy).toHaveBeenCalledTimes(1);
  });
});
