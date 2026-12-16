import { normalizeEmail } from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { FormField } from '../../components/ui/FormField';
import { textInputClassName } from '../../components/ui/input-styles';
import { authApi } from '../../lib/auth-api';
import { loginSchema, type LoginFormValues } from '../../lib/auth-schemas';
import { applyServerFormErrors } from '../../lib/form-errors';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [bannerError, setBannerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setBannerError(null);
    try {
      await authApi.login({
        email: normalizeEmail(values.email),
        password: values.password,
      });

      const fromState = (location.state as LocationState | null)?.from;
      const target = fromState?.pathname ? `${fromState.pathname}${fromState.search ?? ''}` : '/';
      navigate(target, { replace: true });
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['email', 'password']);
      setBannerError(topLevelError || null);
    }
  };

  return (
    <AuthLayout
      title="Sign in to Cadence"
      subtitle="Enter your credentials to access your workspace."
      footer={
        <span>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-medium text-indigo-600 transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Create account
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <AuthErrorBanner message={bannerError} />

        <FormField id="login-email" label="Email" error={errors.email?.message}>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="alex@cadence.dev"
            disabled={isSubmitting}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            className={textInputClassName(Boolean(errors.email))}
            {...register('email')}
          />
        </FormField>

        <FormField id="login-password" label="Password" error={errors.password?.message}>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            hasError={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            {...register('password')}
          />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
