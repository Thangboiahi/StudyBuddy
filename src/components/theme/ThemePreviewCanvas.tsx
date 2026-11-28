'use client';

import type { CSSProperties } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Info,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  SURFACE_PALETTE,
  computeBrandCssVariables,
  type BrandChannels,
  type ResolvedThemeMode,
} from '@/lib/theme';

interface ThemePreviewCanvasProps {
  readonly channels: BrandChannels;
  readonly previewMode: ResolvedThemeMode;
  readonly onPreviewModeChange: (mode: ResolvedThemeMode) => void;
}

const WEEKLY_STUDY_DATA = [
  { day: 'Mon', planned: 45, completed: 40, focus: 25 },
  { day: 'Tue', planned: 60, completed: 55, focus: 35 },
  { day: 'Wed', planned: 50, completed: 35, focus: 20 },
  { day: 'Thu', planned: 70, completed: 65, focus: 45 },
  { day: 'Fri', planned: 55, completed: 50, focus: 30 },
] as const;

export function ThemePreviewCanvas({
  channels,
  previewMode,
  onPreviewModeChange,
}: ThemePreviewCanvasProps) {
  const surfaces = SURFACE_PALETTE[previewMode];
  const derivedVars = computeBrandCssVariables(channels, previewMode);

  const previewVars: CSSProperties = {
    '--color-bg': surfaces.bg,
    '--color-surface': surfaces.surface,
    '--color-surface-raised': surfaces.surfaceRaised,
    '--color-text': surfaces.text,
    '--color-text-muted': surfaces.textMuted,
    '--color-border': surfaces.border,
    '--color-divider': surfaces.divider,
    '--color-disabled': surfaces.disabled,
    '--color-disabled-text': surfaces.disabledText,
    '--color-success': surfaces.success,
    '--color-success-subtle': surfaces.successSubtle,
    '--color-success-ink': surfaces.successInk,
    '--color-warning': surfaces.warning,
    '--color-warning-subtle': surfaces.warningSubtle,
    '--color-warning-ink': surfaces.warningInk,
    '--color-danger': surfaces.danger,
    '--color-danger-subtle': surfaces.dangerSubtle,
    '--color-danger-ink': surfaces.dangerInk,
    '--color-info': surfaces.info,
    '--color-info-subtle': surfaces.infoSubtle,
    '--color-info-ink': surfaces.infoInk,
    ...derivedVars,
  } as CSSProperties;

  return (
    <section
      aria-labelledby="preview-canvas-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="preview-canvas-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text)]"
          >
            Live Light &amp; Dark Preview
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Inspects your current draft across surfaces, actions, focus rings,
            statuses, and charts.
          </p>
        </div>

        <div
          role="group"
          aria-label="Preview mode"
          className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1"
        >
          <button
            type="button"
            onClick={() => onPreviewModeChange('light')}
            aria-pressed={previewMode === 'light'}
            className={cn(
              'min-h-10 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
              previewMode === 'light'
                ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
            )}
          >
            Light Preview
          </button>
          <button
            type="button"
            onClick={() => onPreviewModeChange('dark')}
            aria-pressed={previewMode === 'dark'}
            className={cn(
              'min-h-10 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
              previewMode === 'dark'
                ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
            )}
          >
            Dark Preview
          </button>
        </div>
      </div>

      {/* Scoped Preview Stage */}
      <div
        style={previewVars}
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-[var(--color-text)] sm:p-5"
      >
        {/* Sample Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-divider)] pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-md"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <BookMarked className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Study Workspace</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
            <span
              className="rounded-md px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--color-brand-primary-subtle)',
                color: 'var(--color-brand-primary-ink)',
              }}
            >
              Planner
            </span>
            <span
              className="rounded-md px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--color-brand-secondary-subtle)',
                color: 'var(--color-brand-secondary-ink)',
              }}
            >
              Practice
            </span>
            <span className="px-2.5 py-1.5 text-[var(--color-text-muted)]">
              Notes
            </span>
          </div>
        </div>

        {/* Buttons & Focus Ring Showcase */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            className="min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            Primary Action
          </button>
          <button
            type="button"
            className="min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-brand-secondary)',
              color: 'var(--color-brand-secondary-fg)',
            }}
          >
            Secondary Action
          </button>
          <button
            type="button"
            className="min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-brand-accent)',
              color: 'var(--color-brand-accent-fg)',
            }}
          >
            Accent Highlight
          </button>
          <button
            type="button"
            className="min-h-10 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-surface)',
              color: 'var(--color-text)',
              outline: '2px solid var(--color-focus)',
              outlineOffset: '2px',
            }}
          >
            Focused Control
          </button>
          <button
            type="button"
            disabled
            className="min-h-10 cursor-not-allowed rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-disabled)',
              color: 'var(--color-disabled-text)',
            }}
          >
            Disabled
          </button>
        </div>

        {/* Sample Content Card + Token-Driven SVG Chart */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              Biology · Cellular Respiration · Target 45 min
            </p>
            <h3 className="mt-1.5 text-sm font-semibold text-[var(--color-text)]">
              Krebs Cycle &amp; Oxidative Phosphorylation
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-[var(--color-text-muted)]">
              Body prose remains grounded on neutral surfaces while{' '}
              <span
                className="font-semibold underline underline-offset-2"
                style={{ color: 'var(--color-brand-primary-ink)' }}
              >
                key semantic links
              </span>{' '}
              and{' '}
              <span
                className="font-semibold"
                style={{ color: 'var(--color-brand-accent-ink)' }}
              >
                priority callouts
              </span>{' '}
              preserve WCAG AA readability.
            </p>

            {/* Non-hue-only status indicators */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs font-medium">
              <div
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-success-subtle)',
                  color: 'var(--color-success-ink)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>On Track</span>
              </div>
              <div
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-warning-subtle)',
                  color: 'var(--color-warning-ink)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Review Due</span>
              </div>
              <div
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-danger-subtle)',
                  color: 'var(--color-danger-ink)',
                }}
              >
                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Missed Block</span>
              </div>
              <div
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-info-subtle)',
                  color: 'var(--color-info-ink)',
                }}
              >
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Synced Plan</span>
              </div>
            </div>
          </article>

          {/* Lightweight Token-Driven SVG Mini Chart */}
          <figure className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <figcaption className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--color-text)]">
                Weekly Study Minutes
              </span>
              <span className="flex items-center gap-3 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: 'var(--color-brand-primary)' }}
                  />
                  Planned
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: 'var(--color-brand-secondary)' }}
                  />
                  Done
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: 'var(--color-brand-accent)' }}
                  />
                  Focus
                </span>
              </span>
            </figcaption>

            <svg
              role="img"
              aria-label="Bar chart showing planned, completed, and focus study minutes Monday through Friday"
              viewBox="0 0 320 130"
              className="mt-3 h-32 w-full"
            >
              <line
                x1="20"
                y1="104"
                x2="308"
                y2="104"
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              {WEEKLY_STUDY_DATA.map((entry, idx) => {
                const groupX = 30 + idx * 56;
                const scale = 1.1;
                const pH = entry.planned * scale;
                const cH = entry.completed * scale;
                const fH = entry.focus * scale;
                return (
                  <g key={entry.day}>
                    <rect
                      x={groupX}
                      y={104 - pH}
                      width="11"
                      height={pH}
                      rx="2"
                      fill="var(--color-brand-primary)"
                    />
                    <rect
                      x={groupX + 13}
                      y={104 - cH}
                      width="11"
                      height={cH}
                      rx="2"
                      fill="var(--color-brand-secondary)"
                    />
                    <rect
                      x={groupX + 26}
                      y={104 - fH}
                      width="11"
                      height={fH}
                      rx="2"
                      fill="var(--color-brand-accent)"
                    />
                    <text
                      x={groupX + 18}
                      y="120"
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--color-text-muted)"
                    >
                      {entry.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </figure>
        </div>
      </div>
    </section>
  );
}
