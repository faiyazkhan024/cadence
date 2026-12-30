import {
  AUTH_VALIDATION,
  isValidWorkspaceSlug,
  WORKSPACE_ROLES,
  WORKSPACE_VALIDATION,
} from '@cadence/shared-types';
import { z } from 'zod';

const workspaceNameSchema = z
  .string()
  .trim()
  .min(1, WORKSPACE_VALIDATION.name.requiredMessage)
  .min(WORKSPACE_VALIDATION.name.minLength, WORKSPACE_VALIDATION.name.minLengthMessage)
  .max(WORKSPACE_VALIDATION.name.maxLength, WORKSPACE_VALIDATION.name.maxLengthMessage);

const workspaceDescriptionSchema = z
  .string()
  .trim()
  .max(
    WORKSPACE_VALIDATION.description.maxLength,
    WORKSPACE_VALIDATION.description.maxLengthMessage,
  );

export const createWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  slug: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || isValidWorkspaceSlug(value),
      WORKSPACE_VALIDATION.slug.invalidMessage,
    ),
  description: workspaceDescriptionSchema,
});

export type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  slug: z
    .string()
    .trim()
    .min(WORKSPACE_VALIDATION.slug.minLength, WORKSPACE_VALIDATION.slug.minLengthMessage)
    .max(WORKSPACE_VALIDATION.slug.maxLength, WORKSPACE_VALIDATION.slug.maxLengthMessage)
    .refine((value) => isValidWorkspaceSlug(value), WORKSPACE_VALIDATION.slug.invalidMessage),
  description: workspaceDescriptionSchema,
});

export type UpdateWorkspaceFormValues = z.infer<typeof updateWorkspaceSchema>;

export const addWorkspaceMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, AUTH_VALIDATION.email.requiredMessage)
    .max(AUTH_VALIDATION.email.maxLength, AUTH_VALIDATION.email.maxLengthMessage)
    .regex(AUTH_VALIDATION.email.pattern, AUTH_VALIDATION.email.invalidMessage),
  role: z.enum(WORKSPACE_ROLES),
});

export type AddWorkspaceMemberFormValues = z.infer<typeof addWorkspaceMemberSchema>;
