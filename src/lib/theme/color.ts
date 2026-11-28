import type { HslColor, RgbColor } from './types';

export const STRICT_HEX_REGEX = /^#[0-9A-F]{6}$/;

const HEX_INPUT_REGEX = /^#?([0-9a-fA-F]{6})$/;
const SHORT_HEX_INPUT_REGEX = /^#?([0-9a-fA-F]{3})$/;

/**
 * Normalizes a 6-digit (or optional 3-digit) HEX color string to `#RRGGBB` uppercase.
 * Rejects CSS functions, whitespace inside tokens, or invalid characters.
 */
export function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  const sixMatch = HEX_INPUT_REGEX.exec(trimmed);
  if (sixMatch?.[1]) {
    return `#${sixMatch[1].toUpperCase()}`;
  }

  const threeMatch = SHORT_HEX_INPUT_REGEX.exec(trimmed);
  if (threeMatch?.[1]) {
    const [r, g, b] = threeMatch[1].toUpperCase().split('');
    if (r && g && b) {
      return `#${r}${r}${g}${g}${b}${b}`;
    }
  }

  return null;
}

/**
 * Strictly validates canonical `#RRGGBB` 6-digit HEX strings (used for ADR-0005 JSON import).
 */
export function isStrictHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    throw new Error(`Invalid HEX color: ${hex}`);
  }

  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const clampByte = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)));
  const toHex = (value: number) =>
    clampByte(value).toString(16).padStart(2, '0').toUpperCase();

  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function rgbToHsl(rgb: RgbColor): HslColor {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / delta) % 6;
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      default:
        h = (r - g) / delta + 4;
        break;
    }
    h *= 60;
    if (h < 0) {
      h += 360;
    }
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb(hsl: HslColor): RgbColor {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, hsl.s)) / 100;
  const l = Math.max(0, Math.min(100, hsl.l)) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (h < 60) {
    rPrime = c;
    gPrime = x;
  } else if (h < 120) {
    rPrime = x;
    gPrime = c;
  } else if (h < 180) {
    gPrime = c;
    bPrime = x;
  } else if (h < 240) {
    gPrime = x;
    bPrime = c;
  } else if (h < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  return {
    r: Math.round((rPrime + m) * 255),
    g: Math.round((gPrime + m) * 255),
    b: Math.round((bPrime + m) * 255),
  };
}

export function formatRgbString(rgb: RgbColor): string {
  return `${rgb.r}, ${rgb.g}, ${rgb.b}`;
}

export function formatHslString(hsl: HslColor): string {
  return `${hsl.h}° ${hsl.s}% ${hsl.l}%`;
}

/**
 * Computes WCAG 2.2 relative luminance in [0, 1].
 */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel: number): number => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : ((srgb + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Computes WCAG 2.2 contrast ratio in [1, 21].
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);

  return (lighter + 0.05) / (darker + 0.05);
}

export function mixHex(hexA: string, hexB: string, weightA: number): string {
  const w = Math.max(0, Math.min(1, weightA));
  const rgbA = hexToRgb(hexA);
  const rgbB = hexToRgb(hexB);

  return rgbToHex({
    r: rgbA.r * w + rgbB.r * (1 - w),
    g: rgbA.g * w + rgbB.g * (1 - w),
    b: rgbA.b * w + rgbB.b * (1 - w),
  });
}

/**
 * Automatically selects high-contrast foreground ink (`#FFFFFF` or `#020617`) for a fill color.
 */
export function selectAccessibleForeground(backgroundHex: string): {
  readonly hex: '#FFFFFF' | '#020617';
  readonly ratio: number;
  readonly passesAA: boolean;
} {
  const whiteRatio = contrastRatio(backgroundHex, '#FFFFFF');
  const darkRatio = contrastRatio(backgroundHex, '#020617');

  if (whiteRatio >= darkRatio) {
    return {
      hex: '#FFFFFF',
      ratio: whiteRatio,
      passesAA: whiteRatio >= 4.5,
    };
  }

  return {
    hex: '#020617',
    ratio: darkRatio,
    passesAA: darkRatio >= 4.5,
  };
}

/**
 * Adjusts lightness minimally along the original hue so derived text/focus ink
 * achieves `minContrast` (default 4.5:1 AA normal text) on the given surface.
 */
export function deriveInkForSurface(
  channelHex: string,
  surfaceHex: string,
  minContrast = 4.5,
): string {
  if (contrastRatio(channelHex, surfaceHex) >= minContrast) {
    return normalizeHex(channelHex) ?? channelHex;
  }

  const baseHsl = rgbToHsl(hexToRgb(channelHex));
  const surfaceLum = relativeLuminance(surfaceHex);
  const preferLighter = surfaceLum < 0.25;

  let bestHex = preferLighter ? '#E2E8F0' : '#0F172A';
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let l = 0; l <= 100; l += 1) {
    const candidate = rgbToHex(hslToRgb({ h: baseHsl.h, s: baseHsl.s, l }));
    const ratio = contrastRatio(candidate, surfaceHex);
    if (ratio >= minContrast) {
      const distance = Math.abs(l - baseHsl.l);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestHex = candidate;
      }
    }
  }

  return bestHex;
}

/**
 * Finds the closest HEX along the channel's hue & saturation that achieves BOTH:
 * 1) >= 4.5:1 contrast with its selected on-brand foreground (`#FFFFFF` or `#020617`)
 * 2) >= minSurfaceContrast against the active surface (default 3.0:1 UI / 4.5:1 text)
 */
export function suggestAccessibleChannelColor(
  channelHex: string,
  surfaceHex: string,
  minSurfaceContrast = 3.0,
): string {
  const baseHsl = rgbToHsl(hexToRgb(channelHex));
  let bestHex = normalizeHex(channelHex) ?? '#3461C2';
  let bestDistance = Number.POSITIVE_INFINITY;
  let found = false;

  for (let l = 5; l <= 95; l += 1) {
    const candidate = rgbToHex(hslToRgb({ h: baseHsl.h, s: baseHsl.s, l }));
    const fg = selectAccessibleForeground(candidate);
    const surfaceRatio = contrastRatio(candidate, surfaceHex);

    if (fg.passesAA && surfaceRatio >= minSurfaceContrast) {
      const distance = Math.abs(l - baseHsl.l);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestHex = candidate;
        found = true;
      }
    }
  }

  if (found) {
    return bestHex;
  }

  // Fallback if surface and extreme saturation conflict: adjust saturation down slightly
  for (let l = 10; l <= 90; l += 1) {
    const candidate = rgbToHex(
      hslToRgb({ h: baseHsl.h, s: Math.min(baseHsl.s, 75), l }),
    );
    const fg = selectAccessibleForeground(candidate);
    const surfaceRatio = contrastRatio(candidate, surfaceHex);
    if (fg.passesAA && surfaceRatio >= minSurfaceContrast) {
      return candidate;
    }
  }

  return relativeLuminance(surfaceHex) < 0.25 ? '#60A5FA' : '#1D4ED8';
}
