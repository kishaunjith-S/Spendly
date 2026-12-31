import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// The same line drawings as the Phase 2 mockups (design/screens/parts.js).
const SHAPES = {
  home: [['path', 'M4 11l8-7 8 7v9H4z']],
  history: [['path', 'M5 6h14M5 12h14M5 18h9']],
  plus: [['path', 'M12 5v14M5 12h14']],
  budgets: [['circle', 12, 12, 8], ['path', 'M12 4v8l6 5']],
  insights: [['path', 'M5 19v-6M12 19V5M19 19v-9']],
  person: [['circle', 12, 8, 4], ['path', 'M4 20c1-4 4-6 8-6s7 2 8 6']],
  back: [['path', 'M15 5l-7 7 7 7']],
  info: [['circle', 12, 12, 8.5], ['path', 'M12 11v5M12 8v.01']],
  alert: [['path', 'M12 4l9 16H3zM12 10v4M12 17v.01']],
  mail: [['rect', 3, 5, 18, 14, 3], ['path', 'M4 8l8 6 8-6']],
  next: [['path', 'M9 5l7 7-7 7']],
  down: [['path', 'M6 9l6 6 6-6']],
  close: [['path', 'M6 6l12 12M18 6L6 18']],
  more: [['circle', 6, 12, 1], ['circle', 12, 12, 1], ['circle', 18, 12, 1]],
  bank: [['rect', 4, 5, 16, 14, 3], ['path', 'M8 10h8M8 14h5']],
  cash: [['rect', 3, 7, 18, 11, 2], ['circle', 12, 12.5, 2.5]],
  card: [['rect', 3, 6, 18, 13, 3], ['path', 'M3 11h18']],
  wallet: [['rect', 7, 3, 10, 18, 2.5], ['path', 'M11 18h2']],
  food: [['path', 'M7 4v7a2 2 0 0 0 4 0V4M9 13v7M16 20V4c-2 1-3 4-3 8h3']],
  transport: [['rect', 5, 4, 14, 13, 3], ['path', 'M5 11h14M8 17v3M16 17v3']],
  groceries: [['path', 'M3 5h3l2 10h10l2-7H7'], ['circle', 9, 19, 1], ['circle', 17, 19, 1]],
  shopping: [['path', 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0']],
  clock: [['circle', 12, 12, 8], ['path', 'M12 8v4l3 2']],
  check: [['path', 'M5 12l5 5 9-10']],
  search: [['circle', 11, 11, 6], ['path', 'M16 16l4 4']],
  // Four more for people's own categories, drawn the same way.
  coffee: [['path', 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3']],
  pets: [['circle', 8, 7, 1.5], ['circle', 16, 7, 1.5], ['circle', 4.5, 12, 1.5], ['circle', 19.5, 12, 1.5],
    ['path', 'M12 11c-3 0-5 3-5 5.5 0 1.5 1.5 2.2 2.6 1.6.9-.5 1.6-.7 2.4-.7s1.5.2 2.4.7c1.1.6 2.6-.1 2.6-1.6 0-2.5-2-5.5-5-5.5z']],
  phone: [['path', 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z']],
  fitness: [['path', 'M6 7v10M3 10v4M18 7v10M21 10v4M6 12h12']],
  transfer: [['path', 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4']],
  // Category icons. fuel and bills come from the mockups; the rest are drawn in the same style.
  fuel: [['path', 'M5 20V5h9v15M4 20h11M5 11h9M14 9l4 3v5a1.5 1.5 0 0 0 3 0v-7']],
  bills: [['path', 'M13 3L6 13h5l-1 8 8-11h-6z']],
  entertainment: [['rect', 3, 6, 18, 12, 2], ['path', 'M8 6v12M16 6v12M3 12h5M16 12h5']],
  health: [['path', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z']],
  education: [['path', 'M3 9l9-4 9 4-9 4zM7 11v4c0 1.5 2.5 3 5 3s5-1.5 5-3v-4']],
  travel: [['path', 'M3 13l18-8-6 16-3-6z']],
  subscriptions: [['path', 'M5 12a7 7 0 0 1 12-4.9L19 9M19 12a7 7 0 0 1-12 4.9L5 15M19 4v5h-5M5 20v-5h5']],
  'personal-care': [['path', 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z']],
  investments: [['path', 'M4 17l6-6 4 4 6-7M15 8h5v5']],
  salary: [['rect', 3, 6, 18, 12, 2], ['circle', 12, 12, 2.5], ['path', 'M7 12h.01M17 12h.01']],
  freelancing: [['rect', 5, 5, 14, 10, 2], ['path', 'M3 19h18']],
  business: [['rect', 3, 7, 18, 13, 2], ['path', 'M9 7V5h6v2M3 13h18']],
  interest: [['path', 'M6 18L18 6'], ['circle', 7, 7, 2], ['circle', 17, 17, 2]],
  gifts: [['rect', 4, 11, 16, 9, 1], ['path', 'M3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0']],
};

/** A decorative icon: the button or label beside it carries the meaning for screen readers. */
export function Icon({ name, color, size = 24 }) {
  return (
    // The wrapper hides the drawing from screen readers; on web, Svg would pass those props to the page.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round">
        {(SHAPES[name] ?? SHAPES.more).map(([kind, ...args], i) => {
          if (kind === 'path') return <Path key={i} d={args[0]} />;
          if (kind === 'rect') return <Rect key={i} x={args[0]} y={args[1]} width={args[2]} height={args[3]} rx={args[4]} />;
          return <Circle key={i} cx={args[0]} cy={args[1]} r={args[2]} />;
        })}
      </Svg>
    </View>
  );
}
