// The five tabs from the Phase 1 design. Add sits in the middle as the round mint button.
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { Icon } from '../../src/components/Icon';
import { useTheme } from '../../src/theme/useTheme';

export default function TabsLayout() {
  const theme = useTheme();
  const tab = (title, icon) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color }) => <Icon name={icon} color={color} />,
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.text,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: { backgroundColor: theme.colors.bg, borderTopColor: theme.colors.surface, minHeight: 64 },
        tabBarLabelStyle: { fontFamily: theme.text.label.fontFamily, fontSize: theme.text.label.fontSize },
      }}
    >
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="history" options={tab('History', 'history')} />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Add',
          tabBarAccessibilityLabel: 'Add',
          // No label under the round button. Not tabBarShowLabel: false, which the bar applies to
          // every tab while Add is open.
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={{ width: 52, height: 52, borderRadius: theme.radius.pill, backgroundColor: theme.colors.action, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" color={theme.colors.onAction} size={28} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="budgets" options={tab('Budgets', 'budgets')} />
      <Tabs.Screen name="insights" options={tab('Insights', 'insights')} />
    </Tabs>
  );
}
