import Svg, { Circle, Path } from 'react-native-svg';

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
};

/** A decorative icon: the button or label beside it carries the meaning for screen readers. */
export function Icon({ name, color, size = 24 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SHAPES[name].map(([kind, ...args], i) =>
        kind === 'path' ? <Path key={i} d={args[0]} /> : <Circle key={i} cx={args[0]} cy={args[1]} r={args[2]} />,
      )}
    </Svg>
  );
}
