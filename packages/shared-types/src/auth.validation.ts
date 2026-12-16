/**
 * Shared validation constraints and user-facing error messages for auth and user profile forms/DTOs.
 * Used by both `apps/api` (class-validator) and `apps/web` (React Hook Form + Zod) for validation parity.
 */
export const AUTH_VALIDATION = {
  email: {
    maxLength: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    requiredMessage: 'Email is required',
    invalidMessage: 'Please enter a valid email address',
    maxLengthMessage: 'Email must be at most 254 characters',
  },
  name: {
    minLength: 2,
    maxLength: 100,
    requiredMessage: 'Name is required',
    minLengthMessage: 'Name must be at least 2 characters',
    maxLengthMessage: 'Name must be at most 100 characters',
  },
  password: {
    minLength: 8,
    maxLength: 128,
    lowercasePattern: /[a-z]/,
    uppercasePattern: /[A-Z]/,
    digitPattern: /\d/,
    complexityPattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
    requiredMessage: 'Password is required',
    minLengthMessage: 'Password must be at least 8 characters',
    maxLengthMessage: 'Password must be at most 128 characters',
    complexityMessage: 'Password must include uppercase, lowercase, and a number',
    sameAsCurrentMessage: 'New password must be different from your current password',
  },
  avatarUrl: {
    maxLength: 2048,
    allowedProtocols: ['https:', 'http:'] as const,
    invalidMessage: 'Avatar URL must be a valid http or https URL',
    maxLengthMessage: 'Avatar URL must be at most 2048 characters',
  },
  refreshToken: {
    minLength: 1,
    maxLength: 2048,
    requiredMessage: 'Refresh token is required',
  },
} as const;

export interface PasswordPolicyCheckResult {
  valid: boolean;
  hasMinLength: boolean;
  hasMaxLength: boolean;
  hasLowercase: boolean;
  hasUppercase: boolean;
  hasDigit: boolean;
  errors: string[];
}

/**
 * Normalizes an email address for consistent lookup and uniqueness checks.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normalizes a display name by trimming surrounding whitespace.
 */
export function normalizeName(name: string): string {
  return name.trim();
}

/**
 * Checks whether a string conforms to the shared email format and length constraints.
 */
export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length > 0 &&
    normalized.length <= AUTH_VALIDATION.email.maxLength &&
    AUTH_VALIDATION.email.pattern.test(normalized)
  );
}

/**
 * Checks whether an avatar URL uses an allowed HTTP(S) protocol and stays within max length.
 */
export function isValidAvatarUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > AUTH_VALIDATION.avatarUrl.maxLength) {
    return false;
  }

  const UrlConstructor = (
    globalThis as unknown as {
      URL?: new (input: string) => { protocol: string; hostname: string };
    }
  ).URL;

  if (!UrlConstructor) {
    return /^https?:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(trimmed);
  }

  try {
    const parsed = new UrlConstructor(trimmed);
    return (
      parsed.hostname.length > 0 &&
      (AUTH_VALIDATION.avatarUrl.allowedProtocols as readonly string[]).includes(parsed.protocol)
    );
  } catch {
    return false;
  }
}

/**
 * Evaluates a password against all shared Cadence password policy rules.
 */
export function checkPasswordPolicy(password: string): PasswordPolicyCheckResult {
  const hasMinLength = password.length >= AUTH_VALIDATION.password.minLength;
  const hasMaxLength = password.length <= AUTH_VALIDATION.password.maxLength;
  const hasLowercase = AUTH_VALIDATION.password.lowercasePattern.test(password);
  const hasUppercase = AUTH_VALIDATION.password.uppercasePattern.test(password);
  const hasDigit = AUTH_VALIDATION.password.digitPattern.test(password);

  const errors: string[] = [];
  if (!hasMinLength) {
    errors.push(AUTH_VALIDATION.password.minLengthMessage);
  }
  if (!hasMaxLength) {
    errors.push(AUTH_VALIDATION.password.maxLengthMessage);
  }
  if (!hasLowercase || !hasUppercase || !hasDigit) {
    errors.push(AUTH_VALIDATION.password.complexityMessage);
  }

  return {
    valid: errors.length === 0,
    hasMinLength,
    hasMaxLength,
    hasLowercase,
    hasUppercase,
    hasDigit,
    errors,
  };
}
