import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio } from '../src/contrast.js';
import { categoryColors, colors } from '../src/colors.js';

test('black on white is 21 to 1, in either order', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrastRatio('#FFFFFF', '#000000').toFixed(2), '21.00');
});

test('mint on white is too weak for text', () => {
  assert.equal(contrastRatio('#7FE3BF', '#FFFFFF').toFixed(2), '1.54');
});

for (const [name, theme] of Object.entries(colors)) {
  test(`${name}: text is readable on every surface`, () => {
    for (const text of ['text', 'textMuted', 'positive', 'alert'])
      for (const back of ['bg', 'surface', 'raised', 'canvas'])
        assert.ok(contrastRatio(theme[text], theme[back]) >= 4.5, `${text} on ${back}`);
    assert.ok(contrastRatio(theme.onHero, theme.hero) >= 4.5);
    assert.ok(contrastRatio(theme.onHeroMuted, theme.hero) >= 4.5);
    assert.ok(contrastRatio(theme.onAction, theme.action) >= 4.5);
  });

  test(`${name}: bars and input borders are visible`, () => {
    assert.ok(contrastRatio(theme.chart, theme.bg) >= 3);
    assert.ok(contrastRatio(theme.control, theme.bg) >= 3);
    assert.ok(contrastRatio(theme.control, theme.surface) >= 3);
    assert.ok(contrastRatio(theme.control, theme.raised) >= 3);
  });
}

test('category colours are visible in both themes', () => {
  for (const [name, hex] of Object.entries(categoryColors))
    for (const theme of Object.values(colors))
      for (const back of ['bg', 'surface', 'raised'])
        assert.ok(contrastRatio(hex, theme[back]) >= 3, `${name} on ${back}`);
});

test('light and dark define the same names', () => {
  assert.deepEqual(Object.keys(colors.light).sort(), Object.keys(colors.dark).sort());
});
