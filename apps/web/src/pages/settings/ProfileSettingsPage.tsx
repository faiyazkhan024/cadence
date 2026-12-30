import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, LogOut } from 'lucide-react';
import { Link } from 'react-router';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { ChangePasswordForm } from '../../components/settings/ChangePasswordForm';
import { ProfileInfoForm } from '../../components/settings/ProfileInfoForm';
import { CadenceLogo } from '../../components/ui/CadenceLogo';
import { ThemeToggleButton } from '../../components/ui/ThemeToggleButton';
import { authApi } from '../../lib/auth-api';
import { useAuthStore } from '../../stores/auth.store';

export interface ProfileSettingsPageProps {
  embedded?: boolean;
}

export function ProfileSettingsPage({ embedded = false }: ProfileSettingsPageProps) {
  const storedUser = useAuthStore((state) => state.user);

  const {
    data: profile,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => authApi.getMe(),
    initialData: storedUser ?? undefined,
  });

  const content = (
    <div className={embedded ? 'mx-auto max-w-2xl py-2' : 'mx-auto max-w-2xl px-4 py-8'}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Profile Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your personal details, avatar preview, and password.
        </p>
      </div>

      <div className="space-y-6">
        {isPending && !profile ? (
          <section
            aria-label="Loading profile"
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-4 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-44 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
            <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          </section>
        ) : isError && !profile ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <AuthErrorBanner
              message={error instanceof Error ? error.message : 'Unable to load profile.'}
            />
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Retry
            </button>
          </div>
        ) : profile ? (
          <ProfileInfoForm profile={profile} />
        ) : null}

        <ChangePasswordForm />
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2.5 text-sm">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-slate-900 transition-opacity hover:opacity-80 dark:text-slate-100"
            >
              <CadenceLogo size="md" />
              <span>Cadence</span>
            </Link>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700">/</span>
            <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
              Profile Settings
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Workspace</span>
            </Link>
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => void authApi.logout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main>{content}</main>
    </div>
  );
}
