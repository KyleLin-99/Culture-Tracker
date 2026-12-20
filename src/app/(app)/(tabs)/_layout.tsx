import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { SyncIndicator } from '@/ui/SyncIndicator';
import { TabBar } from '@/ui/TabBar';
import { family, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: family.heading },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: c.bg },
        headerRight: () => (
          <View style={{ paddingRight: space.lg }}>
            <SyncIndicator />
          </View>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false }} />
      <Tabs.Screen name="strains" options={{ title: 'Strains' }} />
      <Tabs.Screen name="lab" options={{ title: 'Lab' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
