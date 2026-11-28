import Link from 'next/link';
import {
  AlertCircle,
  Clock,
  FolderOpen,
  ShieldAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';

export type StateSurfaceVariant =
  | 'empty'
  | 'error'
  | 'denied'
  | 'offline'
  | 'timeout';

export interface StateSurfaceProps {
  readonly variant: StateSurfaceVariant;
  readonly title?: string;
  readonly description?: string;
  readonly badgeLabel?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly actionHref?: string;
  readonly secondaryActionLabel?: string;
  readonly secondaryActionHref?: string;
  readonly digest?: string;
  readonly compact?: boolean;
  readonly className?: string;
}

interface VariantDefaults {
  readonly role: 'status' | 'alert';
  readonly badgeLabel: string;
  readonly title: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly accentToken: string;
  readonly subtleToken: string;
  readonly inkToken: string;
}

const VARIANT_DEFAULTS: Record<StateSurfaceVariant, VariantDefaults> = {
  empty: {
    role: 'status',
    badgeLabel: 'No content yet',
    title: 'Nothing here yet',
    description:
      'There are no items to display right now. Create or import content when you are ready.',
    icon: FolderOpen,
    accentToken: 'var(--color-info)',
    subtleToken: 'var(--color-info-subtle)',
    inkToken: 'var(--color-info-ink)',
  },
  error: {
    role: 'alert',
    badgeLabel: 'Error',
    title: 'Something went wrong',
    description:
      'We could not complete this request cleanly. Try again or return to a safe page.',
    icon: AlertCircle,
    accentToken: 'var(--color-danger)',
    subtleToken: 'var(--color-danger-subtle)',
    inkToken: 'var(--color-danger-ink)',
  },
  denied: {
    role: 'alert',
    badgeLabel: 'Access restricted',
    title: 'Access denied',
    description:
      'Your current session does not hold permission to view this resource or workspace.',
    icon: ShieldAlert,
    accentToken: 'var(--color-danger)',
    subtleToken: 'var(--color-warning-subtle)',
    inkToken: 'var(--color-warning-ink)',
  },
  offline: {
    role: 'alert',
    badgeLabel: 'Offline',
    title: 'You appear to be offline',
    description:
      'Reconnect to the internet to refresh data or save pending changes.',
    icon: WifiOff,
    accentToken: 'var(--color-warning)',
    subtleToken: 'var(--color-warning-subtle)',
    inkToken: 'var(--color-warning-ink)',
  },
  timeout: {
    role: 'status',
    badgeLabel: 'Timed out',
    title: 'Request took too long',
    description:
      'The operation did not finish in time. Check your connection and try again.',
    icon: Clock,
    accentToken: 'var(--color-warning)',
    subtleToken: 'var(--color-warning-subtle)',
    inkToken: 'var(--color-warning-ink)',
  },
};

export function StateSurface({
  variant,
  title,
  description,
  badgeLabel,
  actionLabel,
  onAction,
  actionHref,
  secondaryActionLabel,
  secondaryActionHref,
  digest,
  compact = false,
  className,
}: StateSurfaceProps) {
  const defaults = VARIANT_DEFAULTS[variant];
  const Icon = defaults.icon;
  const resolvedBadge = badgeLabel ?? defaults.badgeLabel;
  const resolvedTitle = title ?? defaults.title;
  const resolvedDescription = description ?? defaults.description;

  const hasPrimaryAction = Boolean(actionLabel && (onAction || actionHref));
  const hasSecondaryAction = Boolean(secondaryActionLabel && secondaryActionHref);

  return (
    <section
      role={defaults.role}
      aria-live={defaults.role === 'alert' ? 'assertive' : 'polite'}
      className={cn(
        'rounded-xl border bg-[var(--color-surface)] shadow-[var(--shadow-sm)]',
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-8',
        className,
      )}
      style={{ borderColor: defaults.accentToken }}
    >
      <div className="flex items-start gap-3.5">
        <div
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)]"
          style={{
            backgroundColor: defaults.subtleToken,
            color: defaults.inkToken,
          }}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: defaults.subtleToken,
              color: defaults.inkToken,
            }}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{resolvedBadge}</span>
          </div>

          <h2
            className={cn(
              'mt-2.5 font-semibold tracking-tight text-[var(--color-text)]',
              compact ? 'text-base' : 'text-xl',
            )}
          >
            {resolvedTitle}
          </h2>

          <p className="mt-1.5 text-sm leading-6 text-[var(--color-text-muted)]">
            {resolvedDescription}
          </p>

          {digest ? (
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              Reference ID:{' '}
              <code className="rounded bg-[var(--color-surface-raised)] px-1.5 py-0.5 font-mono text-[var(--color-text)]">
                {digest}
              </code>
            </p>
          ) : null}

          {hasPrimaryAction || hasSecondaryAction ? (
            <div className="mt-5 flex flex-wrap gap-3">
              {hasPrimaryAction && actionHref ? (
                <Link
                  href={actionHref}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  {actionLabel}
                </Link>
              ) : null}

              {hasPrimaryAction && !actionHref && onAction ? (
                <button
                  type="button"
                  onClick={onAction}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  {actionLabel}
                </button>
              ) : null}

              {hasSecondaryAction && secondaryActionHref ? (
                <Link
                  href={secondaryActionHref}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
                >
                  {secondaryActionLabel}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
