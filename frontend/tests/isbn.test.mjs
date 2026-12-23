import assert from 'node:assert/strict';
import test from 'node:test';

// Lightweight sanity test mirroring src/utils/bookUtils.ts ISBN-13 validator
function isValidIsbn13(raw) {
  const cleaned = raw.replace(/[-\s]/g, '').toUpperCase();
  if (!/^\d{13}$/.test(cleaned)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(cleaned[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(cleaned[12]);
}

test('validates real ISBN-13 checksums from demo catalogue', () => {
  assert.equal(isValidIsbn13('9780078022159'), true); // Database System Concepts
  assert.equal(isValidIsbn13('978-1-098-12597-4'), true); // Hands-On ML
  assert.equal(isValidIsbn13('9780262046305'), true); // CLRS 4th ed.
  assert.equal(isValidIsbn13('9780262046304'), false); // Wrong check digit
  assert.equal(isValidIsbn13('12345'), false);
});
