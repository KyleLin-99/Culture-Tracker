import type { BottomTabBarProps } from 'expo-router/tabs';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon, type IconName } from './Icon';
import { family } from './theme';
import { useTheme } from './ThemeProvider';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  strains: { label: 'Strains', icon: 'strains' },
  lab: { label: 'Lab', icon: 'lab' },
  more: { label: 'More', icon: 'more' },
};

/** Home · Strains · [Scan] · Lab · More. Scan is the one main action: a chanterelle cap. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name]);

  const tab = (route: (typeof routes)[number]) => {
    const t = TABS[route.name];
    const focused = state.routes[state.index]?.key === route.key;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={t.label}
        accessibilityState={{ selected: focused }}
        aria-selected={focused}
        onPress={() => {
          if (!focused) navigateToTab(route.key);
        }}
        style={{ width: 64, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      >
        <Icon name={t.icon} color={focused ? c.link : c.muted} />
        <Text style={{ fontSize: 12, fontFamily: focused ? family.bodyStrong : family.body, color: focused ? c.link : c.muted }}>{t.label}</Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        backgroundColor: c.nav,
        borderTopWidth: 1,
        borderTopColor: c.border,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 8,
      }}
    >
      {routes.slice(0, 2).map(tab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan label"
        onPress={() => router.push('/scan')}
        style={({ pressed }) => ({
          width: 76,
          height: 62,
          marginTop: -30,
          borderRadius: 38,
          borderBottomLeftRadius: 16,
          borderBottomRightRadius: 16,
          backgroundColor: c.primary,
          borderWidth: 1,
          borderColor: c.primaryEdge,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        })}
      >
        {/* Gills under the cap */}
        <Svg aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" width={76} height={62} viewBox="0 0 76 62" style={{ position: 'absolute' }}>
          <Path d="M38 64 L10 34 M38 64 L18 18 M38 64 L30 8 M38 64 L46 8 M38 64 L58 18 M38 64 L66 34" stroke={c.onPrimary} strokeWidth={0.8} opacity={0.18} />
        </Svg>
        <Icon name="scan" size={28} color={c.onPrimary} strokeWidth={2.2} />
      </Pressable>
      {routes.slice(2).map(tab)}
    </View>
  );
}
