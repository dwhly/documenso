// Run: node --experimental-strip-types --test chief/certificate/reserved-wording.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { isReservedWording } from './reserved-wording.ts';

const vectors = JSON.parse(readFileSync(new URL('./reserved-wording-vectors.json', import.meta.url), 'utf8'));

test('the typed-signature check agrees with the Send vectors', () => {
  for (const text of vectors.reserved) assert.equal(isReservedWording(text), true, text);
  for (const text of vectors.ordinary) assert.equal(isReservedWording(text), false, text);
});
