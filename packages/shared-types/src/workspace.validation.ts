import { WORKSPACE_ROLES, type WorkspaceRole } from './workspace.types';

/**
 * Shared validation constraints and error messages for workspace and membership DTOs/forms.
 */
export const WORKSPACE_VALIDATION = {
  name: {
    minLength: 2,
    maxLength: 80,
    requiredMessage: 'Workspace name is required',
    minLengthMessage: 'Workspace name must be at least 2 characters',
    maxLengthMessage: 'Workspace name must be at most 80 characters',
  },
  slug: {
    minLength: 2,
    maxLength: 60,
    pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    minLengthMessage: 'Workspace slug must be at least 2 characters',
    maxLengthMessage: 'Workspace slug must be at most 60 characters',
    invalidMessage: 'Workspace slug may only contain lowercase letters, numbers, and hyphens',
  },
  description: {
    maxLength: 500,
    maxLengthMessage: 'Description must be at most 500 characters',
  },
  role: {
    invalidMessage: 'Role must be either admin or member',
  },
} as const;

/**
 * Normalizes a workspace display name by trimming surrounding whitespace.
 */
export function normalizeWorkspaceName(name: string): string {
  return name.trim();
}

/**
 * Normalizes a workspace slug by trimming and lowercasing characters.
 */
export function normalizeWorkspaceSlug(slug: string): string {
  return slug.trim().toLowerCase();
}

/**
 * Generates a URL-safe kebab-case slug from a workspace name.
 */
export function slugifyWorkspaceName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return base.slice(0, WORKSPACE_VALIDATION.slug.maxLength).replace(/-+$/g, '');
}

/**
 * Checks whether a slug satisfies length and kebab-case format constraints.
 */
export function isValidWorkspaceSlug(slug: string): boolean {
  const normalized = normalizeWorkspaceSlug(slug);
  return (
    normalized.length >= WORKSPACE_VALIDATION.slug.minLength &&
    normalized.length <= WORKSPACE_VALIDATION.slug.maxLength &&
    WORKSPACE_VALIDATION.slug.pattern.test(normalized)
  );
}

/**
 * Type guard verifying whether a value is a supported `WorkspaceRole`.
 */
export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === 'string' && (WORKSPACE_ROLES as readonly string[]).includes(value);
}
