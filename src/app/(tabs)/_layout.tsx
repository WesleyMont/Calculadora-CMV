import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { FontFamily, Palette } from '@/constants/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.primary,
        tabBarInactiveTintColor: Palette.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontFamily: FontFamily.semiBold, fontSize: 12 },
        tabBarStyle: {
          height: 66 + insets.bottom,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: Palette.border,
          backgroundColor: Palette.surface,
          elevation: 0,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Produtos',
          tabBarIcon: ({ color }) => <Icon name="list" color={String(color)} size={22} />,
        }}
      />
      <Tabs.Screen
        name="insumos"
        options={{
          title: 'Insumos',
          tabBarIcon: ({ color }) => <Icon name="box" color={String(color)} size={22} />,
        }}
      />
      <Tabs.Screen
        name="ajustes"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color }) => <Icon name="sliders" color={String(color)} size={22} />,
        }}
      />
    </Tabs>
  );
}
