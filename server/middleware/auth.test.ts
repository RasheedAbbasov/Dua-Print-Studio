import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSessionToken,
  verifyAccessCode,
  verifySessionToken,
} from '../middleware/auth.js';

const SECRET = 'super-secret-test-key-at-least-32-chars-long';

test('verifyAccessCode matches correctly and rejects mismatches', () => {
  assert.equal(verifyAccessCode('school2026', 'school2026'), true);
  assert.equal(verifyAccessCode(' school2026 ', 'school2026'), true);
  assert.equal(verifyAccessCode('wrong', 'school2026'), false);
  assert.equal(verifyAccessCode('', 'school2026'), false);
});

test('createSessionToken & verifySessionToken accept valid tokens and reject tampering/expiry', () => {
  const now = 1_700_000_000_000;
  const { token, maxAgeMs } = createSessionToken(SECRET, true, now);

  assert.equal(maxAgeMs, 1000 * 60 * 60 * 24 * 30);
  assert.equal(verifySessionToken(token, SECRET, now + 1000), true);
  assert.equal(verifySessionToken(token, 'different-secret-key-at-least-32-chars', now + 1000), false);
  assert.equal(verifySessionToken(token + 'x', SECRET, now + 1000), false);
  assert.equal(verifySessionToken(token, SECRET, now + maxAgeMs + 1), false);
  assert.equal(verifySessionToken('malformed', SECRET, now), false);
});
