import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthResult, SupabaseEnv } from '@supabase/server';
import {
  createAdminClient,
  createContextClient,
  resolveEnv,
  verifyCredentials,
} from '@supabase/server/core';
import type { AppEnvironment } from '../config/env.validation';

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;
type ContextSupabaseClient = ReturnType<typeof createContextClient>;

/**
 * NestJS service wrapping `@supabase/server/core` primitives with `@nestjs/config`.
 */
@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private readonly envOverrides: Partial<SupabaseEnv>;
  private resolvedEnv: SupabaseEnv | null = null;
  private adminClient: AdminSupabaseClient | null = null;

  constructor(private readonly configService: ConfigService<AppEnvironment, true>) {
    this.envOverrides = this.buildEnvOverrides();
  }

  onModuleInit(): void {
    const { data, errorMessage } = this.tryResolveEnv();
    if (!data) {
      this.logger.warn(errorMessage);
      return;
    }

    this.logger.log(`Supabase Server configured for ${data.url}`);
  }

  isConfigured(): boolean {
    return this.getResolvedEnv() !== null;
  }

  getResolvedEnv(): SupabaseEnv | null {
    return this.tryResolveEnv().data;
  }

  private tryResolveEnv():
    { data: SupabaseEnv; errorMessage: null } | { data: null; errorMessage: string } {
    if (this.resolvedEnv) {
      return { data: this.resolvedEnv, errorMessage: null };
    }

    if (!this.envOverrides.url) {
      return {
        data: null,
        errorMessage: 'SUPABASE_URL is not set; Supabase Server client is unconfigured.',
      };
    }

    const { data, error } = resolveEnv(this.envOverrides);
    if (error) {
      return {
        data: null,
        errorMessage: `Supabase Server configuration incomplete: ${error.message}`,
      };
    }

    this.resolvedEnv = data;
    return { data, errorMessage: null };
  }

  /**
   * Returns a cached Supabase admin client (uses `SUPABASE_SECRET_KEY`).
   */
  getAdminClient(): AdminSupabaseClient {
    if (this.adminClient) {
      return this.adminClient;
    }

    if (!this.envOverrides.url || !this.envOverrides.secretKeys?.default) {
      throw new Error(
        'Supabase admin client requires SUPABASE_URL and SUPABASE_SECRET_KEY to be configured.',
      );
    }

    this.adminClient = createAdminClient({ env: this.envOverrides });
    return this.adminClient;
  }

  /**
   * Creates a per-request Supabase client scoped to a user JWT (RLS enforced).
   */
  createUserClient(token: string): ContextSupabaseClient {
    if (!this.envOverrides.url || !this.envOverrides.publishableKeys?.default) {
      throw new Error(
        'Supabase user client requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to be configured.',
      );
    }

    return createContextClient({
      auth: { token },
      env: this.envOverrides,
    });
  }

  /**
   * Verifies a user Bearer JWT against Supabase JWKS.
   */
  async verifyBearerToken(
    token: string,
  ): Promise<{ data: AuthResult; error: null } | { data: null; error: Error }> {
    return verifyCredentials(
      { token, apikey: null },
      {
        auth: 'user',
        env: this.envOverrides,
      },
    );
  }

  private buildEnvOverrides(): Partial<SupabaseEnv> {
    const url = this.configService.get('SUPABASE_URL', { infer: true });
    const publishableKey = this.configService.get('SUPABASE_PUBLISHABLE_KEY', { infer: true });
    const secretKey = this.configService.get('SUPABASE_SECRET_KEY', { infer: true });
    const jwksUrl = this.configService.get('SUPABASE_JWKS_URL', { infer: true });

    const overrides: Partial<SupabaseEnv> = {};
    if (url) {
      overrides.url = url;
    }
    if (publishableKey) {
      overrides.publishableKeys = { default: publishableKey };
    }
    if (secretKey) {
      overrides.secretKeys = { default: secretKey };
    }
    if (jwksUrl) {
      overrides.jwks = new URL(jwksUrl);
    }

    return overrides;
  }
}
