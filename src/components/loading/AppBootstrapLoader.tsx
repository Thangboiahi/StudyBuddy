'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { cn } from '@/lib/cn';

export interface AppBootstrapLoaderProps {
  readonly label?: string;
  readonly detail?: string;
  readonly timeoutMs?: number;
  readonly onRetry?: () => void;
  readonly className?: string;
}

export function AppBootstrapLoader({
  label = 'Loading Study Buddy',
  detail,
  timeoutMs = 10000,
  onRetry,
  className,
}: AppBootstrapLoaderProps) {
  const [isTimedOut, setIsTimedOut] = useState(false);

  useEffect(() => {
    if (timeoutMs <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIsTimedOut(true);
    }, timeoutMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [timeoutMs]);

  const handleRetry = () => {
    setIsTimedOut(false);
    if (onRetry) {
      onRetry();
      return;
    }
    window.location.reload();
  };

  return (
    <div
      className={cn(
        'flex min-h-dvh w-full flex-col items-center justify-center bg-[var(--color-bg)] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-[var(--color-text)]',
        className,
      )}
    >
      <div className="flex w-full max-w-sm flex-col items-center">
        <StudyBuddyLogo
          size={56}
          status={isTimedOut ? 'warning' : 'loading'}
          decorative
        />

        <div role="status" aria-live="polite" className="mt-5 space-y-1.5">
          <p className="text-base font-semibold tracking-tight text-[var(--color-text)]">
            {label}
          </p>
          {detail ? (
            <p className="text-xs text-[var(--color-text-muted)]">{detail}</p>
          ) : null}
          <p className="text-[11px] font-medium tracking-wide text-[var(--color-text-muted)]">
            Study Buddy · by DD oodle
          </p>
        </div>

        <div
          aria-hidden="true"
          className="sb-progress-bar mt-5 h-1.5 w-48 rounded-full bg-[var(--color-surface-raised)]"
        >
          <div
            className="sb-progress-bar-fill h-full rounded-full"
            style={{ backgroundColor: 'var(--color-brand-primary)' }}
          />
        </div>

        {isTimedOut ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center shadow-[var(--shadow-sm)]"
          >
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              Taking longer than usual. Check your connection or try again.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
