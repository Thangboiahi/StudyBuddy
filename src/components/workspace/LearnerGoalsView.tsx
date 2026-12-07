'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Input,
  Select,
  Tabs,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import type { PersonalGoalView } from './LearnerDashboardView';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface LearnerGoalsViewProps {
  readonly initialGoals: readonly PersonalGoalView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const GOAL_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'paused', label: 'Paused' },
];

const STATUS_LABELS: Record<PersonalGoalView['status'], string> = {
  active: 'Active',
  completed: 'Completed',
  paused: 'Paused',
};

function formatDateLabel(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function LearnerGoalsView({
  initialGoals,
  persistenceConfigured = true,
  initialError = null,
}: LearnerGoalsViewProps) {
  const { pushToast } = useToast();

  const [goals, setGoals] = useState<readonly PersonalGoalView[] | null>(
    initialGoals,
  );
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [newTitle, setNewTitle] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [targetError, setTargetError] = useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = useState(false);

  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>(
    () => {
      const map: Record<string, number> = {};
      for (const goal of initialGoals ?? []) {
        map[goal.id] = goal.progressPercent;
      }
      return map;
    },
  );
  const [mutatingGoalId, setMutatingGoalId] = useState<string | null>(null);
  const [deletingGoalId, setDeletingGoalId] = useState<string | null>(null);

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
      const response = await fetch('/api/workspace/learner/goals', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        readonly goals?: readonly PersonalGoalView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.goals) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh personal goals.',
        );
      }

      setGoals(payload.goals);
      const nextDrafts: Record<string, number> = {};
      for (const goal of payload.goals) {
        nextDrafts[goal.id] = goal.progressPercent;
      }
      setProgressDrafts(nextDrafts);
      pushToast({
        variant: 'info',
        title: 'Personal goals synced',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh personal goals.';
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

  async function handleCreateGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = newTitle.trim();
    const trimmedTarget = newTarget.trim();

    let hasError = false;
    if (trimmedTitle.length < 1 || trimmedTitle.length > 120) {
      setTitleError('Enter a goal title between 1 and 120 characters.');
      hasError = true;
    } else {
      setTitleError(undefined);
    }

    if (trimmedTarget.length < 1 || trimmedTarget.length > 120) {
      setTargetError('Enter a target milestone between 1 and 120 characters.');
      hasError = true;
    } else {
      setTargetError(undefined);
    }

    if (hasError) {
      return;
    }

    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline',
        description: 'Reconnect before saving a new personal goal.',
      });
      return;
    }

    setIsCreating(true);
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
      const payload = (await response.json()) as {
        readonly goal?: PersonalGoalView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.goal) {
        throw new Error(
          payload.error?.message ?? 'Unable to create personal goal.',
        );
      }

      const created = payload.goal;
      setGoals((current) => [created, ...(current ?? [])]);
      setProgressDrafts((current) => ({
        ...current,
        [created.id]: created.progressPercent,
      }));
      setNewTitle('');
      setNewTarget('');
      pushToast({
        variant: 'success',
        title: 'Personal goal created',
        description: created.title,
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Could not add goal',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to create personal goal.',
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function handleUpdateGoal(
    goalId: string,
    patch: {
      readonly progressPercent?: number;
      readonly status?: PersonalGoalView['status'];
    },
  ) {
    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline',
        description: 'Reconnect before saving goal progress updates.',
      });
      return;
    }

    setMutatingGoalId(goalId);
    try {
      const response = await fetch('/api/workspace/learner/goals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          goalId,
          ...patch,
        }),
      });
      const payload = (await response.json()) as {
        readonly goal?: PersonalGoalView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.goal) {
        throw new Error(
          payload.error?.message ?? 'Unable to update personal goal.',
        );
      }

      const updated = payload.goal;
      setGoals((current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      );
      setProgressDrafts((current) => ({
        ...current,
        [updated.id]: updated.progressPercent,
      }));
      pushToast({
        variant: 'success',
        title: 'Goal updated',
        description: `${updated.title} (${updated.progressPercent}% · ${STATUS_LABELS[updated.status]})`,
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Update failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to update personal goal.',
      });
    } finally {
      setMutatingGoalId(null);
    }
  }

  async function handleDeleteGoal(goal: PersonalGoalView) {
    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline',
        description: 'Reconnect before deleting a personal goal.',
      });
      return;
    }

    setDeletingGoalId(goal.id);
    try {
      const response = await fetch(
        `/api/workspace/learner/goals?goalId=${encodeURIComponent(goal.id)}`,
        {
          method: 'DELETE',
          headers: {
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
        },
      );
      const payload = (await response.json()) as {
        readonly deleted?: boolean;
      } & ApiErrorPayload;

      if (!response.ok || !payload.deleted) {
        throw new Error(
          payload.error?.message ?? 'Unable to delete personal goal.',
        );
      }

      setGoals((current) =>
        (current ?? []).filter((item) => item.id !== goal.id),
      );
      pushToast({
        variant: 'info',
        title: 'Personal goal removed',
        description: goal.title,
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Delete failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to delete personal goal.',
      });
    } finally {
      setDeletingGoalId(null);
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Persistence unavailable"
          title="Personal goals storage is not configured"
          description="Firebase Admin Firestore credentials are not configured in this environment. Personal goals fail closed until server persistence is connected."
          actionLabel="Back to Learner Overview"
          actionHref="/app"
        />
      </div>
    );
  }

  if (loadError && !goals) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Load error"
          title="Unable to load your personal goals"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      </div>
    );
  }

  const allGoals = goals ?? [];
  const activeCount = allGoals.filter((g) => g.status === 'active').length;
  const completedCount = allGoals.filter(
    (g) => g.status === 'completed',
  ).length;
  const pausedCount = allGoals.filter((g) => g.status === 'paused').length;

  function renderGoalList(items: readonly PersonalGoalView[]) {
    if (items.length === 0) {
      return (
        <StateSurface
          variant="empty"
          badgeLabel="No personal goals"
          title={
            allGoals.length === 0
              ? 'No personal goals created yet'
              : 'No goals match this status filter'
          }
          description={
            allGoals.length === 0
              ? 'Create your first independent study goal above. Your goals remain private to your personal workspace.'
              : 'Switch status tabs or add a new goal above.'
          }
        />
      );
    }

    return (
      <ul className="space-y-4">
        {items.map((goal) => {
          const draftProgress =
            progressDrafts[goal.id] ?? goal.progressPercent;
          const isSavingThis = mutatingGoalId === goal.id;
          const isDeletingThis = deletingGoalId === goal.id;
          const progressChanged = draftProgress !== goal.progressPercent;

          return (
            <li
              key={goal.id}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold text-[var(--color-text)]">
                    {goal.title}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    <span>{goal.targetLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-medium text-[var(--color-text)]">
                      {STATUS_LABELS[goal.status]}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">
                      Updated {formatDateLabel(goal.updatedAt)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-[var(--color-brand-primary-ink)] tabular-nums">
                    {draftProgress}%
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={isDeletingThis}
                    loadingLabel="Removing..."
                    onClick={() => void handleDeleteGoal(goal)}
                    aria-label={`Delete goal ${goal.title}`}
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>

              <div
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
                role="progressbar"
                aria-valuenow={draftProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${goal.title} completion progress`}
              >
                <div
                  className="h-full bg-[var(--color-brand-primary)] transition-[width] duration-150"
                  style={{ width: `${draftProgress}%` }}
                />
              </div>

              <div className="mt-4 grid gap-3 border-t border-[var(--color-divider)] pt-4 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
                <div className="min-w-0">
                  <label
                    htmlFor={`goal-progress-${goal.id}`}
                    className="mb-1.5 flex items-center justify-between text-xs font-medium text-[var(--color-text)]"
                  >
                    <span>Adjust progress</span>
                    <span className="font-mono tabular-nums">
                      {draftProgress}%
                    </span>
                  </label>
                  <input
                    id={`goal-progress-${goal.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={draftProgress}
                    disabled={isSavingThis || isDeletingThis}
                    onChange={(event) =>
                      setProgressDrafts((current) => ({
                        ...current,
                        [goal.id]: Number(event.target.value),
                      }))
                    }
                    className="min-h-11 w-full cursor-pointer accent-[var(--color-brand-primary)]"
                  />
                </div>

                <Select
                  label="Status"
                  options={GOAL_STATUS_OPTIONS}
                  value={goal.status}
                  disabled={isSavingThis || isDeletingThis}
                  onChange={(event) => {
                    const nextStatus = event.target
                      .value as PersonalGoalView['status'];
                    void handleUpdateGoal(goal.id, {
                      status: nextStatus,
                      progressPercent:
                        nextStatus === 'completed' ? 100 : draftProgress,
                    });
                  }}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={progressChanged ? 'primary' : 'secondary'}
                    disabled={!progressChanged || isDeletingThis}
                    isLoading={isSavingThis}
                    loadingLabel="Saving..."
                    onClick={() =>
                      void handleUpdateGoal(goal.id, {
                        progressPercent: draftProgress,
                        status:
                          draftProgress === 100 && goal.status === 'active'
                            ? 'completed'
                            : goal.status,
                      })
                    }
                  >
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Save progress</span>
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  const tabItems: readonly TabItem[] = [
    {
      id: 'all',
      label: `All (${allGoals.length})`,
      content: renderGoalList(allGoals),
    },
    {
      id: 'active',
      label: `Active (${activeCount})`,
      content: renderGoalList(allGoals.filter((g) => g.status === 'active')),
    },
    {
      id: 'completed',
      label: `Completed (${completedCount})`,
      content: renderGoalList(
        allGoals.filter((g) => g.status === 'completed'),
      ),
    },
    {
      id: 'paused',
      label: `Paused (${pausedCount})`,
      content: renderGoalList(allGoals.filter((g) => g.status === 'paused')),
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
          description="You can review loaded personal goals. Reconnect before creating, updating, or deleting goals."
          actionLabel="Retry sync"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh personal goals"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      <section
        aria-labelledby="personal-goals-heading"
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
              <Target
                className="h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <h1
                id="personal-goals-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Personal Study Goals
              </h1>
            </div>

            <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
              <span>{allGoals.length} total</span>
              <span aria-hidden="true"> · </span>
              <span>{activeCount} active</span>
              <span aria-hidden="true"> · </span>
              <span>{completedCount} completed</span>
              <span aria-hidden="true"> · </span>
              <span>{pausedCount} paused</span>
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
          aria-label="Personal goals boundary notice"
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
            Personal goals belong strictly to your Universal Account (
            <code className="font-mono text-[var(--color-text)]">
              workspaceScope: personal
            </code>
            ) and persist even if you join or leave an institution.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="create-goal-form-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="create-goal-form-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Add a Personal Goal
        </h2>
        <form
          onSubmit={(event) => void handleCreateGoal(event)}
          className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          noValidate
        >
          <Input
            label="Goal title"
            name="goalTitle"
            placeholder="e.g., Complete Organic Chemistry Mechanisms"
            maxLength={120}
            value={newTitle}
            onChange={(event) => {
              setNewTitle(event.target.value);
              if (titleError) {
                setTitleError(undefined);
              }
            }}
            error={titleError}
          />
          <Input
            label="Target milestone"
            name="goalTarget"
            placeholder="e.g., 5 synthesis sets by Friday"
            maxLength={120}
            value={newTarget}
            onChange={(event) => {
              setNewTarget(event.target.value);
              if (targetError) {
                setTargetError(undefined);
              }
            }}
            error={targetError}
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={isCreating}
            loadingLabel="Creating..."
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create Goal</span>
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
          ariaLabel="Filter personal goals by status"
          items={tabItems}
          value={statusFilter}
          onValueChange={setStatusFilter}
        />
      )}
    </div>
  );
}
