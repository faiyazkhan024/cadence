import { normalizeName, type UserProfile } from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { authApi } from '../../lib/auth-api';
import { profileSchema, type ProfileFormValues } from '../../lib/auth-schemas';
import { applyServerFormErrors } from '../../lib/form-errors';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { FormField } from '../ui/FormField';
import { SuccessPill } from '../ui/SuccessPill';
import { UserAvatar } from '../ui/UserAvatar';
import { textInputClassName } from '../ui/input-styles';

export interface ProfileInfoFormProps {
  profile: UserProfile;
}

export function ProfileInfoForm({ profile }: ProfileInfoFormProps) {
  const queryClient = useQueryClient();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      name: profile.name,
      avatarUrl: profile.avatarUrl ?? '',
    },
  });

  const watchedName = useWatch({ control, name: 'name', defaultValue: profile.name });
  const watchedAvatarUrl = useWatch({
    control,
    name: 'avatarUrl',
    defaultValue: profile.avatarUrl ?? '',
  });

  const handleRemoveAvatar = () => {
    setSuccessMessage(null);
    setValue('avatarUrl', '', { shouldDirty: true, shouldValidate: true });
  };

  const onSubmit = async (values: ProfileFormValues) => {
    setBannerError(null);
    setSuccessMessage(null);

    try {
      const updated = await authApi.updateMe({
        name: normalizeName(values.name),
        avatarUrl: values.avatarUrl.trim() || null,
      });

      queryClient.setQueryData(['users', 'me'], updated);
      reset({
        name: updated.name,
        avatarUrl: updated.avatarUrl ?? '',
      });
      setSuccessMessage('Profile saved');
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['name', 'avatarUrl']);
      setBannerError(topLevelError || null);
    }
  };

  return (
    <section
      aria-labelledby="profile-info-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <h2
        id="profile-info-heading"
        className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
      >
        Profile Information
      </h2>

      <div className="mt-5 flex items-center gap-4">
        <UserAvatar
          name={watchedName || profile.name}
          avatarUrl={watchedAvatarUrl || null}
          size="lg"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {watchedName || profile.name}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
          {watchedAvatarUrl.trim().length > 0 ? (
            <button
              type="button"
              onClick={handleRemoveAvatar}
              disabled={isSubmitting}
              className="mt-1 text-xs font-medium text-slate-500 transition-colors hover:text-rose-600 disabled:opacity-50 dark:text-slate-400 dark:hover:text-rose-400"
            >
              Remove avatar
            </button>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <AuthErrorBanner message={bannerError} />

        <FormField id="profile-name" label="Full name" error={errors.name?.message}>
          <input
            id="profile-name"
            type="text"
            autoComplete="name"
            disabled={isSubmitting}
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? 'profile-name-error' : undefined}
            className={textInputClassName(Boolean(errors.name))}
            {...register('name')}
          />
        </FormField>

        <div>
          <label
            htmlFor="profile-email"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Email
          </label>
          <input
            id="profile-email"
            type="email"
            value={profile.email}
            readOnly
            disabled
            aria-describedby="profile-email-help"
            className="h-10 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
          />
          <p id="profile-email-help" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Account email cannot be changed
          </p>
        </div>

        <FormField id="profile-avatar-url" label="Avatar URL" error={errors.avatarUrl?.message}>
          <input
            id="profile-avatar-url"
            type="url"
            placeholder="https://cdn.example.com/avatars/alice.png"
            disabled={isSubmitting}
            aria-invalid={errors.avatarUrl ? 'true' : undefined}
            aria-describedby={errors.avatarUrl ? 'profile-avatar-url-error' : undefined}
            className={textInputClassName(Boolean(errors.avatarUrl))}
            {...register('avatarUrl')}
          />
        </FormField>

        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <SuccessPill message={successMessage} />
          </div>
          <button
            type="submit"
            disabled={!isDirty || isSubmitting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-indigo-500"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Saving…</span>
              </>
            ) : (
              <span>Save changes</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
