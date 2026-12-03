'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  UserCog,
} from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Collapsible,
  Input,
  Tabs,
  useToast,
  type TabItem,
} from '@/components/ui';
import { cn } from '@/lib/cn';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface PersonalGoalView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly targetLabel: string;
  readonly progressPercent: number;
  readonly status: 'active' | 'completed' | 'paused';
  readonly updatedAt: string;
}

export interface PersonalFocusItemView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly scheduledWindow: string;
  readonly estimatedMinutes: number;
  readonly completed: boolean;
}

export interface PersonalDeadlineItemView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly dueLabel: string;
  readonly kind: 'goal_checkpoint' | 'revision' | 'self_assessment';
}

export interface PersonalActivityEntryView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly summary: string;
  readonly recordedAt: string;
  readonly category: 'plan' | 'practice' | 'account';
}

export interface LearnerDashboardDataView {
  readonly profileDisplayName: string;
  readonly roles: readonly string[];
  readonly activeTenantId: string | null;
  readonly activeMembershipCount: number;
  readonly goals: readonly PersonalGoalView[];
  readonly todayFocus: readonly PersonalFocusItemView[];
  readonly deadlines: readonly PersonalDeadlineItemView[];
  readonly recentActivity: readonly PersonalActivityEntryView[];
  readonly isStarterTemplate: boolean;
}

export interface LearnerInstitutionLink {
  readonly institutionId: string;
  readonly institutionName: string;
}

export interface LearnerAccountContextMeta {
  readonly userId: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly allowedWorkspaces: readonly string[];
  readonly activeInstitutions: readonly LearnerInstitutionLink[];
}

export interface LearnerDashboardViewProps {
  readonly initialDashboard: LearnerDashboardDataView | null;
  readonly accountMeta: LearnerAccountContextMeta;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const DEADLINE_KIND_LABELS: Record<PersonalDeadlineItemView['kind'], string> = {
  goal_checkpoint: 'Goal Checkpoint',
  revision: 'Revision',
  self_assessment: 'Self-Assessment',
};

const ACTIVITY_CATEGORY_LABELS: Record<
  PersonalActivityEntryView['category'],
  string
> = {
  plan: 'Plan',
  practice: 'Practice',
  account: 'Account',
};

function formatShortTimestamp(isoString: string): string {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) {
    return 'Just now';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function LearnerDashboardView({
  initialDashboard,
  accountMeta,
  persistenceConfigured = true,
  initialError = null,
}: LearnerDashboardViewProps) {
  const { pushToast } = useToast();

  const [dashboard, setDashboard] = useState<LearnerDashboardDataView | null>(
    initialDashboard,
  );
  const [activeTab, setActiveTab] = useState<string>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalTitleError, setGoalTitleError] = useState<string | undefined>(
    undefined,
  );
  const [goalTargetError, setGoalTargetError] = useState<string | undefined>(
    undefined,
  );
  const [isCreatingGoal, setIsCreatingGoal] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const syncOnlineStatus = () => {
      setIsOffline(!window.navigator.onLine);
    };

    syncOnlineStatus();
    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);

    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  async function handleRefreshDashboard() {
    if (isRefreshing) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description:
          'Reconnect to refresh your personal learner workspace from the server.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/learner/dashboard', {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      const payload = (await response.json().catch(() => ({}))) as {
        dashboard?: LearnerDashboardDataView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.dashboard) {
        throw new Error(
          payload.error?.message ??
            'Unable to refresh your personal learner workspace.',
        );
      }

      setDashboard(payload.dashboard);
      setIsOffline(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to load personal learner workspace.';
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

  async function handleToggleFocusItem(itemId: string) {
    if (!dashboard || togglingItemId) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to save focus checklist updates.',
      });
      return;
    }

    const previousFocus = dashboard.todayFocus;
    const optimisticFocus = previousFocus.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item,
    );

    setTogglingItemId(itemId);
    setDashboard({
      ...dashboard,
      todayFocus: optimisticFocus,
    });

    try {
      const response = await fetch('/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ itemId }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        item?: PersonalFocusItemView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.item) {
        throw new Error(
          payload.error?.message ?? 'Could not update focus item status.',
        );
      }

      const confirmedItem = payload.item;
      setDashboard((current) => {
        if (!current) {
          return current;
        }
        return {
          ...current,
          todayFocus: current.todayFocus.map((entry) =>
            entry.id === confirmedItem.id ? confirmedItem : entry,
          ),
        };
      });
    } catch (error) {
      setDashboard((current) =>
        current
          ? {
              ...current,
              todayFocus: previousFocus,
            }
          : current,
      );
      pushToast({
        variant: 'danger',
        title: 'Focus update failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to update focus item. Reverted to last saved state.',
      });
    } finally {
      setTogglingItemId(null);
    }
  }

  async function handleCreateGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingGoal) {
      return;
    }

    const trimmedTitle = goalTitle.trim();
    const trimmedTarget = goalTarget.trim();

    let hasFieldError = false;
    if (trimmedTitle.length < 1 || trimmedTitle.length > 120) {
      setGoalTitleError('Enter a goal title between 1 and 120 characters.');
      hasFieldError = true;
    } else {
      setGoalTitleError(undefined);
    }

    if (trimmedTarget.length < 1 || trimmedTarget.length > 120) {
      setGoalTargetError('Enter a target label between 1 and 120 characters.');
      hasFieldError = true;
    } else {
      setGoalTargetError(undefined);
    }

    if (hasFieldError) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect before creating a new personal goal.',
      });
      return;
    }

    setIsCreatingGoal(true);
    try {
      const response = await fetch('/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          targetLabel: trimmedTarget,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        goal?: PersonalGoalView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.goal) {
        throw new Error(
          payload.error?.message ?? 'Could not save new personal goal.',
        );
      }

      const createdGoal = payload.goal;
      setDashboard((current) => {
        if (!current) {
          return current;
        }
        const activityEntry: PersonalActivityEntryView = {
          id: `local-activity-${createdGoal.id}`,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: createdGoal.ownerUserId,
          summary: `Added personal goal: ${createdGoal.title}`,
          recordedAt: createdGoal.updatedAt,
          category: 'plan',
        };
        return {
          ...current,
          isStarterTemplate: false,
          goals: [createdGoal, ...current.goals],
          recentActivity: [activityEntry, ...current.recentActivity].slice(
            0,
            10,
          ),
        };
      });

      setGoalTitle('');
      setGoalTarget('');
      pushToast({
        variant: 'success',
        title: 'Personal goal saved',
        description:
          'Stored strictly in your personal workspace (workspaceScope: personal).',
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Goal creation failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to create personal goal.',
      });
    } finally {
      setIsCreatingGoal(false);
    }
  }

  if (!persistenceConfigured || (!dashboard && !isRefreshing)) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant={loadError ? 'error' : 'empty'}
          badgeLabel={
            loadError ? 'Workspace error' : 'Persistence setup needed'
          }
          title={
            loadError
              ? 'Unable to load your personal learner workspace'
              : 'Firestore persistence is not configured in this environment'
          }
          description={
            loadError ??
            'Configure Firebase Admin credentials and Firestore to load and persist your personal goals, today focus blocks, and study activity under users/{userId}.'
          }
          actionLabel={loadError ? 'Retry loading' : 'Manage Account'}
          onAction={loadError ? () => void handleRefreshDashboard() : undefined}
          actionHref={loadError ? undefined : '/app/account'}
          secondaryActionLabel="Open Theme Studio"
          secondaryActionHref="/theme"
        />
      </div>
    );
  }

  if (isRefreshing && !dashboard) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <SkeletonCard />
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonList rows={3} />
          <SkeletonList rows={3} />
        </div>
      </div>
    );
  }

  const activeDashboard = dashboard as LearnerDashboardDataView;
  const completedFocusCount = activeDashboard.todayFocus.filter(
    (item) => item.completed,
  ).length;
  const totalFocusMinutes = activeDashboard.todayFocus.reduce(
    (sum, item) => sum + item.estimatedMinutes,
    0,
  );
  const hasAnyPersonalItems =
    activeDashboard.goals.length > 0 || activeDashboard.todayFocus.length > 0;
  const displayRoles =
    activeDashboard.roles.length > 0
      ? activeDashboard.roles
      : ['independent_learner'];

  const focusSection = (
    <section
      aria-labelledby="todays-focus-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="todays-focus-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Today&apos;s Learning Focus
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)] tabular-nums">
            {completedFocusCount} of {activeDashboard.todayFocus.length} completed
            {' · '}
            {totalFocusMinutes} min planned
          </p>
        </div>
      </div>

      {activeDashboard.todayFocus.length === 0 ? (
        <div className="mt-4">
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No focus blocks"
            title="No focus items scheduled for today"
            description="Add a personal goal below or return after configuring your learning schedule."
          />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--color-divider)]">
          {activeDashboard.todayFocus.map((item) => {
            const isToggling = togglingItemId === item.id;
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={cn(
                      'text-sm font-medium',
                      item.completed
                        ? 'text-[var(--color-text-muted)] line-through'
                        : 'text-[var(--color-text)]',
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-text-muted)] tabular-nums">
                    <span>{item.topicTag}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.scheduledWindow}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.estimatedMinutes} min</span>
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={item.completed ? 'secondary' : 'primary'}
                  aria-pressed={item.completed}
                  isLoading={isToggling}
                  loadingLabel="Saving..."
                  onClick={() => void handleToggleFocusItem(item.id)}
                >
                  {item.completed ? (
                    <>
                      <CheckCircle2
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Mark done</span>
                    </>
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const goalsAndDeadlinesSection = (
    <div className="grid gap-6 lg:grid-cols-2">
      <section
        aria-labelledby="personal-goals-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target
              className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <h2
              id="personal-goals-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Active Personal Goals
            </h2>
          </div>
          <span className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
            {activeDashboard.goals.length} total
          </span>
        </div>

        {activeDashboard.goals.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No goals yet"
              title="Create your first personal learning goal"
              description="Personal goals stay private to your Universal Account and work independently of any institution."
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--color-divider)]">
            {activeDashboard.goals.map((goal) => (
              <li key={goal.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)]">
                      {goal.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                      {goal.targetLabel} · {goal.status}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[var(--color-text)] tabular-nums">
                    {goal.progressPercent}%
                  </span>
                </div>
                <div
                  aria-label={`${goal.title} progress ${goal.progressPercent}%`}
                  role="progressbar"
                  aria-valuenow={goal.progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
                >
                  <div
                    className="h-full rounded-full bg-[var(--color-brand-primary)] transition-[width] duration-150"
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="upcoming-deadlines-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock
              className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
              aria-hidden="true"
            />
            <h2
              id="upcoming-deadlines-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Upcoming Deadlines &amp; Checkpoints
            </h2>
          </div>
          <span className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
            {activeDashboard.deadlines.length} queued
          </span>
        </div>

        {activeDashboard.deadlines.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="Clear schedule"
              title="No upcoming personal deadlines"
              description="Checkpoints and self-assessment reminders will appear here once scheduled."
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--color-divider)]">
            {activeDashboard.deadlines.map((deadline) => (
              <li
                key={deadline.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    {deadline.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                    {DEADLINE_KIND_LABELS[deadline.kind]}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-medium text-[var(--color-brand-secondary-ink)] tabular-nums">
                  {deadline.dueLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );

  const activitySection = (
    <section
      aria-labelledby="recent-activity-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
    >
      <h2
        id="recent-activity-heading"
        className="text-base font-semibold text-[var(--color-text)]"
      >
        Recent Personal Activity
      </h2>

      {activeDashboard.recentActivity.length === 0 ? (
        <div className="mt-4">
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No recent activity"
            title="Your personal study log is ready"
            description="Toggling a focus item or creating a personal goal will record private activity here."
          />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--color-divider)]">
          {activeDashboard.recentActivity.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--color-text)]">
                  {entry.summary}
                </p>
              </div>
              <p className="shrink-0 text-xs text-[var(--color-text-muted)] tabular-nums">
                {ACTIVITY_CATEGORY_LABELS[entry.category]} ·{' '}
                {formatShortTimestamp(entry.recordedAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'all',
      label: 'All',
      content: (
        <div className="space-y-6">
          {!hasAnyPersonalItems ? (
            <StateSurface
              variant="empty"
              badgeLabel="Empty personal workspace"
              title="No personal goals or focus blocks yet"
              description="Start with your own study target below. Study Buddy works completely independently without requiring any school or institution membership."
              actionLabel="Manage Account & Preferences"
              actionHref="/app/account"
            />
          ) : null}
          {focusSection}
          {goalsAndDeadlinesSection}
          {activitySection}
        </div>
      ),
    },
    {
      id: 'focus',
      label: "Today's Focus",
      content: focusSection,
    },
    {
      id: 'goals',
      label: 'Goals & Deadlines',
      content: goalsAndDeadlinesSection,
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
          description="You can still read loaded dashboard details. Reconnect before adding goals or syncing focus updates."
          actionLabel="Retry sync"
          onAction={() => void handleRefreshDashboard()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh personal dashboard"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefreshDashboard()}
        />
      ) : null}

      <section
        aria-labelledby="learner-workspace-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <span className="font-semibold text-[var(--color-brand-primary-ink)]">
                Universal Personal Workspace
              </span>
              {activeDashboard.isStarterTemplate ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Starter template</span>
                </>
              ) : null}
            </div>

            <h1
              id="learner-workspace-heading"
              className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
            >
              Welcome, {activeDashboard.profileDisplayName}
            </h1>

            <div
              aria-label="Active concurrent roles"
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
            >
              {displayRoles.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--color-text)]"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              isLoading={isRefreshing}
              loadingLabel="Refreshing..."
              onClick={() => void handleRefreshDashboard()}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>

            <Link
              href="/app/account"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Account &amp; Preferences</span>
            </Link>

            <SignOutButton
              revokeAllDevices
              label="Sign out everywhere"
              variant="ghost"
            />
          </div>
        </div>

        <div
          role="note"
          aria-label="Personal workspace boundary notice"
          className="mt-5 flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold tracking-wide text-[var(--color-text)]">
              PERSONAL WORKSPACE ONLY — Separate from institutional records
            </p>
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              Personal goals, focus checklists, deadlines, and activity entries
              are scoped to your Universal Account (
              <code className="font-mono text-[var(--color-text)]">
                workspaceScope: personal
              </code>
              ) and never merge into or get overwritten by institutional records.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="quick-add-goal-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="quick-add-goal-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Quick-Add Personal Goal
        </h2>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          Add a private learning objective to your personal workspace without
          needing an institution or course assignment.
        </p>

        <form
          onSubmit={(event) => void handleCreateGoal(event)}
          className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          noValidate
        >
          <Input
            label="Goal title"
            name="goalTitle"
            placeholder="e.g., Master Calculus Derivatives"
            maxLength={120}
            value={goalTitle}
            onChange={(event) => {
              setGoalTitle(event.target.value);
              if (goalTitleError) {
                setGoalTitleError(undefined);
              }
            }}
            error={goalTitleError}
          />
          <Input
            label="Target milestone"
            name="goalTarget"
            placeholder="e.g., 3 practice sets this week"
            maxLength={120}
            value={goalTarget}
            onChange={(event) => {
              setGoalTarget(event.target.value);
              if (goalTargetError) {
                setGoalTargetError(undefined);
              }
            }}
            error={goalTargetError}
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={isCreatingGoal}
            loadingLabel="Adding..."
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add Goal</span>
          </Button>
        </form>
      </section>

      {isRefreshing ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonList rows={3} />
        </div>
      ) : (
        <Tabs
          ariaLabel="Personal learner workspace sections"
          items={tabItems}
          value={activeTab}
          onValueChange={setActiveTab}
        />
      )}

      <section
        aria-labelledby="workspace-quick-links-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex items-center gap-2">
          <Compass
            className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <h2
            id="workspace-quick-links-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Workspace &amp; Platform Links
          </h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/app/goals"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Personal Goals</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/planner"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Study Planner &amp; Schedule</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/syllabus"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Syllabus Explorer</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/resources"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Resource Library</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/prompt-studio"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Prompt Studio (0 Credits)</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/imports"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>JSON Import Centre</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/question-bank"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Question Bank &amp; Authoring</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/tests"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Test Builder &amp; Snapshots</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/exams"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Exams &amp; Practice Runner</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/results"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Results &amp; Official Rankings</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/progress"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Progress &amp; Learning Loop</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/discover"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Community Discovery</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/creator"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Creator Workspace</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/checkout"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Checkout &amp; Subscriptions</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/creator/payouts"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Creator Payouts</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/institutions"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Institutions &amp; Cohorts</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/assignments"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Assignments &amp; Notices</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/developers"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Developer Portal &amp; APIs</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/integrations"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Partner Integrations</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/live"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Live Classes &amp; Recordings</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/platform-ops"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Platform Ops &amp; Privacy</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/bookmarks"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Saved Bookmarks</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/history"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Practice History</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/notes"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Personal Notes</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/account"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Profile &amp; Account</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/theme"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Theme Studio</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/ui-preview"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>UI Kit Preview</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {accountMeta.allowedWorkspaces.some((ws) => ws !== 'app') ||
        accountMeta.activeInstitutions.length > 0 ? (
          <div className="mt-4 border-t border-[var(--color-divider)] pt-4">
            <div className="flex items-center gap-2">
              <Building2
                className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-[var(--color-text)]">
                Other Authorized Workspaces (Tenant &amp; Role Scoped)
              </p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {accountMeta.activeInstitutions.map((inst) => (
                <Link
                  key={inst.institutionId}
                  href={`/institution?tenantId=${encodeURIComponent(inst.institutionId)}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <span>{inst.institutionName}</span>
                  <span className="font-mono text-[var(--color-text-muted)]">
                    ({inst.institutionId})
                  </span>
                </Link>
              ))}
              {accountMeta.allowedWorkspaces.includes('creator') ? (
                <Link
                  href="/creator"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <span>Creator Studio</span>
                </Link>
              ) : null}
              {accountMeta.allowedWorkspaces.includes('admin') ? (
                <Link
                  href="/admin"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <span>Platform Admin</span>
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      <Collapsible
        title="Universal Account & Workspace Isolation Details"
        description="Inspect server-verified session metadata without cluttering your study focus."
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
              Universal Account ID
            </dt>
            <dd className="mt-1 truncate font-mono text-xs text-[var(--color-text)]">
              {accountMeta.userId}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
              Verified Email
            </dt>
            <dd className="mt-1 truncate text-xs text-[var(--color-text)]">
              {accountMeta.email ?? 'Not provided'}{' '}
              {accountMeta.emailVerified ? '(Verified)' : '(Unverified)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
              Authorized Workspaces
            </dt>
            <dd className="mt-1 font-mono text-xs text-[var(--color-text)]">
              {accountMeta.allowedWorkspaces.join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
              Active Institution Context
            </dt>
            <dd className="mt-1 font-mono text-xs text-[var(--color-text)] tabular-nums">
              {activeDashboard.activeTenantId ?? 'None (Personal Only)'} ·{' '}
              {activeDashboard.activeMembershipCount} active memberships
            </dd>
          </div>
        </dl>
      </Collapsible>
    </div>
  );
}
