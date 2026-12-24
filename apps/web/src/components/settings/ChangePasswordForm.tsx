import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { authApi } from '../../lib/auth-api';
import { changePasswordSchema, type ChangePasswordFormValues } from '../../lib/auth-schemas';
import { applyServerFormErrors } from '../../lib/form-errors';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { PasswordInput } from '../auth/PasswordInput';
import { PasswordPolicyChecklist } from '../auth/PasswordPolicyChecklist';
import { FormField } from '../ui/FormField';
import { SuccessPill } from '../ui/SuccessPill';

export function ChangePasswordForm() {
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordValue = useWatch({ control, name: 'newPassword', defaultValue: '' });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setBannerError(null);
    setSuccessMessage(null);

    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      reset();
      setSuccessMessage('Password updated');
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, [
        'currentPassword',
        'newPassword',
      ]);
      setBannerError(topLevelError || null);
    }
  };

  return (
    <section
      aria-labelledby="change-password-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <h2
        id="change-password-heading"
        className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
      >
        Change Password
      </h2>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <AuthErrorBanner message={bannerError} />

        <FormField
          id="current-password"
          label="Current password"
          error={errors.currentPassword?.message}
        >
          <PasswordInput
            id="current-password"
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            hasError={Boolean(errors.currentPassword)}
            aria-describedby={errors.currentPassword ? 'current-password-error' : undefined}
            {...register('currentPassword')}
          />
        </FormField>

        <FormField id="new-password" label="New password" error={errors.newPassword?.message}>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            hasError={Boolean(errors.newPassword)}
            aria-describedby={errors.newPassword ? 'new-password-error' : undefined}
            {...register('newPassword')}
          />
          <PasswordPolicyChecklist password={newPasswordValue} />
        </FormField>

        <FormField
          id="confirm-password"
          label="Confirm new password"
          error={errors.confirmPassword?.message}
        >
          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            hasError={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
            {...register('confirmPassword')}
          />
        </FormField>

        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <SuccessPill message={successMessage} />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Updating…</span>
              </>
            ) : (
              <span>Update password</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
