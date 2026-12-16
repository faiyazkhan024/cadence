import { AUTH_VALIDATION } from '@cadence/shared-types';
import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .min(1, AUTH_VALIDATION.email.requiredMessage)
  .max(AUTH_VALIDATION.email.maxLength, AUTH_VALIDATION.email.maxLengthMessage)
  .regex(AUTH_VALIDATION.email.pattern, AUTH_VALIDATION.email.invalidMessage);

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, AUTH_VALIDATION.password.requiredMessage)
    .max(AUTH_VALIDATION.password.maxLength, AUTH_VALIDATION.password.maxLengthMessage),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, AUTH_VALIDATION.name.requiredMessage)
    .min(AUTH_VALIDATION.name.minLength, AUTH_VALIDATION.name.minLengthMessage)
    .max(AUTH_VALIDATION.name.maxLength, AUTH_VALIDATION.name.maxLengthMessage),
  email: emailSchema,
  password: z
    .string()
    .min(1, AUTH_VALIDATION.password.requiredMessage)
    .min(AUTH_VALIDATION.password.minLength, AUTH_VALIDATION.password.minLengthMessage)
    .max(AUTH_VALIDATION.password.maxLength, AUTH_VALIDATION.password.maxLengthMessage)
    .regex(AUTH_VALIDATION.password.complexityPattern, AUTH_VALIDATION.password.complexityMessage),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;
