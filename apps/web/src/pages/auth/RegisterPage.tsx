import { normalizeEmail, normalizeName } from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { PasswordPolicyChecklist } from '../../components/auth/PasswordPolicyChecklist';
import { FormField } from '../../components/ui/FormField';
import { textInputClassName } from '../../components/ui/input-styles';
import { authApi } from '../../lib/auth-api';
import { registerSchema, type RegisterFormValues } from '../../lib/auth-schemas';
import { applyServerFormErrors } from '../../lib/form-errors';

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [bannerError, setBannerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' });

  const onSubmit = async (values: RegisterFormValues) => {
    setBannerError(null);
    try {
      await authApi.register({
        name: normalizeName(values.name),
        email: normalizeEmail(values.email),
        password: values.password,
      });

      navigate('/', { replace: true });
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['name', 'email', 'password']);
      setBannerError(topLevelError || null);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start managing sprints, tasks, and team velocity."
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-medium text-indigo-600 transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Sign in
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <AuthErrorBanner message={bannerError} />

        <FormField id="register-name" label="Full name" error={errors.name?.message}>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="Alice Johnson"
            disabled={isSubmitting}
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
            className={textInputClassName(Boolean(errors.name))}
            {...register('name')}
          />
        </FormField>

        <FormField id="register-email" label="Work email" error={errors.email?.message}>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="alice@cadence.dev"
            disabled={isSubmitting}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            className={textInputClassName(Boolean(errors.email))}
            {...register('email')}
          />
        </FormField>

        <FormField id="register-password" label="Password" error={errors.password?.message}>
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            hasError={Boolean(errors.password)}
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            {...register('password')}
          />
          <PasswordPolicyChecklist password={passwordValue} />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account…</span>
            </>
          ) : (
            <span>Create account</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
