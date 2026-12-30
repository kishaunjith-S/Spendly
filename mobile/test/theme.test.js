import { colors, contrastRatio, space, type } from '@spendly/design';

import { buildTheme, fontFiles, mix, textPairs } from '../src/theme/theme';

describe('theme', () => {
  it.each(['light', 'dark'])('uses the shared %s colours exactly', (name) => {
    expect(buildTheme(name).colors).toMatchObject(colors[name]);
  });

  it('mixes lines and the navy quiet button the way the web kit does', () => {
    // kit.css: color-mix(in srgb, text 11%, bg) and color-mix(in srgb, on-hero 12%, hero)
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    const light = buildTheme('light').colors;
    expect(light.line).toBe(mix(colors.light.text, colors.light.bg, 0.11));
    expect(light.heroQuiet).toBe(mix(colors.light.onHero, colors.light.hero, 0.12));
  });

  it('falls back to light when the phone gives no setting', () => {
    expect(buildTheme(null).name).toBe('light');
  });

  it('uses the shared spacing and text sizes', () => {
    const theme = buildTheme('light');
    expect(theme.space).toBe(space);
    expect(theme.text.body).toMatchObject({ fontSize: type.body[0], lineHeight: type.body[1] });
  });

  it('gives every text style a Figtree file for its weight', () => {
    for (const [key, [, , weight]] of Object.entries(type)) {
      expect(buildTheme('light').text[key].fontFamily).toBe(fontFiles[weight]);
    }
  });

  it('lines up digits in amounts', () => {
    expect(buildTheme('light').text.figure.fontVariant).toEqual(['tabular-nums']);
  });

  it.each(['light', 'dark'])('every text pair passes 4.5:1 in %s', (name) => {
    const c = buildTheme(name).colors;
    for (const [fg, bg] of textPairs) {
      expect([fg, bg, contrastRatio(c[fg], c[bg]) >= 4.5]).toEqual([fg, bg, true]);
    }
  });
});
