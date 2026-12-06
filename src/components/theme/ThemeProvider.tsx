'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  THEME_PRESETS,
  THEME_STORAGE_KEY,
  computeBrandCssVariables,
  createDefaultThemePreference,
  getPresetById,
  parseStoredThemePreference,
  resolveThemeMode,
  serializeThemePreference,
  type BrandChannels,
  type PresetId,
  type ResolvedThemeMode,
  type ThemeMode,
  type ThemePreferenceV1,
  type ThemePreset,
} from '@/lib/theme';

interface ThemeContextValue {
  readonly preference: ThemePreferenceV1;
  readonly resolvedMode: ResolvedThemeMode;
  readonly systemPrefersDark: boolean;
  readonly presets: readonly ThemePreset[];
  readonly mounted: boolean;
  readonly setMode: (mode: ThemeMode) => void;
  readonly applyPreset: (presetId: PresetId) => void;
  readonly applyCustomTheme: (
    channels: BrandChannels,
    mode?: ThemeMode,
    presetId?: PresetId | null,
  ) => void;
  readonly replacePreference: (next: ThemePreferenceV1) => void;
  readonly resetToDefault: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const SERVER_PREFERENCE_SNAPSHOT: ThemePreferenceV1 = Object.freeze({
  ...createDefaultThemePreference(),
  updatedAt: '2026-11-28T00:00:00.000Z',
});

let cachedClientPreference: ThemePreferenceV1 | null = null;
const preferenceListeners = new Set<() => void>();

function readInitialClientPreference(): ThemePreferenceV1 {
  if (typeof window === 'undefined') {
    return SERVER_PREFERENCE_SNAPSHOT;
  }
  try {
    const parsed = parseStoredThemePreference(
      window.localStorage.getItem(THEME_STORAGE_KEY),
    );
    return parsed ?? SERVER_PREFERENCE_SNAPSHOT;
  } catch {
    return SERVER_PREFERENCE_SNAPSHOT;
  }
}

function getPreferenceSnapshot(): ThemePreferenceV1 {
  if (cachedClientPreference === null) {
    cachedClientPreference = readInitialClientPreference();
  }
  return cachedClientPreference;
}

function getServerPreferenceSnapshot(): ThemePreferenceV1 {
  return SERVER_PREFERENCE_SNAPSHOT;
}

function writeClientPreference(next: ThemePreferenceV1): void {
  cachedClientPreference = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        serializeThemePreference(next),
      );
    } catch {
      // Ignore storage quota or private-mode exceptions gracefully.
    }
  }
  for (const listener of preferenceListeners) {
    listener();
  }
}

function subscribePreference(listener: () => void): () => void {
  preferenceListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      cachedClientPreference = readInitialClientPreference();
      for (const sub of preferenceListeners) {
        sub();
      }
    }
  };

  window.addEventListener('storage', handleStorage);
  return () => {
    preferenceListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function subscribeMounted(): () => void {
  return () => {};
}

function subscribeSystemDark(listener: () => void): () => void {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', listener);
  return () => {
    mediaQuery.removeEventListener('change', listener);
  };
}

function getSystemDarkSnapshot(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getServerDarkSnapshot(): boolean {
  return false;
}

function applyDomTheme(
  channels: BrandChannels,
  resolvedMode: ResolvedThemeMode,
): void {
  const root = document.documentElement;
  root.classList.toggle('dark', resolvedMode === 'dark');
  root.setAttribute('data-theme', resolvedMode);
  root.style.colorScheme = resolvedMode;

  const variables = computeBrandCssVariables(channels, resolvedMode);
  for (const [token, value] of Object.entries(variables)) {
    root.style.setProperty(token, value);
  }
}

export function ThemeProvider({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false,
  );
  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getServerDarkSnapshot,
  );
  const preference = useSyncExternalStore(
    subscribePreference,
    getPreferenceSnapshot,
    getServerPreferenceSnapshot,
  );

  const resolvedMode = useMemo(
    () => resolveThemeMode(preference.mode, systemPrefersDark),
    [preference.mode, systemPrefersDark],
  );

  useEffect(() => {
    applyDomTheme(preference.channels, resolvedMode);
  }, [preference.channels, resolvedMode]);

  const setMode = useCallback((mode: ThemeMode) => {
    const current = getPreferenceSnapshot();
    writeClientPreference({
      ...current,
      mode,
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const applyPreset = useCallback((presetId: PresetId) => {
    const current = getPreferenceSnapshot();
    const preset = getPresetById(presetId);
    writeClientPreference({
      schemaVersion: 1,
      mode: current.mode,
      presetId: preset.id,
      channels: { ...preset.channels },
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const applyCustomTheme = useCallback(
    (
      channels: BrandChannels,
      mode?: ThemeMode,
      presetId: PresetId | null = null,
    ) => {
      const current = getPreferenceSnapshot();
      writeClientPreference({
        schemaVersion: 1,
        mode: mode ?? current.mode,
        presetId,
        channels: {
          primary: channels.primary.toUpperCase(),
          secondary: channels.secondary.toUpperCase(),
          accent: channels.accent.toUpperCase(),
        },
        updatedAt: new Date().toISOString(),
      });
    },
    [],
  );

  const replacePreference = useCallback((next: ThemePreferenceV1) => {
    writeClientPreference(next);
  }, []);

  const resetToDefault = useCallback(() => {
    writeClientPreference(createDefaultThemePreference());
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedMode,
      systemPrefersDark,
      presets: THEME_PRESETS,
      mounted,
      setMode,
      applyPreset,
      applyCustomTheme,
      replacePreference,
      resetToDefault,
    }),
    [
      preference,
      resolvedMode,
      systemPrefersDark,
      mounted,
      setMode,
      applyPreset,
      applyCustomTheme,
      replacePreference,
      resetToDefault,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
