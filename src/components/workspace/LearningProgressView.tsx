'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Link2,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Checkbox,
  Collapsible,
  Input,
  MasteryBar,
  MetricStatTile,
  ProgressRing,
  Select,
  Tabs,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  CLIENT_ERROR_CATEGORY_ORDER,
  CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT,
  formatAttemptStatusLabel,
  formatErrorCategoryLabel,
  formatLinkedActivityKindLabel,
  formatScheduleItemStatusLabel,
  type ClientLearnerLearningLoopSummary,
  type ClientLearningLoopAccessibleTestPicker,
  type ClientLearningLoopPlanInstancePicker,
  type ClientLearningLoopReleasedEvaluationPicker,
  type ClientLearningLoopSyncOutcome,
  type ClientLinkedActivityKind,
} from './learningLoopClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface LearningProgressViewProps {
  readonly userId: string;
  readonly initialSummary: ClientLearnerLearningLoopSummary | null;
  readonly initialPlanInstances: readonly ClientLearningLoopPlanInstancePicker[];
  readonly initialAccessibleTests: readonly ClientLearningLoopAccessibleTestPicker[];
  readonly initialReleasedEvaluations: readonly ClientLearningLoopReleasedEvaluationPicker[];
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?: 'overview' | 'links' | 'mastery';
  readonly initialTopicQuery?: string;
  readonly initialWeakOnly?: boolean;
  readonly initialLinkError?: string | null;
  readonly initialSyncError?: string | null;
  readonly initialExternalAssignmentRef?: string;
  readonly initialTitleSnapshot?: string;
}

function formatPercent(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return 'Not assessed';
  }
  return `${Math.round(value * 10) / 10}%`;
}

function formatShortDate(iso: string | null): string {
  if (!iso) {
    return 'Not recorded';
  }
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(parsed));
}

function buildDiagnosticInsight(summary: ClientLearnerLearningLoopSummary): string {
  if (summary.releasedEvaluationCount === 0 && summary.activePlanCount === 0) {
    return 'Adopt a study plan and complete an assessment to unlock coverage vs. mastery diagnostics.';
  }
  if (summary.releasedEvaluationCount === 0) {
    return `You have ${summary.averageScheduleCoveragePercent}% self-reported coverage. Complete and release an assessment to establish measured mastery.`;
  }
  if (summary.masteryCoverageGapPercent > 15) {
    return `Schedule coverage leads measured mastery by +${summary.masteryCoverageGapPercent}%. Focus on ${summary.weakTopics.length} weak topic(s) below ${CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT}% before advancing.`;
  }
  if (summary.masteryCoverageGapPercent < -10) {
    return `Measured mastery (${summary.averageMeasuredMasteryPercent}%) exceeds your logged schedule coverage — keep logging completed sessions for pacing clarity.`;
  }
  return `Your study pace (${summary.averageScheduleCoveragePercent}% coverage) and measured accuracy (${summary.averageMeasuredMasteryPercent}% mastery) are well aligned.`;
}

export function LearningProgressView({
  userId,
  initialSummary,
  initialPlanInstances,
  initialAccessibleTests,
  initialReleasedEvaluations,
  initialPersistenceAvailable = true,
  initialError = null,
  initialActiveTab = 'overview',
  initialTopicQuery = '',
  initialWeakOnly = false,
  initialLinkError = null,
  initialSyncError = null,
  initialExternalAssignmentRef = '',
  initialTitleSnapshot = '',
}: LearningProgressViewProps) {
  const { pushToast } = useToast();

  const [summary, setSummary] =
    useState<ClientLearnerLearningLoopSummary | null>(initialSummary);
  const [releasedEvaluations, setReleasedEvaluations] = useState<
    readonly ClientLearningLoopReleasedEvaluationPicker[]
  >(initialReleasedEvaluations);
  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);

  // Progressive disclosure drawers
  const [isSyncDrawerOpen, setIsSyncDrawerOpen] = useState(
    Boolean(initialSyncError),
  );
  const [isLinkDrawerOpen, setIsLinkDrawerOpen] = useState(
    Boolean(
      initialLinkError ||
        initialTitleSnapshot ||
        initialExternalAssignmentRef,
    ),
  );

  // Link Schedule Item to Assessment form state (preserved across errors)
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>(
    initialPlanInstances[0]?.id ?? '',
  );
  const [selectedScheduleItemId, setSelectedScheduleItemId] = useState<string>(
    initialPlanInstances[0]?.items[0]?.id ?? '',
  );
  const [linkKind, setLinkKind] =
    useState<ClientLinkedActivityKind>('examination');
  const [selectedTestSnapshotKey, setSelectedTestSnapshotKey] =
    useState<string>(
      initialAccessibleTests[0]
        ? `${initialAccessibleTests[0].testId}::${initialAccessibleTests[0].snapshotId}`
        : '',
    );
  const [externalAssignmentRef, setExternalAssignmentRef] = useState(
    initialExternalAssignmentRef,
  );
  const [titleSnapshot, setTitleSnapshot] = useState(initialTitleSnapshot);
  const [isLinking, setIsLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(initialLinkError);

  // Topic Mastery filter state
  const [topicQuery, setTopicQuery] = useState(initialTopicQuery);
  const [weakOnly, setWeakOnly] = useState(initialWeakOnly);

  // Sync Released Evaluation form state (preserved across errors)
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string>(
    initialReleasedEvaluations[0]?.evaluationId ?? '',
  );
  const [syncTargetInstanceId, setSyncTargetInstanceId] = useState<string>(
    initialPlanInstances[0]?.id ?? '',
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(initialSyncError);
  const [lastSyncOutcome, setLastSyncOutcome] =
    useState<ClientLearningLoopSyncOutcome | null>(null);

  const selectedPlanInstance = useMemo(
    () =>
      initialPlanInstances.find((plan) => plan.id === selectedInstanceId) ??
      null,
    [initialPlanInstances, selectedInstanceId],
  );

  const planInstanceOptions: SelectOption[] = useMemo(
    () =>
      initialPlanInstances.map((plan) => ({
        value: plan.id,
        label: `${plan.title} (${plan.items.length} items)`,
      })),
    [initialPlanInstances],
  );

  const scheduleItemOptions: SelectOption[] = useMemo(
    () =>
      (selectedPlanInstance?.items ?? []).map((item) => ({
        value: item.id,
        label: `${item.title} (${item.scheduledDate} · ${formatScheduleItemStatusLabel(item.status)})`,
      })),
    [selectedPlanInstance],
  );

  const accessibleTestOptions: SelectOption[] = useMemo(
    () =>
      initialAccessibleTests.map((test) => ({
        value: `${test.testId}::${test.snapshotId}`,
        label: `${test.title} (v${test.versionNumber} · ${test.monetizationKind})`,
      })),
    [initialAccessibleTests],
  );

  const linkKindOptions: SelectOption[] = [
    { value: 'examination', label: 'Examination' },
    { value: 'practice', label: 'Practice' },
    { value: 'revision', label: 'Revision' },
    { value: 'assignment_ref', label: 'Assignment Reference' },
  ];

  const syncInstanceOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'None (mastery & Error Notebook only — no proposals)' },
      ...initialPlanInstances.map((plan) => ({
        value: plan.id,
        label: `${plan.title} (stage pending weak-topic proposals)`,
      })),
    ],
    [initialPlanInstances],
  );

  const releasedEvaluationOptions: SelectOption[] = useMemo(
    () =>
      releasedEvaluations.map((ev) => ({
        value: ev.evaluationId,
        label: `${ev.testTitle} · ${ev.mode} · ${ev.scorePercent}%${ev.alreadySynced ? ' (Synced)' : ''}`,
      })),
    [releasedEvaluations],
  );

  const filteredTopicMastery = useMemo(() => {
    const records = summary?.topicMastery ?? [];
    const normalizedQuery = topicQuery.trim().toLowerCase();
    return records.filter((record) => {
      if (
        weakOnly &&
        !(
          record.assessedQuestionCount > 0 &&
          record.measuredAssessmentMasteryPercent <
            CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT
        )
      ) {
        return false;
      }
      if (normalizedQuery.length > 0) {
        const haystack = [
          record.topicKey,
          record.syllabusId ?? '',
          record.subjectId ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      }
      return true;
    });
  }, [summary, topicQuery, weakOnly]);

  function handleInstanceChange(nextInstanceId: string) {
    setSelectedInstanceId(nextInstanceId);
    const nextPlan = initialPlanInstances.find(
      (plan) => plan.id === nextInstanceId,
    );
    setSelectedScheduleItemId(nextPlan?.items[0]?.id ?? '');
  }

  async function handleRefreshSummary() {
    if (isRefreshing) {
      return;
    }
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/learning-loop/summary', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        summary?: ClientLearnerLearningLoopSummary;
      } & ApiErrorPayload;

      if (!response.ok || !payload.summary) {
        throw new Error(
          payload.error?.message ??
            'Unable to refresh your unified learning loop summary.',
        );
      }

      setSummary(payload.summary);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh your unified learning loop summary.';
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

  async function submitLinkScheduleItem() {
    if (isLinking) {
      return;
    }

    if (!selectedInstanceId || !selectedScheduleItemId) {
      setLinkError(
        'Select a personal study plan instance and a schedule item before linking.',
      );
      return;
    }

    const [parsedTestId, parsedSnapshotId] = selectedTestSnapshotKey
      ? selectedTestSnapshotKey.split('::')
      : ['', ''];
    const trimmedAssignmentRef = externalAssignmentRef.trim();

    if (linkKind !== 'assignment_ref' && !parsedTestId && !parsedSnapshotId) {
      setLinkError(
        'Select an accessible published assessment to link for practice, examination, or revision.',
      );
      return;
    }

    if (
      linkKind === 'assignment_ref' &&
      trimmedAssignmentRef.length === 0 &&
      !parsedTestId &&
      !parsedSnapshotId
    ) {
      setLinkError(
        'Enter an external assignment reference or choose a published assessment.',
      );
      return;
    }

    setIsLinking(true);
    setLinkError(null);

    try {
      const requestBody: Record<string, unknown> = {
        instanceId: selectedInstanceId,
        scheduleItemId: selectedScheduleItemId,
        kind: linkKind,
      };
      if (parsedTestId) {
        requestBody.testId = parsedTestId;
      }
      if (parsedSnapshotId) {
        requestBody.publishedSnapshotId = parsedSnapshotId;
      }
      if (trimmedAssignmentRef.length > 0) {
        requestBody.externalAssignmentRef = trimmedAssignmentRef;
      }
      if (titleSnapshot.trim().length > 0) {
        requestBody.titleSnapshot = titleSnapshot.trim();
      }

      const response = await fetch('/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify(requestBody),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        link?: { id: string; titleSnapshot: string };
      } & ApiErrorPayload;

      if (!response.ok || !payload.link) {
        throw new Error(
          payload.error?.message ??
            'Could not link the schedule item to the assessment.',
        );
      }

      setExternalAssignmentRef('');
      setTitleSnapshot('');
      setIsLinkDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Activity linked',
        description: `Linked "${payload.link.titleSnapshot}" to your personal schedule.`,
      });
      await handleRefreshSummary();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not link the schedule item to the assessment.';
      setLinkError(message);
      pushToast({
        variant: 'danger',
        title: 'Linking failed',
        description: message,
      });
    } finally {
      setIsLinking(false);
    }
  }

  function handleLinkFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitLinkScheduleItem();
  }

  async function submitSyncReleasedEvaluation() {
    if (isSyncing) {
      return;
    }

    if (!selectedEvaluationId) {
      setSyncError('Select a released evaluation to synchronize.');
      return;
    }

    setIsSyncing(true);
    setSyncError(null);

    try {
      const requestBody: Record<string, unknown> = {
        evaluationId: selectedEvaluationId,
      };
      if (syncTargetInstanceId.trim().length > 0) {
        requestBody.instanceId = syncTargetInstanceId.trim();
      }

      const response = await fetch('/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify(requestBody),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        outcome?: ClientLearningLoopSyncOutcome;
      } & ApiErrorPayload;

      if (!response.ok || !payload.outcome) {
        throw new Error(
          payload.error?.message ??
            'Could not synchronize the released evaluation.',
        );
      }

      const outcome = payload.outcome;
      setLastSyncOutcome(outcome);
      setReleasedEvaluations((current) =>
        current.map((item) =>
          item.evaluationId === outcome.evaluationId
            ? { ...item, alreadySynced: true }
            : item,
        ),
      );
      setIsSyncDrawerOpen(false);

      pushToast({
        variant: outcome.alreadySynced ? 'info' : 'success',
        title: outcome.alreadySynced
          ? 'Already synchronized'
          : 'Evaluation synchronized',
        description: outcome.alreadySynced
          ? 'Idempotent replay confirmed: zero duplicate Error Notebook entries or proposals created.'
          : `Updated ${outcome.updatedTopics.length} topic(s), logged ${outcome.createdErrorEntriesCount} Error Notebook item(s), and staged ${outcome.stagedProposalIds.length} pending proposal(s).`,
      });
      await handleRefreshSummary();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not synchronize the released evaluation.';
      setSyncError(message);
      pushToast({
        variant: 'danger',
        title: 'Synchronization failed',
        description: message,
      });
    } finally {
      setIsSyncing(false);
    }
  }

  function handleSyncFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitSyncReleasedEvaluation();
  }

  if (!initialPersistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="empty"
          badgeLabel="Persistence setup needed"
          title="Learning Loop persistence is not configured in this environment"
          description="Configure Firebase Admin credentials and Firestore to persist personal plan-activity links, measured topic mastery records, Error Notebook entries, and approval-gated planning proposals."
          actionLabel="Open Study Planner"
          actionHref="/app/planner"
          secondaryActionLabel="Manage Account"
          secondaryActionHref="/app/account"
        />
      </div>
    );
  }

  if (!summary && loadError) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          badgeLabel="Progress load error"
          title="Unable to load your unified learning loop dashboard"
          description={loadError}
          actionLabel="Retry loading"
          onAction={() => void handleRefreshSummary()}
          secondaryActionLabel="Open Study Planner"
          secondaryActionHref="/app/planner"
        />
      </div>
    );
  }

  const activeSummary: ClientLearnerLearningLoopSummary = summary ?? {
    userId,
    generatedAt: '',
    activePlanCount: 0,
    averageScheduleCoveragePercent: 0,
    averageMeasuredMasteryPercent: 0,
    masteryCoverageGapPercent: 0,
    linkedActivities: [],
    topicMastery: [],
    weakTopics: [],
    unresolvedErrorCount: 0,
    errorCountsByCategory: {
      conceptual: 0,
      factual: 0,
      recall: 0,
      application: 0,
      calculation: 0,
      carelessness: 0,
      time_management: 0,
    },
    pendingProposalCount: 0,
    releasedEvaluationCount: 0,
  };

  const hasFiltersActive = topicQuery.trim().length > 0 || weakOnly;

  const overviewPanel = (
    <div className="space-y-6">
      {/* Dual-Ring Diagnostic Hero */}
      <section
        aria-labelledby="coverage-vs-mastery-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="coverage-vs-mastery-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Schedule Coverage vs. Measured Mastery
            </h2>
            <p className="max-w-2xl text-xs leading-5 text-[var(--color-text-muted)]">
              {buildDiagnosticInsight(activeSummary)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[var(--color-text)]">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Coverage–Mastery Gap:{' '}
                {activeSummary.masteryCoverageGapPercent > 0 ? '+' : ''}
                {activeSummary.masteryCoverageGapPercent}%
              </span>
            </span>
            {activeSummary.weakTopics.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-warning-ink)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {activeSummary.weakTopics.length} Weak Topic(s) (&lt; 70%)
                </span>
              </span>
            ) : null}
          </div>
        </div>

        {activeSummary.activePlanCount === 0 &&
        activeSummary.linkedActivities.length === 0 &&
        activeSummary.releasedEvaluationCount === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="Learning loop ready"
              title="No active plans, linked assessments, or released evaluations yet"
              description="Start by creating or adopting a personal study plan, then take an assessment in Exams & Practice and review released outcomes in Results & Rankings to close your learning loop."
              actionLabel="Open Study Planner"
              actionHref="/app/planner"
              secondaryActionLabel="Open Exams & Practice"
              secondaryActionHref="/app/exams"
            />
          </div>
        ) : null}

        <div
          data-tour="progress-dual-rings"
          className="mt-5 grid gap-4 md:grid-cols-2"
        >
          <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ProgressRing
                value={activeSummary.averageScheduleCoveragePercent}
                size={84}
                strokeWidth={8}
                label="SELF-REPORTED SCHEDULE COVERAGE"
                sublabel={`Across ${activeSummary.activePlanCount} active study plan(s)`}
                tone="primary"
              />
              <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                Self-Reported
              </span>
            </div>
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              Tracks completed calendar activities only and never implies topic
              mastery.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ProgressRing
                value={activeSummary.averageMeasuredMasteryPercent}
                size={84}
                strokeWidth={8}
                label="MEASURED ASSESSMENT MASTERY"
                sublabel={`From ${activeSummary.releasedEvaluationCount} released evaluation(s)`}
                tone="secondary"
              />
              <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                Released Assessments
              </span>
            </div>
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              Derived strictly from released assessment evaluations — never
              inflated by unreleased attempts.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricStatTile
            label="Active Personal Plans"
            value={activeSummary.activePlanCount}
            tone="primary"
          />
          <MetricStatTile
            label="Released Evaluations"
            value={activeSummary.releasedEvaluationCount}
            tone="secondary"
          />
          <MetricStatTile
            label="Unresolved Error Notebook"
            value={activeSummary.unresolvedErrorCount}
            tone="warning"
          />
          <MetricStatTile
            label="Pending Approval Proposals"
            value={activeSummary.pendingProposalCount}
            badge="Approval-Gated"
            tone="accent"
          />
        </div>
      </section>

      {/* Error Notebook Category Counts + Quick Loop Links */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="error-notebook-breakdown-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="error-notebook-breakdown-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Unresolved Error Notebook Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Missed questions classified across all 7 Error Notebook categories.
              </p>
            </div>
            <Link
              href="/app/planner"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Review in Planner</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          <dl className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {CLIENT_ERROR_CATEGORY_ORDER.map((category) => (
              <div
                key={category}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2.5"
              >
                <dt className="text-xs font-medium text-[var(--color-text)]">
                  {formatErrorCategoryLabel(category)}
                </dt>
                <dd className="font-mono text-xs font-semibold tabular-nums text-[var(--color-text)]">
                  {activeSummary.errorCountsByCategory[category] ?? 0}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          aria-labelledby="loop-quick-nav-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-4"
        >
          <h2
            id="loop-quick-nav-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Closed Learning Loop
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Move across planning, exams, and scorecards.
          </p>
          <div className="mt-4 space-y-2.5">
            <Link
              href="/app/planner"
              className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Study Planner &amp; Proposals</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href="/app/exams"
              className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Exams &amp; Practice Runner</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href="/app/results"
              className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Results &amp; Scorecards</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );

  const masteryPanel = (
    <div className="space-y-6">
      {syncError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-[var(--color-danger-ink)]">
              {syncError}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void submitSyncReleasedEvaluation()}
              isLoading={isSyncing}
              loadingLabel="Retrying..."
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSyncError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {lastSyncOutcome ? (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs text-[var(--color-text)]"
        >
          <p className="font-semibold">
            {lastSyncOutcome.alreadySynced
              ? 'Evaluation already synchronized (idempotent replay)'
              : 'Released evaluation synchronized cleanly'}
          </p>
          <p className="mt-1 tabular-nums text-[var(--color-text-muted)]">
            Topics tracked: {lastSyncOutcome.updatedTopics.length} · Error
            Notebook entries added: {lastSyncOutcome.createdErrorEntriesCount} ·
            Pending proposals staged: {lastSyncOutcome.stagedProposalIds.length}
          </p>
        </div>
      ) : null}

      {releasedEvaluations.length === 0 ? (
        <StateSurface
          compact
          variant="empty"
          badgeLabel="No released evaluations"
          title="No released evaluations available to synchronize yet"
          description="Complete an assessment in Exams & Practice and wait for evaluation release in Results & Rankings. Unreleased evaluations are never exposed or synced."
          actionLabel="Open Results & Rankings"
          actionHref="/app/results"
          secondaryActionLabel="Open Exams & Practice"
          secondaryActionHref="/app/exams"
        />
      ) : null}

      <section
        aria-labelledby="topic-mastery-list-heading"
        data-tour="progress-mastery-list"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="topic-mastery-list-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Topic Mastery &amp; Weak-Topic Signals
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Target line marks {CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT}%
              measured assessment mastery. Topics below are flagged even if
              self-reported coverage is 100%.
            </p>
          </div>
          <span className="font-mono text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
            {filteredTopicMastery.length} of {activeSummary.topicMastery.length}{' '}
            topic(s)
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Input
            label="Filter topics"
            name="topicQuery"
            placeholder="Search by topic key, syllabus, or subject..."
            value={topicQuery}
            onChange={(event) => setTopicQuery(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Checkbox
              label={`Weak topics only (< ${CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT}%)`}
              checked={weakOnly}
              onChange={(event) => setWeakOnly(event.target.checked)}
            />
            {hasFiltersActive ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setTopicQuery('');
                  setWeakOnly(false);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset filters</span>
              </Button>
            ) : null}
          </div>
        </div>

        {activeSummary.topicMastery.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No measured mastery yet"
              title="Synchronize a released evaluation to build measured topic mastery"
              description="Topic mastery records track assessed questions, practice vs. examination accuracy, and coverage-vs-mastery gaps."
              actionLabel="Open Results & Rankings"
              actionHref="/app/results"
              secondaryActionLabel="Open Exams & Practice"
              secondaryActionHref="/app/exams"
            />
          </div>
        ) : filteredTopicMastery.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No matching topics"
              title="No topics match your current filter"
              description="Clear the search query or turn off the weak-topics-only toggle to inspect all tracked topics."
              actionLabel="Reset filters"
              onAction={() => {
                setTopicQuery('');
                setWeakOnly(false);
              }}
            />
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--color-divider)]">
            {filteredTopicMastery.map((record) => {
              const isWeak =
                record.assessedQuestionCount > 0 &&
                record.measuredAssessmentMasteryPercent <
                  CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT;
              return (
                <li
                  key={record.id}
                  className="space-y-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {record.topicKey}
                      </p>
                      <p className="mt-0.5 text-xs tabular-nums text-[var(--color-text-muted)]">
                        {record.correctQuestionCount} /{' '}
                        {record.assessedQuestionCount} questions correct · Last
                        assessed: {formatShortDate(record.lastAssessedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isWeak ? (
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-ink)]">
                          <AlertTriangle
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Weak Topic (&lt; 70%)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>On Track</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <MasteryBar
                      label="Measured Assessment Mastery"
                      value={record.measuredAssessmentMasteryPercent}
                      threshold={CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT}
                      meta={`70% target`}
                      tone={isWeak ? 'warning' : 'secondary'}
                    />
                    <MasteryBar
                      label="Self-Reported Schedule Coverage"
                      value={record.selfReportedCoveragePercent}
                      tone="primary"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[var(--color-text-muted)]">
                      Practice:{' '}
                      <strong className="font-semibold text-[var(--color-text)]">
                        {formatPercent(record.practiceAccuracyPercent)}
                      </strong>
                    </span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[var(--color-text-muted)]">
                      Exam:{' '}
                      <strong className="font-semibold text-[var(--color-text)]">
                        {formatPercent(record.examinationAccuracyPercent)}
                      </strong>
                    </span>
                    <span className="text-[var(--color-text-muted)]">
                      {record.syncedEvaluationIds.length} synced evaluation(s)
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );

  const linksPanel = (
    <div className="space-y-6">
      {linkError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-[var(--color-danger-ink)]">
              {linkError}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void submitLinkScheduleItem()}
              isLoading={isLinking}
              loadingLabel="Retrying..."
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLinkError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {initialPlanInstances.length === 0 ? (
        <StateSurface
          compact
          variant="empty"
          badgeLabel="No personal plans yet"
          title="Adopt or create a personal study plan first"
          description="Once you have at least one personal plan instance with schedule items in Study Planner, you can link activities directly to practice sets, exams, or assignment references."
          actionLabel="Open Study Planner"
          actionHref="/app/planner"
        />
      ) : null}

      <section
        aria-labelledby="linked-activities-list-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="linked-activities-list-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Linked Plan Activities &amp; Assessments
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Access is verified automatically on every load;
              unreleased assessment scores are strictly omitted.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
              {activeSummary.linkedActivities.length} link(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsLinkDrawerOpen(true)}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Link Activity</span>
            </Button>
          </div>
        </div>

        {activeSummary.linkedActivities.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No linked activities"
              title="No schedule items linked to assessments yet"
              description="Link a personal plan item to track schedule completion alongside dynamic entitlement status, attempt status, and released scores."
              actionLabel="Link Plan Activity"
              onAction={() => setIsLinkDrawerOpen(true)}
              secondaryActionLabel="Open Exams & Practice"
              secondaryActionHref="/app/exams"
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--color-divider)]">
            {activeSummary.linkedActivities.map((item) => (
              <li
                key={item.link.id}
                className="space-y-2.5 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      {item.link.titleSnapshot}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Schedule item: {item.scheduleItemTitle}
                      {item.scheduledDate ? ` · Due ${item.scheduledDate}` : ''}
                      {item.link.externalAssignmentRef
                        ? ` · Ref: ${item.link.externalAssignmentRef}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text)]">
                      {formatLinkedActivityKindLabel(item.link.kind)}
                    </span>
                    <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text)]">
                      Schedule: {formatScheduleItemStatusLabel(item.scheduleStatus)}
                    </span>
                    {item.entitlementAllowed ? (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Access Granted</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-danger-ink)]">
                        <Lock
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Entitlement Required</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--color-text-muted)]">
                  <span>
                    Latest attempt:{' '}
                    <strong className="font-medium text-[var(--color-text)]">
                      {formatAttemptStatusLabel(item.latestAttemptStatus)}
                    </strong>
                  </span>
                  <span>
                    Latest released score:{' '}
                    <strong className="font-medium text-[var(--color-text)]">
                      {item.latestReleasedScorePercent !== null
                        ? `${item.latestReleasedScorePercent}%`
                        : 'Pending release / none'}
                    </strong>
                  </span>
                  {!item.entitlementAllowed ? (
                    <span className="font-mono text-xs text-[var(--color-danger-ink)]">
                      Reason: {item.entitlementReason}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'overview',
      label: 'Learning Loop Overview',
      content: overviewPanel,
    },
    {
      id: 'mastery',
      label: `Topic Mastery & Sync (${activeSummary.topicMastery.length})`,
      content: masteryPanel,
    },
    {
      id: 'links',
      label: `Linked Activities (${activeSummary.linkedActivities.length})`,
      content: linksPanel,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-[var(--color-danger-ink)]">
              {loadError}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleRefreshSummary()}
              isLoading={isRefreshing}
              loadingLabel="Refreshing..."
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLoadError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <WorkspacePageHeader
        groupLabel="Assessments & Mastery"
        title="Unified Progress & Learning Loop"
        subtitle="Compare self-reported schedule coverage with measured assessment mastery, surface weak topics below 70%, and stage approval-gated recovery blocks."
        infoPopover={{
          label: 'Time spent vs. actual quiz mastery',
          title: 'How progress is measured',
          body: 'Plan progress tracks your study time and completed blocks. Actual mastery comes from released practice and test scores.',
        }}
        badges={
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PERSONAL WORKSPACE ONLY</span>
          </span>
        }
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsLinkDrawerOpen(true)}
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Link Plan Activity</span>
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setIsSyncDrawerOpen(true)}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sync Released Evaluation</span>
            </Button>
          </>
        }
        secondaryActions={[
          {
            id: 'link-plan-activity',
            label: 'Link Plan Activity',
            onSelect: () => setIsLinkDrawerOpen(true),
          },
          {
            id: 'refresh-progress',
            label: isRefreshing ? 'Refreshing...' : 'Refresh Progress',
            onSelect: () => void handleRefreshSummary(),
          },
        ]}
      />

      <Tabs
        ariaLabel="Unified learning loop dashboard sections"
        items={tabItems}
        value={activeTab}
        onValueChange={setActiveTab}
      />

      <Collapsible
        title="How Schedule Coverage, Measured Mastery & Entitlements Interact"
        description="Inspect invariant rules governing this closed learning loop."
      >
        <ul className="space-y-2 text-xs leading-5 text-[var(--color-text-muted)]">
          <li>
            <strong className="font-semibold text-[var(--color-text)]">
              Separate Signals:
            </strong>{' '}
            Self-reported schedule completion tracks study time and task
            coverage; measured mastery reflects released assessment accuracy.
          </li>
          <li>
            <strong className="font-semibold text-[var(--color-text)]">
              Separate Test Access:
            </strong>{' '}
            Adopting a study plan never unlocks linked private or paid tests;
            entitlements are re-checked dynamically on every load.
          </li>
          <li>
            <strong className="font-semibold text-[var(--color-text)]">
              Learner Schedule Autonomy:
            </strong>{' '}
            Weak-topic recovery blocks are staged as pending adaptive proposals
            for explicit accept/reject review in Study Planner.
          </li>
        </ul>
      </Collapsible>

      {/* Drawer 1: Sync Released Evaluation */}
      <ActionDrawerForm
        open={isSyncDrawerOpen}
        onClose={() => !isSyncing && setIsSyncDrawerOpen(false)}
        title="Sync Released Evaluation"
        description="Feed a released evaluation into measured topic mastery and Error Notebook. Optionally stage pending weak-topic proposals without altering your schedule."
        submitLabel="Sync Outcome"
        isSubmitting={isSyncing}
        submitDisabled={releasedEvaluations.length === 0}
        onSubmit={handleSyncFormSubmit}
      >
        {syncError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            {syncError}
          </div>
        ) : null}

        {releasedEvaluations.length === 0 ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No released evaluations"
            title="No released evaluations available to synchronize yet"
            description="Complete an assessment in Exams & Practice and wait for evaluation release in Results & Rankings."
            actionLabel="Open Results & Rankings"
            actionHref="/app/results"
          />
        ) : (
          <>
            <Select
              label="Released evaluation"
              name="evaluationId"
              options={releasedEvaluationOptions}
              value={selectedEvaluationId}
              onChange={(event) => setSelectedEvaluationId(event.target.value)}
            />
            <Select
              label="Optional plan for weak-topic proposals"
              name="syncTargetInstanceId"
              options={syncInstanceOptions}
              value={syncTargetInstanceId}
              onChange={(event) => setSyncTargetInstanceId(event.target.value)}
            />
          </>
        )}
      </ActionDrawerForm>

      {/* Drawer 2: Link Plan Activity */}
      <ActionDrawerForm
        open={isLinkDrawerOpen}
        onClose={() => !isLinking && setIsLinkDrawerOpen(false)}
        title="Link Schedule Item to Assessment"
        description="Connect a personal schedule activity to an assessment or assignment reference. Paid or private tests require separate access."
        submitLabel="Link Schedule Item"
        isSubmitting={isLinking}
        submitDisabled={initialPlanInstances.length === 0}
        onSubmit={handleLinkFormSubmit}
      >
        {linkError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            {linkError}
          </div>
        ) : null}

        {initialPlanInstances.length === 0 ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No personal plans yet"
            title="Adopt or create a personal study plan first"
            description="Create or adopt a study plan in Study Planner before linking schedule activities."
            actionLabel="Open Study Planner"
            actionHref="/app/planner"
          />
        ) : (
          <>
            <Select
              label="Personal plan instance"
              name="instanceId"
              options={planInstanceOptions}
              value={selectedInstanceId}
              onChange={(event) => handleInstanceChange(event.target.value)}
            />
            <Select
              label="Schedule item"
              name="scheduleItemId"
              options={scheduleItemOptions}
              placeholder={
                scheduleItemOptions.length === 0
                  ? 'No schedule items in this plan'
                  : undefined
              }
              value={selectedScheduleItemId}
              onChange={(event) =>
                setSelectedScheduleItemId(event.target.value)
              }
              disabled={scheduleItemOptions.length === 0}
            />
            <Select
              label="Linked activity kind"
              name="kind"
              options={linkKindOptions}
              value={linkKind}
              onChange={(event) =>
                setLinkKind(event.target.value as ClientLinkedActivityKind)
              }
            />
            {linkKind === 'assignment_ref' ? (
              <Input
                label="External assignment reference"
                name="externalAssignmentRef"
                placeholder="e.g., assign-physics-week-2"
                maxLength={200}
                value={externalAssignmentRef}
                onChange={(event) =>
                  setExternalAssignmentRef(event.target.value)
                }
              />
            ) : (
              <Select
                label="Published assessment"
                name="testSnapshot"
                options={accessibleTestOptions}
                placeholder={
                  accessibleTestOptions.length === 0
                    ? 'No accessible published tests available'
                    : undefined
                }
                value={selectedTestSnapshotKey}
                onChange={(event) =>
                  setSelectedTestSnapshotKey(event.target.value)
                }
                disabled={accessibleTestOptions.length === 0}
              />
            )}
            <Input
              label="Display title override (optional)"
              name="titleSnapshot"
              placeholder="Defaults to the assessment or schedule item title"
              maxLength={200}
              value={titleSnapshot}
              onChange={(event) => setTitleSnapshot(event.target.value)}
            />
          </>
        )}
      </ActionDrawerForm>
    </div>
  );
}
