'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  History,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import { Button, Tabs, useToast, type TabItem } from '@/components/ui';

export type PersonalPracticeModeView = 'practice' | 'revision' | 'self_check';

export interface PersonalPracticeSessionView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly topicTag: string;
  readonly mode: PersonalPracticeModeView;
  readonly scoreSummary: string;
  readonly completedAt: string;
  readonly durationMinutes: number;
}

export interface LearnerHistoryViewProps {
  readonly initialSessions: readonly PersonalPracticeSessionView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const MODE_LABELS: Record<PersonalPracticeModeView, string> = {
  practice: 'Practice',
  revision: 'Revision',
  self_check: 'Self-Check',
};

function formatCompletedAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

export function LearnerHistoryView({
  initialSessions,
  persistenceConfigured = true,
  initialError = null,
}: LearnerHistoryViewProps) {
  const { pushToast } = useToast();

  const [sessions, setSessions] = useState<
    readonly PersonalPracticeSessionView[] | null
  >(initialSessions);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [modeFilter, setModeFilter] = useState('all');

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncNetwork = () => {
      setIsOffline(
        typeof navigator !== 'undefined' ? !navigator.onLine : false,
      );
    };
    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
    };
  }, []);

  async function handleRefresh() {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/learner/history', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        readonly sessions?: readonly PersonalPracticeSessionView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.sessions) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh practice history.',
        );
      }

      setSessions(payload.sessions);
      pushToast({
        variant: 'info',
        title: 'Practice history synced',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh practice history.';
      setLoadError(message);
      pushToast({
        variant: 'danger',
        title: 'Refresh failed',
        description: message,
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Persistence unavailable"
          title="Personal practice history storage is not configured"
          description="Firebase Admin Firestore credentials are not configured in this environment. Practice history fails closed until server persistence is connected."
          actionLabel="Back to Learner Overview"
          actionHref="/app"
        />
      </div>
    );
  }

  if (loadError && !sessions) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Load error"
          title="Unable to load your personal practice history"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      </div>
    );
  }

  const allSessions = sessions ?? [];
  const totalMinutes = allSessions.reduce(
    (sum, item) => sum + item.durationMinutes,
    0,
  );
  const averageMinutes =
    allSessions.length > 0 ? Math.round(totalMinutes / allSessions.length) : 0;

  function filterByMode(mode: string): readonly PersonalPracticeSessionView[] {
    if (mode === 'all') {
      return allSessions;
    }
    return allSessions.filter((item) => item.mode === mode);
  }

  function renderSessionList(items: readonly PersonalPracticeSessionView[]) {
    if (items.length === 0) {
      return (
        <StateSurface
          variant="empty"
          badgeLabel="No practice sessions"
          title={
            allSessions.length === 0
              ? 'No personal practice history recorded yet'
              : 'No sessions match this mode filter'
          }
          description={
            allSessions.length === 0
              ? 'Completed personal practice, revision, and self-check sessions will appear here privately under your Universal Account.'
              : 'Select another mode tab to view your other completed personal study sessions.'
          }
        />
      );
    }

    return (
      <ul className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        {items.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--color-text)] sm:text-base">
                  {session.topicTag}
                </h3>
                <span className="text-xs font-medium text-[var(--color-brand-primary-ink)]">
                  {MODE_LABELS[session.mode]}
                </span>
              </div>
              <p className="text-sm text-[var(--color-text-muted)]">
                {session.scoreSummary}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1 text-right">
              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--color-text)] tabular-nums">
                <Clock
                  className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
                <span>{session.durationMinutes} min</span>
              </span>
              <time
                dateTime={session.completedAt}
                className="text-xs text-[var(--color-text-muted)] tabular-nums"
              >
                {formatCompletedAt(session.completedAt)}
              </time>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  const tabItems: readonly TabItem[] = [
    {
      id: 'all',
      label: `All (${allSessions.length})`,
      content: renderSessionList(filterByMode('all')),
    },
    {
      id: 'practice',
      label: `Practice (${filterByMode('practice').length})`,
      content: renderSessionList(filterByMode('practice')),
    },
    {
      id: 'revision',
      label: `Revision (${filterByMode('revision').length})`,
      content: renderSessionList(filterByMode('revision')),
    },
    {
      id: 'self_check',
      label: `Self-Check (${filterByMode('self_check').length})`,
      content: renderSessionList(filterByMode('self_check')),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can review already loaded practice sessions. Reconnect to refresh your personal history."
          actionLabel="Retry sync"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh personal practice history"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      <section
        aria-labelledby="personal-history-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Back to Learner Overview</span>
            </Link>

            <div className="flex items-center gap-2">
              <History
                className="h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <h1
                id="personal-history-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Personal Practice History
              </h1>
            </div>

            <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
              <span>
                {allSessions.length} session
                {allSessions.length === 1 ? '' : 's'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{totalMinutes} min logged</span>
              <span aria-hidden="true"> · </span>
              <span>{averageMinutes} min average</span>
            </p>
          </div>

          <Button
            size="sm"
            variant="secondary"
            isLoading={isRefreshing}
            loadingLabel="Refreshing..."
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>

        <div
          role="note"
          aria-label="Personal practice history separation notice"
          className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            <strong className="font-semibold text-[var(--color-text)]">
              PERSONAL WORKSPACE ONLY — Separate from institutional records.
            </strong>{' '}
            Personal practice, revision, and self-check attempts are owned
            exclusively by your Universal Account (
            <code className="font-mono text-[var(--color-text)]">
              workspaceScope: personal
            </code>
            ) and stay separate from official institutional tests or rankings.
          </p>
        </div>
      </section>

      {isRefreshing ? (
        <SkeletonList rows={3} />
      ) : (
        <Tabs
          ariaLabel="Filter personal practice history by mode"
          items={tabItems}
          value={modeFilter}
          onValueChange={setModeFilter}
        />
      )}
    </div>
  );
}
