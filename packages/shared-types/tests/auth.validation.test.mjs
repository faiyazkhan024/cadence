import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTH_VALIDATION,
  checkPasswordPolicy,
  isValidAvatarUrl,
  isValidEmail,
  normalizeEmail,
  normalizeName,
} from '../src/auth.validation.ts';

test('normalizeEmail trims whitespace and lowercases characters', () => {
  assert.equal(normalizeEmail('  Alice.Dev@Example.COM \n'), 'alice.dev@example.com');
});

test('normalizeName trims surrounding whitespace', () => {
  assert.equal(normalizeName('  Alice Johnson  '), 'Alice Johnson');
});

test('isValidEmail validates format and length bounds', () => {
  assert.equal(isValidEmail('alice@cadence.dev'), true);
  assert.equal(isValidEmail('  Alice+work@cadence.dev '), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing-domain@'), false);
  assert.equal(isValidEmail(`${'a'.repeat(245)}@example.com`), false);
});

test('isValidAvatarUrl allows http/https URLs within maxLength and rejects unsafe protocols', () => {
  assert.equal(isValidAvatarUrl('https://cdn.example.com/avatar.png'), true);
  assert.equal(isValidAvatarUrl('http://localhost:3000/avatar.png'), true);
  assert.equal(isValidAvatarUrl('javascript:alert(1)'), false);
  assert.equal(isValidAvatarUrl('data:image/png;base64,abc'), false);
  assert.equal(isValidAvatarUrl('not-a-url'), false);
  assert.equal(isValidAvatarUrl(''), false);
  assert.equal(
    isValidAvatarUrl(`https://example.com/${'a'.repeat(AUTH_VALIDATION.avatarUrl.maxLength)}`),
    false,
  );
});

test('checkPasswordPolicy enforces min/max length, uppercase, lowercase, and digit', () => {
  const valid = checkPasswordPolicy('Cadence123');
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);

  const tooShort = checkPasswordPolicy('Ab1');
  assert.equal(tooShort.valid, false);
  assert.equal(tooShort.hasMinLength, false);
  assert.ok(tooShort.errors.includes(AUTH_VALIDATION.password.minLengthMessage));

  const missingUpperAndDigit = checkPasswordPolicy('lowercaseonly');
  assert.equal(missingUpperAndDigit.valid, false);
  assert.equal(missingUpperAndDigit.hasUppercase, false);
  assert.equal(missingUpperAndDigit.hasDigit, false);
  assert.ok(missingUpperAndDigit.errors.includes(AUTH_VALIDATION.password.complexityMessage));

  const tooLong = checkPasswordPolicy(`Aa1${'x'.repeat(AUTH_VALIDATION.password.maxLength)}`);
  assert.equal(tooLong.valid, false);
  assert.equal(tooLong.hasMaxLength, false);
  assert.ok(tooLong.errors.includes(AUTH_VALIDATION.password.maxLengthMessage));
});
