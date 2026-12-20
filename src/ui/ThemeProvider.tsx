import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { dark, light, resolveScheme, type Palette, type ThemePreference } from './theme';

export type { ThemePreference };

export type Theme = {
  scheme: 'light' | 'dark';
  c: Palette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const KEY = 'theme-preference';
const PREFS: ThemePreference[] = ['system', 'light', 'dark'];

const themes = {
  dark: { scheme: 'dark' as const, c: dark },
  light: { scheme: 'light' as const, c: light },
};

const ThemeContext = createContext<Theme>({ ...themes.dark, preference: 'system', setPreference: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v && (PREFS as string[]).includes(v)) setPref(v as ThemePreference);
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    AsyncStorage.setItem(KEY, p).catch(() => {});
  }, []);

  const scheme = resolveScheme(preference, system);
  const value = useMemo(() => ({ ...themes[scheme], preference, setPreference }), [scheme, preference, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/**
 * Styles that depend on the palette. Call at module level, use the returned hook in a component:
 *   const useStyles = makeStyles((c) => ({ box: { backgroundColor: c.card } }));
 *   const s = useStyles();
 * Built once per palette.
 */
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles<T>>(fn: (c: Palette) => T): () => T {
  const cache = new Map<Palette, T>();
  return function useStyles() {
    const { c } = useTheme();
    let s = cache.get(c);
    if (!s) {
      s = StyleSheet.create(fn(c)) as T;
      cache.set(c, s);
    }
    return s;
  };
}
