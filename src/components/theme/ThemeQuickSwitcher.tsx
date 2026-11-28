'use client';

import Link from 'next/link';
import { Monitor, Moon, Palette, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ThemeMode } from '@/lib/theme';
import { useTheme } from './ThemeProvider';

const MODE_OPTIONS: ReadonlyArray<{
  readonly value: ThemeMode;
  readonly label: string;
  readonly icon: typeof Sun;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeQuickSwitcher() {
  const { preference, resolvedMode, presets, setMode, applyPreset } = useTheme();

  return (
    <section
      aria-labelledby="theme-switcher-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="theme-switcher-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text)]"
          >
            Three-Primary-Colour Theme System
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Active mode: {preference.mode === 'system' ? `System (${resolvedMode})` : preference.mode}
            {' · '}
            6 WCAG 2.2 AA curated presets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Theme mode"
            className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1"
          >
            {MODE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = preference.mode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/theme"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
          >
            <Palette className="h-4 w-4 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
            <span>Open Theme Editor</span>
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {presets.map((preset) => {
          const isSelected = preference.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              aria-pressed={isSelected}
              className={cn(
                'flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                isSelected
                  ? 'border-[var(--color-brand-primary-ink)] bg-[var(--color-brand-primary-subtle)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[var(--color-text)]">
                  {preset.name}
                </span>
                <span className="block truncate text-xs text-[var(--color-text-muted)]">
                  {preset.description}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                <span
                  className="h-4 w-4 rounded border border-black/15"
                  style={{ backgroundColor: preset.channels.primary }}
                />
                <span
                  className="h-4 w-4 rounded border border-black/15"
                  style={{ backgroundColor: preset.channels.secondary }}
                />
                <span
                  className="h-4 w-4 rounded border border-black/15"
                  style={{ backgroundColor: preset.channels.accent }}
                />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
