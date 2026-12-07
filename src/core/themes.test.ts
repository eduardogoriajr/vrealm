import test from 'node:test';
import assert from 'node:assert/strict';
import { getThemeDefinition, VREALM_THEMES } from './themes.ts';

test('VREALM_THEMES exposes 5 distinct themes and safe fallback lookup', () => {
  assert.equal(VREALM_THEMES.length, 5);
  const ids = new Set(VREALM_THEMES.map((t) => t.id));
  assert.equal(ids.size, 5);

  assert.equal(getThemeDefinition('amber-dusk').isDark, true);
  assert.equal(getThemeDefinition('campus-sage').isDark, false);
  assert.equal(getThemeDefinition('unknown-theme').id, 'studio-day');
});
