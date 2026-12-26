// Tide colours. Names say what a colour is for, so a theme only swaps the values.
// Both themes must define the same names; the tests check this.

export const colors = {
  light: {
    bg: '#FFFFFF',
    surface: '#EEF1F8',
    raised: '#FFFFFF', // sheets and dialogs
    canvas: '#E7EBF4',
    hero: '#0E1B3D',
    text: '#0E1B3D',
    textMuted: '#5D6884',
    onHero: '#FFFFFF',
    onHeroMuted: '#AAB6D6',
    action: '#7FE3BF', // never use for text on a light background
    onAction: '#0E1B3D',
    positive: '#0A7352',
    alert: '#B83A24', // only for over budget, errors and Delete
    chart: '#0E1B3D',
    control: '#7A859F',
  },
  dark: {
    bg: '#0A1226',
    surface: '#18244A',
    raised: '#141F3D',
    canvas: '#0A1226',
    hero: '#141F3D',
    text: '#EEF2FB',
    textMuted: '#9AA8C9',
    onHero: '#FFFFFF',
    onHeroMuted: '#AAB6D6',
    action: '#7FE3BF',
    onAction: '#0E1B3D',
    positive: '#7FE3BF',
    alert: '#FF9D89',
    chart: '#8FA3D6',
    control: '#6B7BA6',
  },
};

/** Colours people can give a category. The same value works in both themes. */
export const categoryColors = {
  blue: '#4C6FBF',
  green: '#25926D',
  amber: '#B87A14',
  coral: '#CF5A47',
  violet: '#8A6BC9',
  teal: '#1F8799',
};
