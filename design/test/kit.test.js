import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../kit/kit.css', import.meta.url), 'utf8');

test('the kit has no hard-coded colours', () => {
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

test('amounts never shrink or wrap', () => {
  const rule = css.match(/\.tx-amount\s*\{[^}]*\}/)[0];
  assert.match(rule, /flex-shrink:\s*0/);
  assert.match(rule, /white-space:\s*nowrap/);
  assert.match(rule, /font-variant-numeric:\s*tabular-nums/);
});

test('motion is reduced when the user asks', () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
