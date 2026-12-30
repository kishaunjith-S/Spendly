// Turns the shared design values into React Native styles.
// Nothing here is a new colour or size: change those in design/src, once, for phone and web.
import { colors, motion, radius, space, type } from '@spendly/design';

// On Android a custom font needs one name per weight, so weights map to font files.
export const fontFiles = {
  400: 'Figtree_400Regular',
  500: 'Figtree_500Medium',
  600: 'Figtree_600SemiBold',
};

function textStyle([fontSize, lineHeight, weight]) {
  return { fontSize, lineHeight, fontFamily: fontFiles[weight] };
}

/** Mixes `share` of colour a into colour b, like CSS color-mix() in the web kit. */
export function mix(a, b, share) {
  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [ca, cb] = [channels(a), channels(b)];
  return `#${ca.map((value, i) => Math.round(value * share + cb[i] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}

/** The full theme for 'light' or 'dark'. Anything else falls back to light. */
export function buildTheme(scheme) {
  const name = scheme === 'dark' ? 'dark' : 'light';
  const text = Object.fromEntries(Object.entries(type).map(([key, value]) => [key, textStyle(value)]));
  // Amounts line up in columns: every digit takes the same width.
  text.figure.fontVariant = ['tabular-nums'];
  text.entry.fontVariant = ['tabular-nums'];
  const base = colors[name];
  // The same mixes as design/kit/kit.css, so lines and tracks match the mockups.
  const themeColors = {
    ...base,
    line: mix(base.text, base.bg, 0.11), // dividers between rows
    track: mix(base.text, base.bg, 0.12), // the empty part of a bar
    heroQuiet: mix(base.onHero, base.hero, 0.12), // a quiet button or icon button on navy
  };
  return { name, colors: themeColors, space, radius, text, motion };
}

/**
 * Every text colour the app puts on a background, so a test can check each pair's contrast.
 * Add a pair here when a component uses a new combination.
 */
export const textPairs = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'raised'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['onHero', 'hero'],
  ['onHeroMuted', 'hero'],
  ['onHero', 'heroQuiet'],
  ['bg', 'text'], // the chosen chip
  ['onAction', 'action'],
  ['positive', 'bg'],
  ['positive', 'surface'],
  ['alert', 'bg'],
  ['alert', 'surface'],
];
