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
};

/** A decorative icon: the button or label beside it carries the meaning for screen readers. */
export function Icon({ name, color, size = 24 }) {
  return (
    // The wrapper hides the drawing from screen readers; on web, Svg would pass those props to the page.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round">
        {SHAPES[name].map(([kind, ...args], i) => {
          if (kind === 'path') return <Path key={i} d={args[0]} />;
          if (kind === 'rect') return <Rect key={i} x={args[0]} y={args[1]} width={args[2]} height={args[3]} rx={args[4]} />;
          return <Circle key={i} cx={args[0]} cy={args[1]} r={args[2]} />;
        })}
      </Svg>
    </View>
  );
}
