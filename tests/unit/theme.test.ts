import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_PRESET_ID,
  SURFACE_PALETTE,
  THEME_PRESETS,
  THEME_STORAGE_KEY,
  auditThemeContrast,
  buildThemePreHydrationScript,
  channelsEqual,
  computeBrandCssVariables,
  contrastRatio,
  createDefaultThemePreference,
  deriveInkForSurface,
  exportThemeJson,
  hexToRgb,
  hslToRgb,
  importThemeJson,
  isStrictHex,
  normalizeHex,
  parseStoredThemePreference,
  relativeLuminance,
  resolveThemeMode,
  rgbToHex,
  rgbToHsl,
  selectAccessibleForeground,
  suggestAccessibleChannelColor,
} from '@/lib/theme';

describe('theme color math & WCAG 2.2 contrast', () => {
  it('normalizes valid 3- and 6-digit HEX strings and rejects CSS injection strings', () => {
    expect(normalizeHex('3461c2')).toBe('#3461C2');
    expect(normalizeHex(' #0f7b71 ')).toBe('#0F7B71');
    expect(normalizeHex('#abc')).toBe('#AABBCC');

    expect(normalizeHex('red')).toBeNull();
    expect(normalizeHex('var(--color-bg)')).toBeNull();
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('#GGGGGG')).toBeNull();

    expect(isStrictHex('#3461C2')).toBe(true);
    expect(isStrictHex('#3461c2')).toBe(true);
    expect(isStrictHex('#ABC')).toBe(false);
    expect(isStrictHex('3461C2')).toBe(false);
  });

  it('converts between HEX, RGB, and HSL consistently', () => {
    const rgb = hexToRgb('#3461C2');
    expect(rgb).toEqual({ r: 52, g: 97, b: 194 });
    expect(rgbToHex(rgb)).toBe('#3461C2');

    const hsl = rgbToHsl(rgb);
    expect(hsl.h).toBeGreaterThanOrEqual(215);
    expect(hsl.h).toBeLessThanOrEqual(225);

    const roundTripRgb = hslToRgb(hsl);
    expect(Math.abs(roundTripRgb.r - rgb.r)).toBeLessThanOrEqual(3);
    expect(Math.abs(roundTripRgb.g - rgb.g)).toBeLessThanOrEqual(3);
    expect(Math.abs(roundTripRgb.b - rgb.b)).toBeLessThanOrEqual(3);
  });

  it('computes accurate relative luminance and contrast ratio bounds', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 2);
    expect(contrastRatio('#3461C2', '#3461C2')).toBeCloseTo(1, 5);
  });

  it('selects accessible on-brand foregrounds and suggests AA-compliant fixes for low-contrast colors', () => {
    expect(selectAccessibleForeground('#3461C2').hex).toBe('#FFFFFF');
    expect(selectAccessibleForeground('#FACC15').hex).toBe('#020617');

    // Very light pastel fails UI contrast against white surface (#FFFFFF)
    const lightAudit = auditThemeContrast(
      { primary: '#E2E8F0', secondary: '#0F7B71', accent: '#AF5409' },
      'light',
    );
    expect(lightAudit.allUiChecksPass).toBe(false);
    expect(lightAudit.channels.primary.suggestedHex).not.toBeNull();

    const suggested = suggestAccessibleChannelColor('#E2E8F0', '#FFFFFF', 3.0);
    expect(contrastRatio(suggested, '#FFFFFF')).toBeGreaterThanOrEqual(3.0);
    expect(selectAccessibleForeground(suggested).passesAA).toBe(true);

    // Derived ink always achieves >= 4.5:1 on both light and dark surfaces
    const derivedOnDark = deriveInkForSurface('#3461C2', SURFACE_PALETTE.dark.surface, 4.5);
    expect(contrastRatio(derivedOnDark, SURFACE_PALETTE.dark.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('curated theme presets & semantic token derivation', () => {
  it('provides 6 distinct curated presets with Study Classic as default', () => {
    expect(THEME_PRESETS).toHaveLength(6);
    expect(DEFAULT_THEME_PRESET_ID).toBe('study-classic');
    const ids = new Set(THEME_PRESETS.map((preset) => preset.id));
    expect(ids.size).toBe(6);
  });

  it.each(THEME_PRESETS)(
    'validates WCAG 2.2 AA contrast for preset "$name" in both light and dark modes',
    (preset) => {
      for (const mode of ['light', 'dark'] as const) {
        const audit = auditThemeContrast(preset.channels, mode);
        expect(audit.allUiChecksPass).toBe(true);

        for (const report of Object.values(audit.channels)) {
          expect(report.onBrandPassesAA).toBe(true);
          expect(report.onBrandRatio).toBeGreaterThanOrEqual(4.5);
          expect(report.vsSurfaceUiPassesAA).toBe(true);
          expect(report.vsBgUiPassesAA).toBe(true);
          expect(report.derivedInkRatio).toBeGreaterThanOrEqual(4.5);
          expect(report.suggestedHex).toBeNull();
        }
      }
    },
  );

  it('derives all expected brand, foreground, ink, subtle, focus, and selection CSS variables', () => {
    const vars = computeBrandCssVariables(
      { primary: '#3461C2', secondary: '#0F7B71', accent: '#AF5409' },
      'light',
    );
    expect(vars['--color-brand-primary']).toBe('#3461C2');
    expect(vars['--color-brand-secondary']).toBe('#0F7B71');
    expect(vars['--color-brand-accent']).toBe('#AF5409');
    expect(vars['--color-brand-primary-fg']).toBe('#FFFFFF');
    expect(vars['--color-focus']).toMatch(/^#[0-9A-F]{6}$/);
    expect(vars['--color-selection']).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('theme mode resolution, ADR-0005 persistence & export/import', () => {
  it('resolves light, dark, and system theme modes deterministically', () => {
    expect(resolveThemeMode('light', true)).toBe('light');
    expect(resolveThemeMode('dark', false)).toBe('dark');
    expect(resolveThemeMode('system', true)).toBe('dark');
    expect(resolveThemeMode('system', false)).toBe('light');
  });

  it('round-trips valid ADR-0005 schemaVersion 1 theme JSON cleanly', () => {
    const base = createDefaultThemePreference('ocean');
    const custom = {
      ...base,
      mode: 'dark' as const,
      channels: {
        primary: '#1174a8',
        secondary: '#0f7b71',
        accent: '#5d54e6',
      },
    };

    const exported = exportThemeJson(custom);
    const imported = importThemeJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.preference.schemaVersion).toBe(1);
      expect(imported.preference.mode).toBe('dark');
      expect(imported.preference.presetId).toBe('ocean');
      expect(channelsEqual(imported.preference.channels, custom.channels)).toBe(
        true,
      );
      expect(imported.preference.channels.primary).toBe('#1174A8');
    }

    expect(parseStoredThemePreference(exported)).not.toBeNull();
  });

  it('rejects malformed, wrong-version, oversized, or CSS-injection JSON payloads', () => {
    expect(importThemeJson('').ok).toBe(false);
    expect(importThemeJson('{not-json').ok).toBe(false);
    expect(importThemeJson('[]').ok).toBe(false);
    expect(importThemeJson('x'.repeat(17000)).ok).toBe(false);

    // Wrong schema version
    const wrongVersion = importThemeJson(
      JSON.stringify({
        schemaVersion: 2,
        mode: 'light',
        presetId: null,
        channels: {
          primary: '#3461C2',
          secondary: '#0F7B71',
          accent: '#AF5409',
        },
      }),
    );
    expect(wrongVersion.ok).toBe(false);

    // CSS injection attempt
    const injection = importThemeJson(
      JSON.stringify({
        schemaVersion: 1,
        mode: 'light',
        presetId: null,
        channels: {
          primary: 'red; background: url(evil)',
          secondary: '#0F7B71',
          accent: '#AF5409',
        },
      }),
    );
    expect(injection.ok).toBe(false);

    // Unknown extra properties rejected by strict schema
    const extraKeys = importThemeJson(
      JSON.stringify({
        schemaVersion: 1,
        mode: 'light',
        presetId: null,
        channels: {
          primary: '#3461C2',
          secondary: '#0F7B71',
          accent: '#AF5409',
        },
        injectedScript: '<script>alert(1)</script>',
      }),
    );
    expect(extraKeys.ok).toBe(false);
    expect(parseStoredThemePreference('{"bad":true}')).toBeNull();
  });

  it('builds a safe pre-hydration bootstrap script with no eval or innerHTML', () => {
    const script = buildThemePreHydrationScript();
    expect(script).toContain(THEME_STORAGE_KEY);
    expect(script).toContain('--color-brand-primary');
    expect(script).not.toContain('eval(');
    expect(script).not.toContain('innerHTML');
    expect(script.length).toBeLessThan(1500);
  });
});
