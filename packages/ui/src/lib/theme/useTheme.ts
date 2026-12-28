import { useStorage } from '@ermnvldmr/stl';
import { useEffect, useSyncExternalStore } from 'react';

import { themeStorage } from './storage';

import type { ThemePreference } from './storage';

/**
 * Result of the useTheme hook.
 */
export interface UseThemeResult {
  /** The current theme preference ('light', 'dark', or 'system') */
  preference: ThemePreference;
  /** Update the theme preference */
  setPreference: (value: ThemePreference) => void;
  /** The theme actually applied to the UI ('light' or 'dark') */
  resolvedTheme: 'light' | 'dark';
}

const darkModeQuery = '(prefers-color-scheme: dark)';

/**
 * Keeps the switch and document theme in sync with OS changes.
 * @example
 * const unsubscribe = subscribeToSystemTheme(refresh);
 */
function subscribeToSystemTheme(notify: () => void) {
  const media = window.matchMedia(darkModeQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

/**
 * A hook for managing and synchronizing the application theme.
 *
 * It handles the DOM class updates, localStorage persistence, and
 * listens for system preference changes when in 'system' mode.
 *
 * @returns An object containing the current preference and setter.
 * @example
 * ```tsx
 * const { preference, setPreference } = useTheme();
 * ```
 */
export function useTheme(): UseThemeResult {
  const [preference, setPreference] = useStorage(themeStorage);

  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    () => window.matchMedia(darkModeQuery).matches,
    () => null
  );
  const isDark = preference === 'dark' || (preference === 'system' && systemDark);

  useEffect(() => {
    // Leave the theme applied by the head script intact until hydration finishes.
    if (isDark !== null) {
      document.documentElement.classList.toggle('dark', isDark);
    }
  }, [isDark]);

  return { preference, setPreference, resolvedTheme: isDark ? 'dark' : 'light' };
}
