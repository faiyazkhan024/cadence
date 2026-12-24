import { AUTH_VALIDATION, isValidAvatarUrl } from '@cadence/shared-types';
import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .min(1, AUTH_VALIDATION.email.requiredMessage)
  .max(AUTH_VALIDATION.email.maxLength, AUTH_VALIDATION.email.maxLengthMessage)
  .regex(AUTH_VALIDATION.email.pattern, AUTH_VALIDATION.email.invalidMessage);

const nameSchema = z
  .string()
  .trim()
  .min(1, AUTH_VALIDATION.name.requiredMessage)
  .min(AUTH_VALIDATION.name.minLength, AUTH_VALIDATION.name.minLengthMessage)
  .max(AUTH_VALIDATION.name.maxLength, AUTH_VALIDATION.name.maxLengthMessage);

const newPasswordPolicySchema = z
  .string()
  .min(1, AUTH_VALIDATION.password.requiredMessage)
  .min(AUTH_VALIDATION.password.minLength, AUTH_VALIDATION.password.minLengthMessage)
  .max(AUTH_VALIDATION.password.maxLength, AUTH_VALIDATION.password.maxLengthMessage)
  .regex(AUTH_VALIDATION.password.complexityPattern, AUTH_VALIDATION.password.complexityMessage);

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, AUTH_VALIDATION.password.requiredMessage)
    .max(AUTH_VALIDATION.password.maxLength, AUTH_VALIDATION.password.maxLengthMessage),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordPolicySchema,
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  name: nameSchema,
  avatarUrl: z
    .string()
    .trim()
    .max(AUTH_VALIDATION.avatarUrl.maxLength, AUTH_VALIDATION.avatarUrl.maxLengthMessage)
    .refine(
      (value) => value.length === 0 || isValidAvatarUrl(value),
      AUTH_VALIDATION.avatarUrl.invalidMessage,
    ),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, AUTH_VALIDATION.password.requiredMessage)
      .max(AUTH_VALIDATION.password.maxLength, AUTH_VALIDATION.password.maxLengthMessage),
    newPassword: newPasswordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: AUTH_VALIDATION.password.sameAsCurrentMessage,
    path: ['newPassword'],
  })
  .refine((data) => data.confirmPassword === data.newPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
