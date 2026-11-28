import type {
  BrandChannelKey,
  BrandChannels,
  ChannelContrastReport,
  PresetId,
  ResolvedThemeMode,
  ThemeContrastAudit,
  ThemePreset,
} from './types';
import {
  contrastRatio,
  deriveInkForSurface,
  mixHex,
  selectAccessibleForeground,
  suggestAccessibleChannelColor,
} from './color';

export const DEFAULT_THEME_PRESET_ID: PresetId = 'study-classic';

/**
 * Six curated presets defined in Master Blueprint §5.3.
 * Every channel in every preset is verified to achieve >= 4.5:1 with its on-brand
 * foreground AND >= 3.0:1 UI / >= 4.5:1 derived ink across both light and dark surfaces.
 */
export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'study-classic',
    name: 'Study Classic',
    description: 'Calm cobalt, steady teal, and focused amber.',
    recommendedMode: 'light',
    channels: {
      primary: '#3461C2',
      secondary: '#0F7B71',
      accent: '#AF5409',
    },
  },
  {
    id: 'deep-focus',
    name: 'Deep Focus',
    description: 'Low-glare indigo paired with slate cyan and muted copper.',
    recommendedMode: 'dark',
    channels: {
      primary: '#3E6DD4',
      secondary: '#3B6F8C',
      accent: '#AA560C',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    description: 'Cool analytical marine blue, sea teal, and deep iris.',
    recommendedMode: 'light',
    channels: {
      primary: '#1174A8',
      secondary: '#0F7B71',
      accent: '#5D54E6',
    },
  },
  {
    id: 'forest',
    name: 'Forest',
    description: 'Grounded evergreen, sage pine, and warm earth highlight.',
    recommendedMode: 'light',
    channels: {
      primary: '#1E7D44',
      secondary: '#367A59',
      accent: '#A8570A',
    },
  },
  {
    id: 'sunrise',
    name: 'Sunrise',
    description: 'Warm terracotta, plum berry, and energetic ochre.',
    recommendedMode: 'light',
    channels: {
      primary: '#C44816',
      secondary: '#BF2869',
      accent: '#AF5409',
    },
  },
  {
    id: 'monochrome-accent',
    name: 'Monochrome Accent',
    description: 'Restrained cool slate neutrals with a crisp cobalt accent.',
    recommendedMode: 'light',
    channels: {
      primary: '#5D697A',
      secondary: '#677385',
      accent: '#3461C2',
    },
  },
] as const;

export const SURFACE_PALETTE: Record<
  ResolvedThemeMode,
  {
    readonly bg: string;
    readonly surface: string;
    readonly surfaceRaised: string;
    readonly overlay: string;
    readonly text: string;
    readonly textMuted: string;
    readonly border: string;
    readonly divider: string;
    readonly success: string;
    readonly successFg: string;
    readonly successSubtle: string;
    readonly successInk: string;
    readonly warning: string;
    readonly warningFg: string;
    readonly warningSubtle: string;
    readonly warningInk: string;
    readonly danger: string;
    readonly dangerFg: string;
    readonly dangerSubtle: string;
    readonly dangerInk: string;
    readonly info: string;
    readonly infoFg: string;
    readonly infoSubtle: string;
    readonly infoInk: string;
    readonly disabled: string;
    readonly disabledText: string;
  }
> = {
  light: {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceRaised: '#F1F5F9',
    overlay: '#FFFFFF',
    text: '#0F172A',
    textMuted: '#475569',
    border: '#CBD5E1',
    divider: '#E2E8F0',
    success: '#15803D',
    successFg: '#FFFFFF',
    successSubtle: '#DCFCE7',
    successInk: '#166534',
    warning: '#B45309',
    warningFg: '#FFFFFF',
    warningSubtle: '#FEF3C7',
    warningInk: '#92400E',
    danger: '#B91C1C',
    dangerFg: '#FFFFFF',
    dangerSubtle: '#FEE2E2',
    dangerInk: '#991B1B',
    info: '#0369A1',
    infoFg: '#FFFFFF',
    infoSubtle: '#E0F2FE',
    infoInk: '#075985',
    disabled: '#E2E8F0',
    disabledText: '#64748B',
  },
  dark: {
    bg: '#0B1120',
    surface: '#111827',
    surfaceRaised: '#1E293B',
    overlay: '#162032',
    text: '#F8FAFC',
    textMuted: '#CBD5E1',
    border: '#334155',
    divider: '#1E293B',
    success: '#22C55E',
    successFg: '#022C22',
    successSubtle: '#0D2D1E',
    successInk: '#86EFAC',
    warning: '#F59E0B',
    warningFg: '#1F1300',
    warningSubtle: '#33240B',
    warningInk: '#FDE68A',
    danger: '#F87171',
    dangerFg: '#2B0909',
    dangerSubtle: '#35161B',
    dangerInk: '#FECACA',
    info: '#38BDF8',
    infoFg: '#082F49',
    infoSubtle: '#102A3C',
    infoInk: '#BAE6FD',
    disabled: '#1E293B',
    disabledText: '#94A3B8',
  },
};

export function getPresetById(id: PresetId): ThemePreset {
  const match = THEME_PRESETS.find((preset) => preset.id === id);
  return match ?? THEME_PRESETS[0]!;
}

export function isPresetId(value: unknown): value is PresetId {
  return (
    typeof value === 'string' &&
    THEME_PRESETS.some((preset) => preset.id === value)
  );
}

export function computeBrandCssVariables(
  channels: BrandChannels,
  mode: ResolvedThemeMode,
): Record<string, string> {
  const surfaces = SURFACE_PALETTE[mode];
  const primaryFg = selectAccessibleForeground(channels.primary).hex;
  const secondaryFg = selectAccessibleForeground(channels.secondary).hex;
  const accentFg = selectAccessibleForeground(channels.accent).hex;

  const primaryInk = deriveInkForSurface(channels.primary, surfaces.surface, 4.5);
  const secondaryInk = deriveInkForSurface(
    channels.secondary,
    surfaces.surface,
    4.5,
  );
  const accentInk = deriveInkForSurface(channels.accent, surfaces.surface, 4.5);

  const subtleMixWeight = mode === 'dark' ? 0.22 : 0.11;

  return {
    '--color-brand-primary': channels.primary,
    '--color-brand-secondary': channels.secondary,
    '--color-brand-accent': channels.accent,
    '--color-brand-primary-fg': primaryFg,
    '--color-brand-secondary-fg': secondaryFg,
    '--color-brand-accent-fg': accentFg,
    '--color-brand-primary-ink': primaryInk,
    '--color-brand-secondary-ink': secondaryInk,
    '--color-brand-accent-ink': accentInk,
    '--color-brand-primary-subtle': mixHex(
      channels.primary,
      surfaces.surface,
      subtleMixWeight,
    ),
    '--color-brand-secondary-subtle': mixHex(
      channels.secondary,
      surfaces.surface,
      subtleMixWeight,
    ),
    '--color-brand-accent-subtle': mixHex(
      channels.accent,
      surfaces.surface,
      subtleMixWeight,
    ),
    '--color-focus': primaryInk,
    '--color-selection': mixHex(
      channels.primary,
      surfaces.surface,
      mode === 'dark' ? 0.34 : 0.18,
    ),
  };
}

function buildChannelReport(
  channel: BrandChannelKey,
  hex: string,
  mode: ResolvedThemeMode,
): ChannelContrastReport {
  const surfaces = SURFACE_PALETTE[mode];
  const fg = selectAccessibleForeground(hex);
  const vsSurfaceRatio = contrastRatio(hex, surfaces.surface);
  const vsBgRatio = contrastRatio(hex, surfaces.bg);
  const derivedInkHex = deriveInkForSurface(hex, surfaces.surface, 4.5);
  const derivedInkRatio = contrastRatio(derivedInkHex, surfaces.surface);

  const vsSurfaceUiPassesAA = vsSurfaceRatio >= 3.0;
  const vsSurfaceTextPassesAA = vsSurfaceRatio >= 4.5;
  const vsBgUiPassesAA = vsBgRatio >= 3.0;

  const passesCoreUi =
    fg.passesAA && vsSurfaceUiPassesAA && vsBgUiPassesAA;

  return {
    channel,
    hex,
    onBrandForeground: fg.hex,
    onBrandRatio: fg.ratio,
    onBrandPassesAA: fg.passesAA,
    vsSurfaceRatio,
    vsSurfaceUiPassesAA,
    vsSurfaceTextPassesAA,
    vsBgRatio,
    vsBgUiPassesAA,
    derivedInkHex,
    derivedInkRatio,
    suggestedHex: passesCoreUi
      ? null
      : suggestAccessibleChannelColor(hex, surfaces.surface, 3.0),
  };
}

export function auditThemeContrast(
  channels: BrandChannels,
  mode: ResolvedThemeMode,
): ThemeContrastAudit {
  const surfaces = SURFACE_PALETTE[mode];
  const primaryReport = buildChannelReport('primary', channels.primary, mode);
  const secondaryReport = buildChannelReport(
    'secondary',
    channels.secondary,
    mode,
  );
  const accentReport = buildChannelReport('accent', channels.accent, mode);

  const allUiChecksPass =
    primaryReport.suggestedHex === null &&
    secondaryReport.suggestedHex === null &&
    accentReport.suggestedHex === null;

  return {
    mode,
    surfaceHex: surfaces.surface,
    bgHex: surfaces.bg,
    allUiChecksPass,
    channels: {
      primary: primaryReport,
      secondary: secondaryReport,
      accent: accentReport,
    },
  };
}
