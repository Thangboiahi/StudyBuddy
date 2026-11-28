'use client';

import { useState } from 'react';
import { CheckCircle2, CloudOff, Info, Loader2, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { StudyBuddyLogo, type LogoStatus } from './StudyBuddyLogo';

interface StatusOption {
  readonly status: LogoStatus;
  readonly label: string;
  readonly description: string;
  readonly icon: typeof Sparkles;
}

const STATUS_OPTIONS: readonly StatusOption[] = [
  {
    status: 'idle',
    label: 'Idle',
    description: 'Static geometric mark for routine navigation and study content.',
    icon: Sparkles,
  },
  {
    status: 'loading',
    label: 'Loading',
    description: 'Staggered primary pulse with orbiting progress ring.',
    icon: Loader2,
  },
  {
    status: 'syncing',
    label: 'Syncing',
    description: 'Gentle vertical sync wave with info-tinted orbital ring.',
    icon: RefreshCw,
  },
  {
    status: 'success',
    label: 'Success',
    description: 'One-shot settled scale pop with solid success ring.',
    icon: CheckCircle2,
  },
  {
    status: 'warning',
    label: 'Warning',
    description: 'Pulsing spark indicator with dashed warning ring.',
    icon: ShieldAlert,
  },
  {
    status: 'error',
    label: 'Error',
    description: 'One-shot alert nudge with solid danger ring.',
    icon: Info,
  },
  {
    status: 'offline',
    label: 'Offline',
    description: 'Static dimmed mark with dashed muted ring (no looping motion).',
    icon: CloudOff,
  },
] as const;

export function LogoStatusPreview() {
  const [selectedStatus, setSelectedStatus] = useState<LogoStatus>('loading');
  const [showWordmark, setShowWordmark] = useState(true);
  const [showParentBrand, setShowParentBrand] = useState(true);

  const activeMeta =
    STATUS_OPTIONS.find((item) => item.status === selectedStatus) ??
    STATUS_OPTIONS[0]!;
  const ActiveIcon = activeMeta.icon;

  return (
    <div className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[var(--color-text)] uppercase">
            Interactive 7-State Status-Reactive Logo Inspector
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Switch status to preview how Study Buddy&apos;s mark adapts without
            layout shift or colour-only cues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={showWordmark}
            onClick={() => {
              setShowWordmark((prev) => {
                const next = !prev;
                if (!next) {
                  setShowParentBrand(false);
                }
                return next;
              });
            }}
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
          >
            Wordmark: {showWordmark ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            aria-pressed={showParentBrand}
            disabled={!showWordmark}
            onClick={() => setShowParentBrand((prev) => !prev)}
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            by DD oodle: {showParentBrand && showWordmark ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Select logo status"
        className="mt-4 flex flex-wrap gap-2"
      >
        {STATUS_OPTIONS.map((option) => {
          const isSelected = option.status === selectedStatus;
          return (
            <button
              key={option.status}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedStatus(option.status)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
              style={
                isSelected
                  ? {
                      backgroundColor: 'var(--color-brand-primary)',
                      borderColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }
              }
            >
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex flex-col items-start gap-1.5">
            <StudyBuddyLogo
              key={`lg-${selectedStatus}`}
              size={64}
              status={selectedStatus}
              showWordmark={showWordmark}
              showParentBrand={showParentBrand}
            />
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              64px
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <StudyBuddyLogo
              key={`sm-${selectedStatus}`}
              size={32}
              status={selectedStatus}
              decorative
            />
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              32px
            </span>
          </div>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="flex max-w-sm items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-left"
        >
          <ActiveIcon
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Status: {activeMeta.label} (`data-status=&quot;{activeMeta.status}&quot;`)
            </p>
            <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">
              {activeMeta.description}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
