import { Text } from 'react-native';

import { useTheme } from '../theme/useTheme';

/** Text in a shared style (variant) and a theme colour. It grows with the phone's text size. */
export function AppText({ variant = 'body', color = 'text', style, ...props }) {
  const theme = useTheme();
  return <Text style={[theme.text[variant], { color: theme.colors[color] }, style]} {...props} />;
}

export function Heading({ children, style }) {
  return (
    <AppText variant="title" accessibilityRole="header" style={style}>
      {children}
    </AppText>
  );
}
