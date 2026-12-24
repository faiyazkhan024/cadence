import type { UserProfile } from '@cadence/shared-types';
import type { User } from '@prisma/client';

export type UserProfileSource = Pick<
  User,
  'id' | 'email' | 'name' | 'avatarUrl' | 'createdAt' | 'updatedAt'
>;

/**
 * Maps a Prisma `User` record to the safe public/authenticated `UserProfile` contract,
 * omitting `passwordHash`.
 */
export function toUserProfile(user: UserProfileSource): UserProfile {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
