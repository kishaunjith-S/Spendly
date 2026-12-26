// Sizes shared by the phone and web apps. Plain numbers: pixels, or milliseconds for motion.

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

export const radius = { sm: 8, md: 12, lg: 16, sheet: 24, pill: 999 };

/** Text styles as [size, line height, weight]. */
export const type = {
  label: [12, 16, 500],
  small: [13, 18, 500],
  body: [15, 22, 400],
  strong: [15, 22, 600],
  title: [23, 28, 600],
  figure: [40, 44, 600], // balances
  entry: [56, 60, 600], // the amount being typed in quick add
};

export const motion = { quick: 120, standard: 220 };
