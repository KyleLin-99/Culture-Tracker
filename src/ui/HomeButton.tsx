import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { family, font } from './theme';
import { useTheme } from './ThemeProvider';

/** Header button on screens outside the tabs: back to Home in one tap, however deep you are. */
export function HomeButton() {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      onPress={() => router.dismissTo('/')}
      hitSlop={10}
      style={({ pressed }) => [{ paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ color: c.link, fontSize: font.body, fontFamily: family.bodyStrong }}>Home</Text>
    </Pressable>
  );
}
