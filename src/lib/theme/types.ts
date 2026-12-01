export type ThemeMode = 'light' | 'dark' | 'system';

export type ResolvedThemeMode = 'light' | 'dark';

export type BrandChannelKey = 'primary' | 'secondary' | 'accent';

export type PresetId =
  | 'study-classic'
  | 'deep-focus'
  | 'ocean'
  | 'forest'
  | 'sunrise'
  | 'monochrome-accent';

export interface BrandChannels {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
}

export interface ThemePreset {
  readonly id: PresetId;
  readonly name: string;
  readonly description: string;
  readonly recommendedMode: ResolvedThemeMode;
  readonly channels: BrandChannels;
}

export interface ThemePreferenceV1 {
  readonly schemaVersion: 1;
  readonly mode: ThemeMode;
  readonly presetId: PresetId | null;
  readonly channels: BrandChannels;
  readonly updatedAt: string;
}

export type ThemePreferenceDocument = ThemePreferenceV1;

export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface HslColor {
  readonly h: number;
  readonly s: number;
  readonly l: number;
}

export interface ChannelContrastReport {
  readonly channel: BrandChannelKey;
  readonly hex: string;
  readonly onBrandForeground: '#FFFFFF' | '#020617';
  readonly onBrandRatio: number;
  readonly onBrandPassesAA: boolean;
  readonly vsSurfaceRatio: number;
  readonly vsSurfaceUiPassesAA: boolean;
  readonly vsSurfaceTextPassesAA: boolean;
  readonly vsBgRatio: number;
  readonly vsBgUiPassesAA: boolean;
  readonly derivedInkHex: string;
  readonly derivedInkRatio: number;
  readonly suggestedHex: string | null;
}

export interface ThemeContrastAudit {
  readonly mode: ResolvedThemeMode;
  readonly surfaceHex: string;
  readonly bgHex: string;
  readonly allUiChecksPass: boolean;
  readonly channels: Record<BrandChannelKey, ChannelContrastReport>;
}

export type ThemeImportResult =
  | {
      readonly ok: true;
      readonly preference: ThemePreferenceV1;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };
