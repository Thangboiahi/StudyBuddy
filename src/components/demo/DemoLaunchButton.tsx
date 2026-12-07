'use client';

import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import {
  DEMO_UPDATED_EVENT,
  PUBLIC_DEMO_PERSONAS,
  type DemoPersonaId,
} from '@/lib/demo/personas';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export type DemoLaunchButtonVariant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'compact';

export interface DemoLaunchButtonProps {
  readonly personaId?: DemoPersonaId;
  readonly label?: string;
  readonly loadingLabel?: string;
  readonly variant?: DemoLaunchButtonVariant;
  readonly fullWidth?: boolean;
  readonly className?: string;
  readonly onLaunched?: () => void;
}

const VARIANT_CLASSES: Readonly<Record<DemoLaunchButtonVariant, string>> = {
  primary:
    'border border-transparent bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)] hover:opacity-95',
  accent:
    'border border-[var(--color-brand-accent)] bg-[var(--color-brand-accent-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-accent-ink)] hover:opacity-95',
  secondary:
    'border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
  compact:
    'border border-transparent bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)] hover:opacity-95 sm:text-sm',
};

export function DemoLaunchButton({
  personaId = 'independent_learner',
  label = 'Launch Interactive Demo',
  loadingLabel = 'Launching Demo...',
  variant = 'accent',
  fullWidth = false,
  className,
  onLaunched,
}: DemoLaunchButtonProps) {
  const isPublicFlagEnabled = isPublicDemoModeEnabled();

  const { pushToast } = useToast();
  const [serverEnabled, setServerEnabled] = useState(isPublicFlagEnabled);
  const [isLaunching, setIsLaunching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isPublicFlagEnabled) {
      return;
    }

    let cancelled = false;
    fetch('/api/demo/status', {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { readonly enabled?: boolean } | null) => {
        if (!cancelled) {
          setServerEnabled(Boolean(data?.enabled));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerEnabled(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isPublicFlagEnabled]);

  if (!isPublicFlagEnabled || !serverEnabled) {
    return null;
  }

  const personaMeta = PUBLIC_DEMO_PERSONAS[personaId];

  async function handleLaunch() {
    if (isLaunching) {
      return;
    }
    setIsLaunching(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId }),
      });

      const payload = (await response.json().catch(() => null)) as {
        readonly redirectTo?: string;
        readonly persona?: {
          readonly displayName?: string;
          readonly badge?: string;
        };
        readonly error?:
          | string
          | {
              readonly message?: string;
            };
      } | null;

      if (!response.ok) {
        const message =
          (typeof payload?.error === 'string'
            ? payload.error
            : payload?.error?.message) ??
          `Could not start Demo Mode (HTTP ${response.status}).`;
        setErrorMessage(message);
        pushToast({
          variant: 'danger',
          title: 'Unable to launch demo',
          description: message,
        });
        return;
      }

      const targetRoute = payload?.redirectTo ?? personaMeta.defaultRoute;
      const displayName =
        payload?.persona?.displayName ?? personaMeta.displayName;
      const badge = payload?.persona?.badge ?? personaMeta.badge;

      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: 'Interactive Demo Active',
        description: `Signed in as ${displayName} (${badge}).`,
      });
      onLaunched?.();
      window.location.assign(targetRoute);
    } catch {
      const message =
        'Network error while starting Demo Mode. Please check your connection and try again.';
      setErrorMessage(message);
      pushToast({
        variant: 'danger',
        title: 'Unable to launch demo',
        description: message,
      });
    } finally {
      setIsLaunching(false);
    }
  }

  return (
    <div className={cn(fullWidth ? 'w-full' : 'inline-flex flex-col')}>
      <button
        type="button"
        onClick={handleLaunch}
        disabled={isLaunching}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] whitespace-nowrap transition-opacity disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
          VARIANT_CLASSES[variant],
          fullWidth && 'w-full',
          className,
        )}
      >
        <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{isLaunching ? loadingLabel : label}</span>
      </button>

      {errorMessage ? (
        <p
          role="alert"
          className="mt-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-bg)] px-3 py-2 text-xs text-[var(--color-danger-text)]"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
