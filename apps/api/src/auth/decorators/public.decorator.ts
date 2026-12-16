import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route handler or controller as publicly accessible when `JwtAuthGuard` is active.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
