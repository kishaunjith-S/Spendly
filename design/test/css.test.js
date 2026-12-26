import test from 'node:test';
import assert from 'node:assert/strict';
import { toCss } from '../src/css.js';

const css = toCss();

test('names become kebab-case variables', () => {
  assert.match(css, /--color-text-muted: #5D6884;/);
  assert.match(css, /--space-lg: 16px;/);
  assert.match(css, /--radius-pill: 999px;/);
  assert.match(css, /--motion-quick: 120ms;/);
  assert.match(css, /--type-title: 600 1\.4375rem\/1\.75rem var\(--font\);/);
});

test('dark follows the device unless the page chooses a theme', () => {
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.match(css, /:root:not\(\[data-theme="light"\]\)/);
  assert.match(css, /:root\[data-theme="dark"\]/);
  assert.equal(css.match(/--color-text-muted: #9AA8C9;/g).length, 2);
});

test('one part of a page can use its own theme', () => {
  const block = (theme) => css.match(new RegExp(`\\n\\[data-theme="${theme}"\\] \\{[^}]*\\}`))?.[0] ?? '';
  assert.match(block('light'), /--color-text-muted: #5D6884;/);
  assert.match(css, /:root\[data-theme="dark"\],\s*\[data-theme="dark"\] \{/);
});
