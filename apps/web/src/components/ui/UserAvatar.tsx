import { isValidAvatarUrl } from '@cadence/shared-types';
import { useState } from 'react';

export interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-lg',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({ name, avatarUrl, size = 'md' }: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmedUrl = avatarUrl?.trim() ?? '';
  const canRenderImage =
    trimmedUrl.length > 0 && isValidAvatarUrl(trimmedUrl) && failedUrl !== trimmedUrl;

  if (canRenderImage) {
    return (
      <img
        src={trimmedUrl}
        alt={`${name} avatar`}
        onError={() => setFailedUrl(trimmedUrl)}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700`}
      />
    );
  }

  return (
    <span
      aria-label={`${name} initials`}
      className={`${SIZE_CLASSES[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-50 font-semibold text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/70`}
    >
      {getInitials(name)}
    </span>
  );
}
