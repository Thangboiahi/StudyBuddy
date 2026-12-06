import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type DataVizTone =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger';

const TONE_STROKE_VAR: Readonly<Record<DataVizTone, string>> = {
  primary: 'var(--color-brand-primary)',
  secondary: 'var(--color-brand-secondary)',
  accent: 'var(--color-brand-accent)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
};

const TONE_BG_CLASS: Readonly<Record<DataVizTone, string>> = {
  primary: 'bg-[var(--color-brand-primary)]',
  secondary: 'bg-[var(--color-brand-secondary)]',
  accent: 'bg-[var(--color-brand-accent)]',
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
  danger: 'bg-[var(--color-danger)]',
};

const TONE_BADGE_CLASS: Readonly<Record<DataVizTone, string>> = {
  primary:
    'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]',
  secondary:
    'bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]',
  accent:
    'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]',
  success: 'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]',
  warning: 'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]',
  danger: 'bg-[var(--color-danger-subtle)] text-[var(--color-danger-ink)]',
};

function clampPercentage(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0;
  }
  const ratio = (value / max) * 100;
  return Math.max(0, Math.min(100, Math.round(ratio)));
}

export interface ProgressRingProps {
  readonly value: number;
  readonly max?: number;
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly label: string;
  readonly sublabel?: string;
  readonly tone?: DataVizTone;
  readonly className?: string;
}

export function ProgressRing({
  value,
  max = 100,
  size = 64,
  strokeWidth = 6,
  label,
  sublabel,
  tone = 'primary',
  className,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 100;
  const clampedValue = Math.max(0, Math.min(safeMax, value));
  const pct = clampPercentage(clampedValue, safeMax);

  const center = size / 2;
  const radius = Math.max(4, center - strokeWidth / 2 - 1);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(clampedValue)}
        className="relative inline-flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--color-divider)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={TONE_STROKE_VAR[tone]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none"
          />
        </svg>
        <span className="absolute text-xs font-bold tabular-nums text-[var(--color-text)]">
          {pct}%
        </span>
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--color-text)]">{label}</p>
        {sublabel ? (
          <p className="text-xs text-[var(--color-text-muted)]">{sublabel}</p>
        ) : null}
      </div>
    </div>
  );
}

export interface MasteryBarProps {
  readonly label: string;
  readonly value: number;
  readonly max?: number;
  readonly threshold?: number;
  readonly meta?: string;
  readonly tone?: DataVizTone;
  readonly className?: string;
}

export function MasteryBar({
  label,
  value,
  max = 100,
  threshold,
  meta,
  tone = 'secondary',
  className,
}: MasteryBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clampedValue = Math.max(0, Math.min(safeMax, value));
  const pct = clampPercentage(clampedValue, safeMax);
  const thresholdPct =
    typeof threshold === 'number'
      ? clampPercentage(threshold, safeMax)
      : null;

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs sm:text-sm">
        <span className="font-medium text-[var(--color-text)]">{label}</span>
        <span className="font-semibold tabular-nums text-[var(--color-text-muted)]">
          {pct}%{meta ? ` · ${meta}` : ''}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(clampedValue)}
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none',
            TONE_BG_CLASS[tone],
          )}
          style={{ width: `${pct}%` }}
        />
        {thresholdPct !== null ? (
          <span
            aria-hidden="true"
            title={`Target threshold ${thresholdPct}%`}
            className="absolute inset-y-0 w-0.5 bg-[var(--color-text)]/45"
            style={{ left: `${thresholdPct}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}

export interface MetricStatTileProps {
  readonly label: string;
  readonly value: string | number;
  readonly caption?: string;
  readonly badge?: string;
  readonly icon?: ReactNode;
  readonly tone?: DataVizTone;
  readonly className?: string;
}

export function MetricStatTile({
  label,
  value,
  caption,
  badge,
  icon,
  tone = 'primary',
  className,
}: MetricStatTileProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">
          {label}
        </span>
        {icon ? (
          <span
            className={cn(
              'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
              TONE_BADGE_CLASS[tone],
            )}
          >
            {icon}
          </span>
        ) : badge ? (
          <span
            className={cn(
              'inline-flex shrink-0 items-center rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-semibold',
              TONE_BADGE_CLASS[tone],
            )}
          >
            {badge}
          </span>
        ) : null}
      </div>

      <div className="mt-3">
        <p className="text-2xl font-bold tracking-tight tabular-nums text-[var(--color-text)] sm:text-3xl">
          {value}
        </p>
        {caption ? (
          <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
}
