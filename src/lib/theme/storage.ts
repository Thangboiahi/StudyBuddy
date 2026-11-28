import { z } from 'zod';
import { isStrictHex } from './color';
import {
  DEFAULT_THEME_PRESET_ID,
  getPresetById,
  isPresetId,
} from './presets';
import type {
  BrandChannels,
  PresetId,
  ResolvedThemeMode,
  ThemeImportResult,
  ThemeMode,
  ThemePreferenceV1,
} from './types';

export const THEME_STORAGE_KEY = 'asb.theme.v1';
export const THEME_EXPORT_FILENAME = 'studybuddy-theme.json';

const strictHexSchema = z
  .string()
  .refine((val) => isStrictHex(val), {
    message: 'Color must be a 6-digit #RRGGBB HEX value',
  })
  .transform((val) => val.toUpperCase());

const themePreferenceV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    mode: z.enum(['light', 'dark', 'system']),
    presetId: z
      .string()
      .nullable()
      .transform((val): PresetId | null => (isPresetId(val) ? val : null)),
    channels: z
      .object({
        primary: strictHexSchema,
        secondary: strictHexSchema,
        accent: strictHexSchema,
      })
      .strict(),
    updatedAt: z
      .string()
      .optional()
      .transform((val) =>
        val && !Number.isNaN(Date.parse(val))
          ? val
          : new Date().toISOString(),
      ),
  })
  .strict();

export function createDefaultThemePreference(
  presetId: PresetId = DEFAULT_THEME_PRESET_ID,
): ThemePreferenceV1 {
  const preset = getPresetById(presetId);
  return {
    schemaVersion: 1,
    mode: 'system',
    presetId: preset.id,
    channels: { ...preset.channels },
    updatedAt: new Date().toISOString(),
  };
}

export function resolveThemeMode(
  mode: ThemeMode,
  systemPrefersDark: boolean,
): ResolvedThemeMode {
  if (mode === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return mode;
}

export function channelsEqual(a: BrandChannels, b: BrandChannels): boolean {
  return (
    a.primary.toUpperCase() === b.primary.toUpperCase() &&
    a.secondary.toUpperCase() === b.secondary.toUpperCase() &&
    a.accent.toUpperCase() === b.accent.toUpperCase()
  );
}

export function parseStoredThemePreference(
  raw: string | null,
): ThemePreferenceV1 | null {
  if (!raw || raw.trim().length === 0) {
    return null;
  }

  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = themePreferenceV1Schema.safeParse(parsedJson);
    if (!result.success) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

export function serializeThemePreference(pref: ThemePreferenceV1): string {
  const cleanPayload: ThemePreferenceV1 = {
    schemaVersion: 1,
    mode: pref.mode,
    presetId: pref.presetId,
    channels: {
      primary: pref.channels.primary.toUpperCase(),
      secondary: pref.channels.secondary.toUpperCase(),
      accent: pref.channels.accent.toUpperCase(),
    },
    updatedAt: pref.updatedAt,
  };

  return JSON.stringify(cleanPayload, null, 2);
}

export function exportThemeJson(pref: ThemePreferenceV1): string {
  return serializeThemePreference(pref);
}

export function importThemeJson(rawJson: string): ThemeImportResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Theme JSON payload is empty.' };
  }

  if (rawJson.length > 16384) {
    return { ok: false, error: 'Theme JSON payload exceeds size limit.' };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (
    typeof parsedJson !== 'object' ||
    parsedJson === null ||
    Array.isArray(parsedJson)
  ) {
    return { ok: false, error: 'Theme payload must be a JSON object.' };
  }

  const versionCandidate = (parsedJson as { schemaVersion?: unknown })
    .schemaVersion;
  if (versionCandidate !== 1) {
    return {
      ok: false,
      error: 'Unsupported or missing schemaVersion (expected schemaVersion: 1).',
    };
  }

  const result = themePreferenceV1Schema.safeParse(parsedJson);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      ok: false,
      error: firstIssue
        ? `${firstIssue.path.join('.') || 'payload'}: ${firstIssue.message}`
        : 'Theme JSON failed schema validation.',
    };
  }

  return {
    ok: true,
    preference: {
      ...result.data,
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Deterministic, CSP-friendly pre-hydration bootstrap script (<1.5 KB).
 * Reads `localStorage['asb.theme.v1']`, validates mode & strict 6-digit HEX channels,
 * and applies `.dark`, `data-theme`, `colorScheme`, and `--color-brand-*` before first paint.
 * Never touches `innerHTML` or `eval`.
 */
export function buildThemePreHydrationScript(): string {
  const fallback = getPresetById(DEFAULT_THEME_PRESET_ID).channels;
  return `(function(){try{var k='${THEME_STORAGE_KEY}';var hex=/^#[0-9A-Fa-f]{6}$/;var raw=localStorage.getItem(k);var p=raw?JSON.parse(raw):null;var m=p&&(p.mode==='light'||p.mode==='dark'||p.mode==='system')?p.mode:'system';var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var r=m==='system'?(sysDark?'dark':'light'):m;var d=document.documentElement;d.classList.toggle('dark',r==='dark');d.setAttribute('data-theme',r);d.style.colorScheme=r;var ch=(p&&p.channels)||{};var pr=hex.test(ch.primary)?ch.primary:'${fallback.primary}';var sc=hex.test(ch.secondary)?ch.secondary:'${fallback.secondary}';var ac=hex.test(ch.accent)?ch.accent:'${fallback.accent}';function lum(h){var a=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)].map(function(c){c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2];}function fg(h){var l=lum(h);return(1.05/(l+0.05))>=((l+0.05)/0.0514)?'#FFFFFF':'#020617';}d.style.setProperty('--color-brand-primary',pr);d.style.setProperty('--color-brand-secondary',sc);d.style.setProperty('--color-brand-accent',ac);d.style.setProperty('--color-brand-primary-fg',fg(pr));d.style.setProperty('--color-brand-secondary-fg',fg(sc));d.style.setProperty('--color-brand-accent-fg',fg(ac));}catch(_){}})();`;
}
