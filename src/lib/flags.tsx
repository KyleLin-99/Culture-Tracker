import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';

import { myFlags } from './api';

/** Keys of the feature flags (set in the back office). Each new feature ships off. */
export type FlagKey = 'photos' | 'ai_contamination' | 'ai_colonization' | 'voice_logging';

const FlagsContext = createContext<ReadonlySet<string>>(new Set());

const storeKey = (userId: string) => `flags:${userId}`;

/**
 * Which feature flags are on for the signed-in person. The last answer is kept on
 * the phone, so a feature that is on stays on without signal. Flags are read from
 * the server when the app opens; a change in the back office shows at the next open.
 */
export function FlagsProvider({ children }: { children: ReactNode }) {
  const userId = useAuth().session?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string | null; flags: ReadonlySet<string> }>({
    userId: null,
    flags: new Set(),
  });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const apply = (list: string[]) => {
      if (!cancelled) setLoaded({ userId, flags: new Set(list) });
    };
    void AsyncStorage.getItem(storeKey(userId))
      .then((saved) => {
        if (saved) apply(JSON.parse(saved) as string[]);
      })
      .catch(() => {})
      .then(() => myFlags())
      .then((list) => {
        apply(list);
        return AsyncStorage.setItem(storeKey(userId), JSON.stringify(list));
      })
      .catch(() => {}); // offline: keep what the phone remembers
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Never show one person's flags to another who signs in on the same phone.
  const flags = useMemo(() => (loaded.userId === userId ? loaded.flags : new Set<string>()), [loaded, userId]);
  return <FlagsContext.Provider value={flags}>{children}</FlagsContext.Provider>;
}

export function useFlag(key: FlagKey): boolean {
  return useContext(FlagsContext).has(key);
}
