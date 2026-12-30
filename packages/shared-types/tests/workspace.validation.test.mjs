import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isValidWorkspaceSlug,
  isWorkspaceRole,
  normalizeWorkspaceName,
  normalizeWorkspaceSlug,
  slugifyWorkspaceName,
  WORKSPACE_ROLE,
  WORKSPACE_ROLES,
  WORKSPACE_VALIDATION,
} from '../dist/index.js';

test('workspace role constants expose admin and member roles', () => {
  assert.deepEqual(WORKSPACE_ROLES, ['admin', 'member']);
  assert.equal(WORKSPACE_ROLE.ADMIN, 'admin');
  assert.equal(WORKSPACE_ROLE.MEMBER, 'member');
  assert.equal(isWorkspaceRole('admin'), true);
  assert.equal(isWorkspaceRole('member'), true);
  assert.equal(isWorkspaceRole('owner'), false);
  assert.equal(isWorkspaceRole(null), false);
});

test('workspace name and slug helpers normalize and slugify inputs', () => {
  assert.equal(normalizeWorkspaceName('  Core Platform  '), 'Core Platform');
  assert.equal(normalizeWorkspaceSlug('  Core-Platform '), 'core-platform');
  assert.equal(slugifyWorkspaceName('  Cadence Core & API v2! '), 'cadence-core-api-v2');
  assert.equal(
    slugifyWorkspaceName('A'.repeat(WORKSPACE_VALIDATION.slug.maxLength + 20)).length,
    WORKSPACE_VALIDATION.slug.maxLength,
  );
});

test('isValidWorkspaceSlug enforces kebab-case format and length bounds', () => {
  assert.equal(isValidWorkspaceSlug('core-platform'), true);
  assert.equal(isValidWorkspaceSlug('team1'), true);
  assert.equal(isValidWorkspaceSlug('a'), false);
  assert.equal(isValidWorkspaceSlug('-leading-hyphen'), false);
  assert.equal(isValidWorkspaceSlug('trailing-hyphen-'), false);
  assert.equal(isValidWorkspaceSlug('double--hyphen'), false);
  assert.equal(isValidWorkspaceSlug('has spaces'), false);
  assert.equal(isValidWorkspaceSlug('a'.repeat(WORKSPACE_VALIDATION.slug.maxLength + 1)), false);
});
