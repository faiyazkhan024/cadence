import { isValidWorkspaceSlug, WORKSPACE_VALIDATION } from '@cadence/shared-types';
import { z } from 'zod';

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, WORKSPACE_VALIDATION.name.requiredMessage)
    .min(WORKSPACE_VALIDATION.name.minLength, WORKSPACE_VALIDATION.name.minLengthMessage)
    .max(WORKSPACE_VALIDATION.name.maxLength, WORKSPACE_VALIDATION.name.maxLengthMessage),
  slug: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || isValidWorkspaceSlug(value),
      WORKSPACE_VALIDATION.slug.invalidMessage,
    ),
  description: z
    .string()
    .trim()
    .max(
      WORKSPACE_VALIDATION.description.maxLength,
      WORKSPACE_VALIDATION.description.maxLengthMessage,
    ),
});

export type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceSchema>;
