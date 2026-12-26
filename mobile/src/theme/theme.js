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

/** The full theme for 'light' or 'dark'. Anything else falls back to light. */
export function buildTheme(scheme) {
  const name = scheme === 'dark' ? 'dark' : 'light';
  const text = Object.fromEntries(Object.entries(type).map(([key, value]) => [key, textStyle(value)]));
  // Amounts line up in columns: every digit takes the same width.
  text.figure.fontVariant = ['tabular-nums'];
  text.entry.fontVariant = ['tabular-nums'];
  return { name, colors: colors[name], space, radius, text, motion };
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
  ['onAction', 'action'],
  ['positive', 'bg'],
  ['positive', 'surface'],
  ['alert', 'bg'],
  ['alert', 'surface'],
];
