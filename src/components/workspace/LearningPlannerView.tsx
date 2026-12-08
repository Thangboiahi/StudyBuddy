'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  GitMerge,
  Layers,
  Lightbulb,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Collapsible,
  Input,
  MasteryBar,
  MetricStatTile,
  ProgressRing,
  Select,
  Tabs,
  Textarea,
  useToast,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  CardActionMenu,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  ERROR_CATEGORY_OPTIONS,
  RECURRENCE_OPTIONS,
  SCHEDULE_STATUS_OPTIONS,
  VISIBILITY_OPTIONS,
  buildPlannerReminders,
  computeClientCoveragePercent,
  extractDateKey,
  formatCalendarSyncStatusLabel,
  formatErrorCategoryLabel,
  formatProposalKindLabel,
  formatRecurrenceLabel,
  type AdaptivePlanningProposalView,
  type CalendarSyncConflictStatusView,
  type ErrorNotebookCategoryView,
  type ErrorNotebookEntryView,
  type PlanVisibilityView,
  type RecurrencePatternView,
  type ScheduleActivityItemView,
  type ScheduleItemStatusView,
  type SchedulePlanInstanceView,
  type StudyPlanSourceView,
  type SyncedCalendarBindingView,
} from './plannerClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface LearningPlannerViewProps {
  readonly initialPlans: readonly StudyPlanSourceView[] | null;
  readonly initialInstances: readonly SchedulePlanInstanceView[] | null;
  readonly initialCalendarBindings?: readonly SyncedCalendarBindingView[];
  readonly calendarProviderConfigured?: boolean;
  readonly initialErrorEntries?: readonly ErrorNotebookEntryView[];
  readonly initialProposals?: readonly AdaptivePlanningProposalView[];
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
  readonly todayDate?: string;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

type ScheduleFilterTab = 'all' | 'due_today' | 'remaining' | 'completed';

function getStatusBadgeClasses(status: ScheduleItemStatusView): {
  badgeClass: string;
  label: string;
} {
  switch (status) {
    case 'completed':
      return {
        badgeClass:
          'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)] border-[var(--color-success)]',
        label: 'Completed',
      };
    case 'in_progress':
      return {
        badgeClass:
          'bg-[var(--color-info-subtle)] text-[var(--color-info-ink)] border-[var(--color-info)]',
        label: 'In progress',
      };
    case 'partially_completed':
      return {
        badgeClass:
          'bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)] border-[var(--color-brand-secondary)]',
        label: 'Partially completed',
      };
    case 'rescheduled':
      return {
        badgeClass:
          'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)] border-[var(--color-warning)]',
        label: 'Rescheduled',
      };
    case 'skipped':
      return {
        badgeClass:
          'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
        label: 'Skipped',
      };
    case 'not_started':
    default:
      return {
        badgeClass:
          'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
        label: 'Not started',
      };
  }
}

function getCalendarSyncStatusBadgeClasses(
  status: CalendarSyncConflictStatusView,
): string {
  switch (status) {
    case 'none':
      return 'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)] border-[var(--color-success)]';
    case 'duplicate_detected':
      return 'bg-[var(--color-info-subtle)] text-[var(--color-info-ink)] border-[var(--color-info)]';
    case 'time_or_title_mismatch':
      return 'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)] border-[var(--color-warning)]';
    case 'external_deleted':
    default:
      return 'bg-[var(--color-danger-subtle)] text-[var(--color-danger-ink)] border-[var(--color-danger)]';
  }
}

export function LearningPlannerView({
  initialPlans,
  initialInstances,
  initialCalendarBindings = [],
  calendarProviderConfigured = false,
  initialErrorEntries = [],
  initialProposals = [],
  persistenceConfigured = true,
  initialError = null,
  todayDate,
}: LearningPlannerViewProps) {
  const { pushToast } = useToast();
  const effectiveToday = useMemo(
    () => todayDate ?? new Date().toISOString().slice(0, 10),
    [todayDate],
  );

  const [plans, setPlans] = useState<readonly StudyPlanSourceView[] | null>(
    initialPlans,
  );
  const [instances, setInstances] = useState<
    readonly SchedulePlanInstanceView[] | null
  >(initialInstances);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    initialInstances && initialInstances.length > 0
      ? (initialInstances[0]?.id ?? null)
      : null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<string>('schedule');
  const [filterTab, setFilterTab] = useState<ScheduleFilterTab>('all');

  // Progressive disclosure drawers
  const [isCreatePlanDrawerOpen, setIsCreatePlanDrawerOpen] = useState(false);
  const [isAddTaskDrawerOpen, setIsAddTaskDrawerOpen] = useState(false);
  const [isLogErrorDrawerOpen, setIsLogErrorDrawerOpen] = useState(false);

  // Create & adopt personal study plan form state
  const [planTitle, setPlanTitle] = useState('');
  const [planObjective, setPlanObjective] = useState('');
  const [planStartDate, setPlanStartDate] = useState(effectiveToday);
  const [planEndDate, setPlanEndDate] = useState(effectiveToday);
  const [planDailyMinutes, setPlanDailyMinutes] = useState('45');
  const [planVisibility, setPlanVisibility] =
    useState<PlanVisibilityView>('private');
  const [firstActivityTitle, setFirstActivityTitle] = useState('');
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [createPlanError, setCreatePlanError] = useState<string | null>(null);

  // Adopt / update action state
  const [adoptingPlanId, setAdoptingPlanId] = useState<string | null>(null);
  const [resolvingUpdateId, setResolvingUpdateId] = useState<string | null>(
    null,
  );

  // Upsert schedule activity form state
  const [itemTitle, setItemTitle] = useState('');
  const [itemDate, setItemDate] = useState(effectiveToday);
  const [itemDuration, setItemDuration] = useState('45');
  const [itemRecurrence, setItemRecurrence] =
    useState<RecurrencePatternView>('none');
  const [itemTopicRef, setItemTopicRef] = useState('');
  const [itemNotes, setItemNotes] = useState('');
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [addItemError, setAddItemError] = useState<string | null>(null);

  // Inline progress editor state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [progressStatus, setProgressStatus] =
    useState<ScheduleItemStatusView>('in_progress');
  const [progressCompletion, setProgressCompletion] = useState('50');
  const [progressActualMinutes, setProgressActualMinutes] = useState('30');
  const [progressConfidence, setProgressConfidence] = useState('70');
  const [progressMastery, setProgressMastery] = useState('');
  const [progressNotes, setProgressNotes] = useState('');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  // External calendar sync state
  const [calendarBindings, setCalendarBindings] = useState<
    readonly SyncedCalendarBindingView[]
  >(initialCalendarBindings);
  const [isCalendarAdapterConfigured, setIsCalendarAdapterConfigured] = useState(
    calendarProviderConfigured,
  );
  const [calendarIdInput, setCalendarIdInput] = useState('primary');
  const [isSyncingCalendar, setIsSyncingCalendar] = useState(false);
  const [calendarSyncError, setCalendarSyncError] = useState<string | null>(null);
  const [calendarSyncSummary, setCalendarSyncSummary] = useState<string | null>(
    null,
  );

  // Error Notebook & adaptive planning proposals state
  const [errorEntries, setErrorEntries] = useState<
    readonly ErrorNotebookEntryView[]
  >(initialErrorEntries);
  const [proposals, setProposals] = useState<
    readonly AdaptivePlanningProposalView[]
  >(initialProposals);
  const [errorTopicTag, setErrorTopicTag] = useState('');
  const [errorCategory, setErrorCategory] =
    useState<ErrorNotebookCategoryView>('conceptual');
  const [errorReviewDate, setErrorReviewDate] = useState(effectiveToday);
  const [errorPromptSummary, setErrorPromptSummary] = useState('');
  const [errorTakeaway, setErrorTakeaway] = useState('');
  const [errorFilterCategory, setErrorFilterCategory] = useState<string>('all');
  const [isSavingErrorEntry, setIsSavingErrorEntry] = useState(false);
  const [errorNotebookError, setErrorNotebookError] = useState<string | null>(
    null,
  );
  const [togglingEntryId, setTogglingEntryId] = useState<string | null>(null);
  const [proposingEntryId, setProposingEntryId] = useState<string | null>(null);
  const [reviewingProposalId, setReviewingProposalId] = useState<string | null>(
    null,
  );
  const [proposalActionError, setProposalActionError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncOnline = () => {
      setIsOffline(!window.navigator.onLine);
    };
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const selectedInstance = useMemo(() => {
    if (!instances || instances.length === 0) {
      return null;
    }
    return (
      instances.find((inst) => inst.id === selectedInstanceId) ??
      instances[0] ??
      null
    );
  }, [instances, selectedInstanceId]);

  const reminders = useMemo(
    () => buildPlannerReminders(instances ?? [], effectiveToday),
    [instances, effectiveToday],
  );

  const coveragePercent = useMemo(
    () =>
      selectedInstance
        ? computeClientCoveragePercent(selectedInstance.items)
        : 0,
    [selectedInstance],
  );

  const totalActualMinutes = useMemo(() => {
    if (!selectedInstance) return 0;
    return selectedInstance.items.reduce(
      (sum, item) => sum + Math.max(0, item.actualMinutesSpent),
      0,
    );
  }, [selectedInstance]);

  const averageConfidence = useMemo(() => {
    if (!selectedInstance) return null;
    const scored = selectedInstance.items.filter(
      (item): item is ScheduleActivityItemView & { confidenceScore: number } =>
        typeof item.confidenceScore === 'number',
    );
    if (scored.length === 0) return null;
    const total = scored.reduce((sum, item) => sum + item.confidenceScore, 0);
    return Math.round(total / scored.length);
  }, [selectedInstance]);

  const filteredItems = useMemo(() => {
    if (!selectedInstance) return [];
    const sorted = [...selectedInstance.items].sort((a, b) =>
      a.scheduledDate.localeCompare(b.scheduledDate),
    );
    if (filterTab === 'due_today') {
      return sorted.filter(
        (item) => extractDateKey(item.scheduledDate) === effectiveToday,
      );
    }
    if (filterTab === 'remaining') {
      return sorted.filter(
        (item) => item.status !== 'completed' && item.status !== 'skipped',
      );
    }
    if (filterTab === 'completed') {
      return sorted.filter((item) => item.status === 'completed');
    }
    return sorted;
  }, [selectedInstance, filterTab, effectiveToday]);

  const groupedAgenda = useMemo(() => {
    const dueTodayOrOverdue: ScheduleActivityItemView[] = [];
    const upcoming: ScheduleActivityItemView[] = [];
    const completed: ScheduleActivityItemView[] = [];

    for (const item of filteredItems) {
      if (item.status === 'completed') {
        completed.push(item);
      } else if (extractDateKey(item.scheduledDate) <= effectiveToday) {
        dueTodayOrOverdue.push(item);
      } else {
        upcoming.push(item);
      }
    }

    return [
      { id: 'due_today', label: 'Due Today & Overdue', items: dueTodayOrOverdue },
      { id: 'upcoming', label: 'Upcoming', items: upcoming },
      { id: 'completed', label: 'Completed', items: completed },
    ].filter((group) => group.items.length > 0);
  }, [filteredItems, effectiveToday]);

  const filteredErrorEntries = useMemo(() => {
    if (errorFilterCategory === 'all') {
      return errorEntries;
    }
    return errorEntries.filter(
      (entry) => entry.category === errorFilterCategory,
    );
  }, [errorEntries, errorFilterCategory]);

  const selectedInstanceProposals = useMemo(() => {
    if (!selectedInstance) {
      return proposals;
    }
    return proposals.filter((p) => p.instanceId === selectedInstance.id);
  }, [proposals, selectedInstance]);

  const pendingProposalsCount = useMemo(
    () =>
      selectedInstanceProposals.filter((p) => p.status === 'pending').length,
    [selectedInstanceProposals],
  );

  const unresolvedErrorsCount = useMemo(
    () => errorEntries.filter((e) => !e.resolved).length,
    [errorEntries],
  );

  function replaceInstanceInState(updated: SchedulePlanInstanceView) {
    setInstances((prev) => {
      if (!prev) return [updated];
      const exists = prev.some((item) => item.id === updated.id);
      if (exists) {
        return prev.map((item) => (item.id === updated.id ? updated : item));
      }
      return [updated, ...prev];
    });
    setSelectedInstanceId(updated.id);
  }

  async function handleRefreshPlanner() {
    if (isRefreshing) {
      return;
    }
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to refresh study plans and schedules.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/planner/plans', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        plans?: StudyPlanSourceView[];
        instances?: SchedulePlanInstanceView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.plans || !payload.instances) {
        throw new Error(
          payload.error?.message ?? 'Unable to load learning planner data.',
        );
      }

      setPlans(payload.plans);
      setInstances(payload.instances);
      if (
        payload.instances.length > 0 &&
        (!selectedInstanceId ||
          !payload.instances.some((i) => i.id === selectedInstanceId))
      ) {
        setSelectedInstanceId(payload.instances[0]?.id ?? null);
      }
      setIsOffline(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh study planner.';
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

  async function handleCreateAndAdoptPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingPlan) return;

    setCreatePlanError(null);
    const trimmedTitle = planTitle.trim();
    const trimmedObjective = planObjective.trim();
    if (!trimmedTitle || !trimmedObjective) {
      setCreatePlanError('Title and study objective are required.');
      return;
    }

    const dailyMinutes = Number(planDailyMinutes);
    if (!Number.isFinite(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440) {
      setCreatePlanError('Daily target minutes must be between 1 and 1440.');
      return;
    }

    setIsCreatingPlan(true);
    try {
      const sourceItems = firstActivityTitle.trim()
        ? [
            {
              title: firstActivityTitle.trim(),
              scheduledDate: planStartDate,
              durationMinutes: Math.round(dailyMinutes),
              recurrence: 'none' as const,
            },
          ]
        : [];

      const createResponse = await fetch('/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_source',
          title: trimmedTitle,
          objective: trimmedObjective,
          visibility: planVisibility,
          startDate: planStartDate,
          endDate: planEndDate,
          dailyTargetMinutes: Math.round(dailyMinutes),
          sourceItems,
        }),
      });

      const createPayload = (await createResponse.json().catch(() => ({}))) as {
        plan?: StudyPlanSourceView;
      } & ApiErrorPayload;

      if (!createResponse.ok || !createPayload.plan) {
        throw new Error(
          createPayload.error?.message ?? 'Unable to create study plan.',
        );
      }

      const createdPlan = createPayload.plan;
      setPlans((prev) => (prev ? [createdPlan, ...prev] : [createdPlan]));

      const adoptResponse = await fetch('/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'adopt',
          planId: createdPlan.id,
        }),
      });

      const adoptPayload = (await adoptResponse.json().catch(() => ({}))) as {
        instance?: SchedulePlanInstanceView;
      } & ApiErrorPayload;

      if (!adoptResponse.ok || !adoptPayload.instance) {
        throw new Error(
          adoptPayload.error?.message ??
            'Study plan created, but could not adopt into personal schedule.',
        );
      }

      replaceInstanceInState(adoptPayload.instance);
      setPlanTitle('');
      setPlanObjective('');
      setFirstActivityTitle('');
      setIsCreatePlanDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Study plan created & adopted',
        description: `"${createdPlan.title}" is now ready in your personal schedule.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to create study plan.';
      setCreatePlanError(message);
      pushToast({
        variant: 'danger',
        title: 'Plan creation failed',
        description: message,
      });
    } finally {
      setIsCreatingPlan(false);
    }
  }

  async function handleAdoptSourcePlan(planId: string) {
    if (adoptingPlanId) return;
    setAdoptingPlanId(planId);
    try {
      const response = await fetch('/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'adopt',
          planId,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        instance?: SchedulePlanInstanceView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.instance) {
        throw new Error(
          payload.error?.message ?? 'Unable to adopt study plan.',
        );
      }

      replaceInstanceInState(payload.instance);
      pushToast({
        variant: 'success',
        title: 'Personal copy created',
        description:
          'You now have your own personal schedule instance. Edits never alter the source plan.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to adopt plan.';
      pushToast({
        variant: 'danger',
        title: 'Adoption failed',
        description: message,
      });
    } finally {
      setAdoptingPlanId(null);
    }
  }

  async function handleResolvePendingUpdate(
    instanceId: string,
    decision: 'accept_merge' | 'reject',
  ) {
    if (resolvingUpdateId) return;
    setResolvingUpdateId(instanceId);
    try {
      const response = await fetch('/api/workspace/planner/instances', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId,
          decision,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        instance?: SchedulePlanInstanceView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.instance) {
        throw new Error(
          payload.error?.message ?? 'Unable to resolve source plan update.',
        );
      }

      replaceInstanceInState(payload.instance);
      pushToast({
        variant: 'success',
        title:
          decision === 'accept_merge'
            ? 'Source updates merged safely'
            : 'Personal schedule preserved',
        description:
          decision === 'accept_merge'
            ? 'New source items added without overwriting your completed or edited sessions.'
            : 'Pending source update dismissed while keeping your schedule unchanged.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to resolve source update.';
      pushToast({
        variant: 'danger',
        title: 'Update review failed',
        description: message,
      });
    } finally {
      setResolvingUpdateId(null);
    }
  }

  async function handleAddScheduleItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstance || isAddingItem) return;

    setAddItemError(null);
    const trimmedTitle = itemTitle.trim();
    if (!trimmedTitle) {
      setAddItemError('Activity title is required.');
      return;
    }

    const duration = Number(itemDuration);
    if (!Number.isFinite(duration) || duration < 1 || duration > 1440) {
      setAddItemError('Duration must be between 1 and 1440 minutes.');
      return;
    }

    setIsAddingItem(true);
    try {
      const generatedItemId = `personal-${Date.now().toString(36)}`;
      const response = await fetch('/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_item',
          instanceId: selectedInstance.id,
          itemId: generatedItemId,
          title: trimmedTitle,
          scheduledDate: itemDate,
          durationMinutes: Math.round(duration),
          recurrence: itemRecurrence,
          ...(itemTopicRef.trim() ? { topicId: itemTopicRef.trim() } : {}),
          ...(itemNotes.trim() ? { notes: itemNotes.trim() } : {}),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        instance?: SchedulePlanInstanceView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.instance) {
        throw new Error(
          payload.error?.message ?? 'Unable to save scheduled activity.',
        );
      }

      replaceInstanceInState(payload.instance);
      setItemTitle('');
      setItemTopicRef('');
      setItemNotes('');
      setIsAddTaskDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Activity scheduled',
        description: `"${trimmedTitle}" added to ${itemDate}.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to save scheduled activity.';
      setAddItemError(message);
      pushToast({
        variant: 'danger',
        title: 'Schedule update failed',
        description: message,
      });
    } finally {
      setIsAddingItem(false);
    }
  }

  function openProgressEditor(item: ScheduleActivityItemView) {
    setEditingItemId(item.itemId);
    setProgressStatus(item.status);
    setProgressCompletion(String(item.completionPercent));
    setProgressActualMinutes(String(item.actualMinutesSpent));
    setProgressConfidence(
      item.confidenceScore !== null ? String(item.confidenceScore) : '',
    );
    setProgressMastery(
      selectedInstance ? String(selectedInstance.masteryPercent) : '',
    );
    setProgressNotes(item.notes ?? '');
  }

  async function handleSaveProgress(
    instanceId: string,
    itemId: string,
    overridePayload?: {
      readonly status: ScheduleItemStatusView;
      readonly completionPercent?: number;
      readonly actualMinutesSpent?: number;
      readonly confidenceScore?: number | null;
      readonly notes?: string;
      readonly masteryPercent?: number;
    },
  ) {
    if (savingItemId) return;
    setSavingItemId(itemId);

    try {
      const bodyPayload = overridePayload ?? {
        status: progressStatus,
        completionPercent:
          progressCompletion.trim() !== ''
            ? Number(progressCompletion)
            : undefined,
        actualMinutesSpent:
          progressActualMinutes.trim() !== ''
            ? Number(progressActualMinutes)
            : undefined,
        confidenceScore:
          progressConfidence.trim() === ''
            ? null
            : Number(progressConfidence),
        notes: progressNotes.trim(),
        ...(progressMastery.trim() !== ''
          ? { masteryPercent: Number(progressMastery) }
          : {}),
      };

      const response = await fetch('/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'record_progress',
          instanceId,
          itemId,
          ...bodyPayload,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        instance?: SchedulePlanInstanceView;
        coveragePercent?: number;
      } & ApiErrorPayload;

      if (!response.ok || !payload.instance) {
        throw new Error(
          payload.error?.message ?? 'Unable to record schedule progress.',
        );
      }

      replaceInstanceInState(payload.instance);
      setEditingItemId(null);
      pushToast({
        variant: 'success',
        title: 'Schedule progress saved',
        description: `Schedule coverage is now ${payload.coveragePercent ?? computeClientCoveragePercent(payload.instance.items)}%.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to record schedule progress.';
      pushToast({
        variant: 'danger',
        title: 'Progress update failed',
        description: message,
      });
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleSyncActivePlanToCalendar() {
    if (!selectedInstance || isSyncingCalendar) return;

    setCalendarSyncError(null);
    setCalendarSyncSummary(null);
    setIsSyncingCalendar(true);

    try {
      const response = await fetch('/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: selectedInstance.id,
          calendarId: calendarIdInput.trim() || 'primary',
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        results?: {
          syncedCount: number;
          createdCount: number;
          skippedCount: number;
          duplicateDetectedCount: number;
          mismatchCount: number;
          externalDeletedCount: number;
        };
        bindings?: SyncedCalendarBindingView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.bindings || !payload.results) {
        if (response.status === 503) {
          setIsCalendarAdapterConfigured(false);
        }
        throw new Error(
          payload.error?.message ?? 'Unable to sync schedule to external calendar.',
        );
      }

      setCalendarBindings(payload.bindings);
      setIsCalendarAdapterConfigured(true);
      const summary = `Synced ${payload.results.syncedCount} sessions (${payload.results.createdCount} created, ${payload.results.duplicateDetectedCount} duplicate-linked, ${payload.results.mismatchCount} mismatches, ${payload.results.externalDeletedCount} external deletions).`;
      setCalendarSyncSummary(summary);
      pushToast({
        variant: 'success',
        title: 'Calendar sync completed',
        description: summary,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to sync schedule to external calendar.';
      setCalendarSyncError(message);
      pushToast({
        variant: 'danger',
        title: 'Calendar sync blocked',
        description: message,
      });
    } finally {
      setIsSyncingCalendar(false);
    }
  }

  async function handleCreateErrorEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingErrorEntry) return;

    setErrorNotebookError(null);
    const topicTag = errorTopicTag.trim();
    const promptSummary = errorPromptSummary.trim();
    const takeaway = errorTakeaway.trim();
    if (!topicTag || !promptSummary || !takeaway) {
      setErrorNotebookError(
        'Topic, mistake summary, and takeaway are required.',
      );
      return;
    }

    setIsSavingErrorEntry(true);
    try {
      const response = await fetch('/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create',
          topicTag,
          category: errorCategory,
          promptSummary,
          takeaway,
          nextReviewDate: errorReviewDate,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        entry?: ErrorNotebookEntryView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.entry) {
        throw new Error(
          payload.error?.message ?? 'Unable to record Error Notebook entry.',
        );
      }

      setErrorEntries((prev) => [payload.entry!, ...prev]);
      setErrorTopicTag('');
      setErrorPromptSummary('');
      setErrorTakeaway('');
      setIsLogErrorDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Error Notebook updated',
        description: `Logged "${payload.entry.topicTag}" for follow-up review.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to record Error Notebook entry.';
      setErrorNotebookError(message);
      pushToast({
        variant: 'danger',
        title: 'Error Notebook save failed',
        description: message,
      });
    } finally {
      setIsSavingErrorEntry(false);
    }
  }

  async function handleToggleErrorResolved(entry: ErrorNotebookEntryView) {
    if (togglingEntryId) return;
    setErrorNotebookError(null);
    setTogglingEntryId(entry.id);
    try {
      const response = await fetch('/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'toggle_resolved',
          entryId: entry.id,
          resolved: !entry.resolved,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        entry?: ErrorNotebookEntryView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.entry) {
        throw new Error(
          payload.error?.message ?? 'Unable to update Error Notebook entry.',
        );
      }

      setErrorEntries((prev) =>
        prev.map((item) =>
          item.id === payload.entry!.id ? payload.entry! : item,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to update Error Notebook entry.';
      setErrorNotebookError(message);
      pushToast({
        variant: 'danger',
        title: 'Status update failed',
        description: message,
      });
    } finally {
      setTogglingEntryId(null);
    }
  }

  async function handleGenerateRevisionProposal(entryId: string) {
    if (!selectedInstance || proposingEntryId) return;
    setProposalActionError(null);
    setProposingEntryId(entryId);
    try {
      const response = await fetch('/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'propose_revision',
          entryId,
          instanceId: selectedInstance.id,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        proposal?: AdaptivePlanningProposalView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.proposal) {
        throw new Error(
          payload.error?.message ?? 'Unable to generate revision proposal.',
        );
      }

      setProposals((prev) => [payload.proposal!, ...prev]);
      pushToast({
        variant: 'success',
        title: 'Revision proposal queued',
        description:
          'Review and accept the proposal below before your schedule changes.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to generate revision proposal.';
      setProposalActionError(message);
      pushToast({
        variant: 'danger',
        title: 'Proposal generation failed',
        description: message,
      });
    } finally {
      setProposingEntryId(null);
    }
  }

  async function handleReviewProposal(
    proposalId: string,
    decision: 'accept' | 'reject',
  ) {
    if (reviewingProposalId) return;
    setProposalActionError(null);
    setReviewingProposalId(proposalId);
    try {
      const response = await fetch('/api/workspace/planner/proposals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'review',
          proposalId,
          decision,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        proposal?: AdaptivePlanningProposalView;
        instance?: SchedulePlanInstanceView | null;
      } & ApiErrorPayload;

      if (!response.ok || !payload.proposal) {
        throw new Error(
          payload.error?.message ?? 'Unable to review adaptive proposal.',
        );
      }

      setProposals((prev) =>
        prev.map((item) =>
          item.id === payload.proposal!.id ? payload.proposal! : item,
        ),
      );
      if (decision === 'accept' && payload.instance) {
        replaceInstanceInState(payload.instance);
      }

      pushToast({
        variant: 'success',
        title:
          decision === 'accept'
            ? 'Proposal accepted & scheduled'
            : 'Proposal rejected',
        description:
          decision === 'accept'
            ? `"${payload.proposal.suggestedItem.title}" added to your schedule.`
            : 'Your personal schedule remains unchanged.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to review adaptive proposal.';
      setProposalActionError(message);
      pushToast({
        variant: 'danger',
        title: 'Proposal review failed',
        description: message,
      });
    } finally {
      setReviewingProposalId(null);
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          title="Learning planner persistence is not configured"
          description="Set Firebase Admin credentials on the server to enable personal study plans and scheduling."
          actionLabel="Retry check"
          onAction={handleRefreshPlanner}
        />
      </div>
    );
  }

  if (loadError && (!instances || instances.length === 0)) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          title="Unable to load Learning Planner"
          description={loadError}
          actionLabel="Retry loading"
          onAction={handleRefreshPlanner}
        />
      </div>
    );
  }

  if (instances === null || plans === null) {
    return (
      <div
        className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6"
        aria-label="Loading Study Planner"
      >
        <SkeletonCard />
        <SkeletonList rows={4} />
      </div>
    );
  }

  const totalPendingReminders =
    reminders.overdue.length + reminders.dueToday.length;

  const scheduleTabContent = (
    <div className="space-y-6">
      {/* Plan Selector Pill Bar */}
      <section
        aria-labelledby="personal-instances-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="personal-instances-heading"
            className="text-sm font-semibold text-[var(--color-text)]"
          >
            My Personal Schedules ({instances.length})
          </h2>
          <span className="text-xs text-[var(--color-text-muted)]">
            Derived personal copies — source plans are never mutated
          </span>
        </div>

        {instances.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              variant="empty"
              title="No personal schedules yet"
              description="Create a new study plan or adopt a source plan below to build your personal schedule."
              actionLabel="Create Study Plan"
              onAction={() => setIsCreatePlanDrawerOpen(true)}
            />
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {instances.map((inst) => {
              const instCoverage = computeClientCoveragePercent(inst.items);
              const isSelected = selectedInstance?.id === inst.id;
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => setSelectedInstanceId(inst.id)}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] border px-3.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    isSelected
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface)]',
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text)]">
                        {inst.title}
                      </span>
                      {inst.pendingSourceUpdate ? (
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-warning-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-warning-ink)]">
                          <GitMerge className="h-3 w-3" aria-hidden="true" />v
                          {inst.pendingSourceUpdate.newVersionNumber}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
                      {inst.items.length} tasks · {instCoverage}% coverage ·{' '}
                      {inst.masteryPercent}% mastery
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {plans.length > 0 ? (
          <div className="mt-4 border-t border-[var(--color-divider)] pt-3">
            <Collapsible
              title={`Adopt from Source Plans (${plans.length})`}
              description="Create an isolated personal copy from an available curriculum or study template."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-text)]">
                          {plan.title}
                        </span>
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                          v{plan.versionNumber}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {plan.objective}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
                      <span className="tabular-nums">{plan.dailyTargetMinutes} min/day</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={adoptingPlanId === plan.id}
                        onClick={() => handleAdoptSourcePlan(plan.id)}
                      >
                        {adoptingPlanId === plan.id
                          ? 'Adopting...'
                          : 'Adopt to My Schedule'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Collapsible>
          </div>
        ) : null}
      </section>

      {/* Internal Reminders & Due Today Surface */}
      <section
        aria-labelledby="planner-reminders-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing
              className="h-4 w-4 text-[var(--color-brand-accent-ink)]"
              aria-hidden="true"
            />
            <h2
              id="planner-reminders-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Internal Reminders &amp; Due Today ({effectiveToday})
            </h2>
          </div>
          <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
            {totalPendingReminders} due or overdue · {reminders.upcoming.length}{' '}
            upcoming
          </span>
        </div>

        {reminders.overdue.length === 0 &&
        reminders.dueToday.length === 0 &&
        reminders.upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--color-text-muted)]">
            No pending reminders right now. Create or adopt a study plan to start
            scheduling sessions.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {/* Overdue */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-danger-ink)]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Overdue ({reminders.overdue.length})</span>
              </div>
              {reminders.overdue.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  Nothing overdue.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {reminders.overdue.slice(0, 4).map((entry) => (
                    <li
                      key={`${entry.instanceId}-${entry.item.id}`}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                    >
                      <div className="font-semibold text-[var(--color-text)]">
                        {entry.item.title}
                      </div>
                      <div className="mt-0.5 tabular-nums text-[var(--color-text-muted)]">
                        {entry.instanceTitle} · {entry.item.scheduledDate} ·{' '}
                        {formatRecurrenceLabel(entry.item.recurrence)}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Quick status for ${entry.item.title}`}
                          value={entry.item.status}
                          disabled={savingItemId === entry.item.itemId}
                          onChange={(e) => {
                            const nextStatus = e.target
                              .value as ScheduleItemStatusView;
                            void handleSaveProgress(
                              entry.instanceId,
                              entry.item.itemId,
                              {
                                status: nextStatus,
                                ...(nextStatus === 'completed'
                                  ? {
                                      completionPercent: 100,
                                      actualMinutesSpent:
                                        entry.item.actualMinutesSpent > 0
                                          ? entry.item.actualMinutesSpent
                                          : entry.item.durationMinutes,
                                    }
                                  : {}),
                              },
                            );
                          }}
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 text-xs text-[var(--color-text)]"
                        >
                          {SCHEDULE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={savingItemId === entry.item.itemId}
                          onClick={() =>
                            handleSaveProgress(entry.instanceId, entry.item.itemId, {
                              status: 'completed',
                              completionPercent: 100,
                              actualMinutesSpent:
                                entry.item.actualMinutesSpent > 0
                                  ? entry.item.actualMinutesSpent
                                  : entry.item.durationMinutes,
                            })
                          }
                        >
                          Mark Complete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Due Today */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Due Today ({reminders.dueToday.length})</span>
              </div>
              {reminders.dueToday.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  No uncompleted items due today.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {reminders.dueToday.slice(0, 4).map((entry) => (
                    <li
                      key={`${entry.instanceId}-${entry.item.id}`}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                    >
                      <div className="font-semibold text-[var(--color-text)]">
                        {entry.item.title}
                      </div>
                      <div className="mt-0.5 tabular-nums text-[var(--color-text-muted)]">
                        {entry.instanceTitle} · {entry.item.durationMinutes} min ·{' '}
                        {formatRecurrenceLabel(entry.item.recurrence)}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Quick status for ${entry.item.title}`}
                          value={entry.item.status}
                          disabled={savingItemId === entry.item.itemId}
                          onChange={(e) => {
                            const nextStatus = e.target
                              .value as ScheduleItemStatusView;
                            void handleSaveProgress(
                              entry.instanceId,
                              entry.item.itemId,
                              {
                                status: nextStatus,
                                ...(nextStatus === 'completed'
                                  ? {
                                      completionPercent: 100,
                                      actualMinutesSpent:
                                        entry.item.durationMinutes,
                                    }
                                  : {}),
                              },
                            );
                          }}
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 text-xs text-[var(--color-text)]"
                        >
                          {SCHEDULE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={savingItemId === entry.item.itemId}
                          onClick={() =>
                            handleSaveProgress(entry.instanceId, entry.item.itemId, {
                              status: 'completed',
                              completionPercent: 100,
                              actualMinutesSpent: entry.item.durationMinutes,
                            })
                          }
                        >
                          Complete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Upcoming */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upcoming ({reminders.upcoming.length})</span>
              </div>
              {reminders.upcoming.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  No upcoming items queued yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {reminders.upcoming.slice(0, 4).map((entry) => (
                    <li
                      key={`${entry.instanceId}-${entry.item.id}`}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                    >
                      <div className="font-semibold text-[var(--color-text)]">
                        {entry.item.title}
                      </div>
                      <div className="mt-0.5 tabular-nums text-[var(--color-text-muted)]">
                        {entry.item.scheduledDate} · {entry.item.durationMinutes}{' '}
                        min · {formatRecurrenceLabel(entry.item.recurrence)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Active Plan Grouped Agenda */}
      {!selectedInstance ? (
        <StateSurface
          variant="empty"
          title="Select or create a study plan"
          description="Choose one of your personal schedules above or build a fresh personal study plan."
          actionLabel="New Study Plan"
          onAction={() => setIsCreatePlanDrawerOpen(true)}
        />
      ) : (
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex flex-col gap-3 border-b border-[var(--color-divider)] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[var(--color-text)]">
                {selectedInstance.title}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {selectedInstance.objective} · {totalActualMinutes} min logged ·{' '}
                {averageConfidence !== null
                  ? `Avg confidence ${averageConfidence}%`
                  : 'Confidence not scored yet'}
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Schedule item filters"
              className="flex flex-wrap gap-1.5"
            >
              {(
                [
                  ['all', 'All'],
                  ['due_today', 'Due Today'],
                  ['remaining', 'Remaining'],
                  ['completed', 'Completed'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={filterTab === tabKey}
                  onClick={() => setFilterTab(tabKey)}
                  className={cn(
                    'rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    filterTab === tabKey
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {groupedAgenda.length === 0 ? (
            <div className="mt-4">
              <StateSurface
                variant="empty"
                title="No schedule items in this view"
                description="Use + Add Task to schedule a study session or reset filters to inspect all activities."
                actionLabel={filterTab !== 'all' ? 'Reset filters' : '+ Add Task'}
                onAction={
                  filterTab !== 'all'
                    ? () => setFilterTab('all')
                    : () => setIsAddTaskDrawerOpen(true)
                }
              />
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {groupedAgenda.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-text-muted)]">
                    <span>{group.label}</span>
                    <span className="tabular-nums">{group.items.length}</span>
                  </div>
                  <ul className="divide-y divide-[var(--color-divider)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                    {group.items.map((item) => {
                      const statusMeta = getStatusBadgeClasses(item.status);
                      const isEditing = editingItemId === item.itemId;
                      return (
                        <li key={item.id} className="p-4">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--color-text)]">
                                  {item.title}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                                >
                                  <CheckCircle2
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  {statusMeta.label}
                                </span>
                                {item.customizedByLearner ? (
                                  <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                                    Customized
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-[var(--color-text-muted)]">
                                <span>{item.scheduledDate}</span>
                                <span>Planned {item.durationMinutes} min</span>
                                <span>Actual {item.actualMinutesSpent} min</span>
                                <span>{formatRecurrenceLabel(item.recurrence)}</span>
                                <span>{item.completionPercent}% done</span>
                                {item.confidenceScore !== null ? (
                                  <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-1.5 py-0.5 font-medium text-[var(--color-text)]">
                                    Confidence {item.confidenceScore}%
                                  </span>
                                ) : null}
                                {item.topicId ? (
                                  <span className="font-mono">{item.topicId}</span>
                                ) : null}
                              </div>
                              {item.notes ? (
                                <p className="text-xs text-[var(--color-text-muted)]">
                                  Notes: {item.notes}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                              {item.status !== 'completed' ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  disabled={savingItemId === item.itemId}
                                  onClick={() =>
                                    handleSaveProgress(
                                      selectedInstance.id,
                                      item.itemId,
                                      {
                                        status: 'completed',
                                        completionPercent: 100,
                                        actualMinutesSpent:
                                          item.actualMinutesSpent > 0
                                            ? item.actualMinutesSpent
                                            : item.durationMinutes,
                                      },
                                    )
                                  }
                                >
                                  Mark Done
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  isEditing
                                    ? setEditingItemId(null)
                                    : openProgressEditor(item)
                                }
                              >
                                {isEditing ? 'Close' : 'Log Progress'}
                              </Button>
                              <CardActionMenu
                                ariaLabel={`Actions for ${item.title}`}
                                items={[
                                  {
                                    id: `edit-${item.itemId}`,
                                    label: isEditing ? 'Close Editor' : 'Edit & Reschedule',
                                    onSelect: () =>
                                      isEditing
                                        ? setEditingItemId(null)
                                        : openProgressEditor(item),
                                  },
                                  {
                                    id: `complete-${item.itemId}`,
                                    label: 'Mark Complete',
                                    disabled: item.status === 'completed',
                                    onSelect: () =>
                                      void handleSaveProgress(
                                        selectedInstance.id,
                                        item.itemId,
                                        {
                                          status: 'completed',
                                          completionPercent: 100,
                                          actualMinutesSpent:
                                            item.actualMinutesSpent > 0
                                              ? item.actualMinutesSpent
                                              : item.durationMinutes,
                                        },
                                      ),
                                  },
                                ]}
                              />
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="mt-4 grid gap-3 border-t border-[var(--color-divider)] pt-3 sm:grid-cols-2">
                              <Select
                                label="Activity Status"
                                value={progressStatus}
                                onChange={(e) =>
                                  setProgressStatus(
                                    e.target.value as ScheduleItemStatusView,
                                  )
                                }
                                options={[...SCHEDULE_STATUS_OPTIONS]}
                              />
                              <Input
                                label="Completion (%)"
                                type="number"
                                min={0}
                                max={100}
                                value={progressCompletion}
                                onChange={(e) =>
                                  setProgressCompletion(e.target.value)
                                }
                              />
                              <Input
                                label="Actual Minutes Spent"
                                type="number"
                                min={0}
                                value={progressActualMinutes}
                                onChange={(e) =>
                                  setProgressActualMinutes(e.target.value)
                                }
                              />
                              <Input
                                label="Confidence Score (0-100)"
                                type="number"
                                min={0}
                                max={100}
                                value={progressConfidence}
                                onChange={(e) =>
                                  setProgressConfidence(e.target.value)
                                }
                                placeholder="Optional"
                              />
                              <Input
                                label="Measured Mastery Override (0-100, Separate)"
                                type="number"
                                min={0}
                                max={100}
                                value={progressMastery}
                                onChange={(e) =>
                                  setProgressMastery(e.target.value)
                                }
                              />
                              <Input
                                label="Session Notes"
                                value={progressNotes}
                                onChange={(e) => setProgressNotes(e.target.value)}
                                placeholder="Reflection or follow-up"
                              />
                              <div className="flex justify-end gap-2 sm:col-span-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingItemId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  disabled={savingItemId === item.itemId}
                                  onClick={() =>
                                    handleSaveProgress(
                                      selectedInstance.id,
                                      item.itemId,
                                    )
                                  }
                                >
                                  {savingItemId === item.itemId
                                    ? 'Saving...'
                                    : 'Save Progress'}
                                </Button>
                              </div>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );

  const errorNotebookTabContent = (
    <section
      aria-labelledby="error-notebook-adaptive-heading"
      className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-divider)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen
              className="h-5 w-5 text-[var(--color-brand-secondary-ink)]"
              aria-hidden="true"
            />
            <h2
              id="error-notebook-adaptive-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Error Notebook &amp; Adaptive Planning Proposals
            </h2>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Capture recurring mistakes across all 7 categories and review
            approval-gated revision proposals before they touch your schedule.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => {
            setErrorNotebookError(null);
            setIsLogErrorDrawerOpen(true);
          }}
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Log Mistake</span>
        </Button>
      </div>

      {/* Approval-Gated Adaptive Planning Proposals */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            Adaptive Schedule Proposals ({selectedInstanceProposals.length})
          </h3>
          <span className="text-xs text-[var(--color-text-muted)]">
            Approval-gated · Never edits schedule silently
          </span>
        </div>

        {proposalActionError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-3 py-2 text-xs text-[var(--color-danger-ink)]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{proposalActionError}</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setProposalActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        ) : null}

        {selectedInstanceProposals.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-4 text-xs text-[var(--color-text-muted)]">
            No adaptive proposals yet. Generate a revision proposal from any
            Error Notebook item below to review it before modifying your schedule.
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {selectedInstanceProposals.map((proposal) => (
              <li
                key={proposal.id}
                className={cn(
                  'rounded-[var(--radius-md)] border p-4 text-xs',
                  proposal.status === 'pending'
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-[var(--color-text)]">
                      {proposal.suggestedItem.title}
                    </div>
                    <div className="tabular-nums text-[var(--color-text-muted)]">
                      {formatProposalKindLabel(proposal.kind)} ·{' '}
                      {proposal.suggestedItem.scheduledDate} ·{' '}
                      {proposal.suggestedItem.durationMinutes} min
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 font-semibold ${
                      proposal.status === 'accepted'
                        ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                        : proposal.status === 'rejected'
                          ? 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                          : 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
                    }`}
                  >
                    {proposal.status === 'accepted' ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : proposal.status === 'rejected' ? (
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" aria-hidden="true" />
                    )}
                    {proposal.status === 'accepted'
                      ? 'Accepted'
                      : proposal.status === 'rejected'
                        ? 'Rejected'
                        : 'Pending approval'}
                  </span>
                </div>

                <p className="mt-2 text-[var(--color-text)]">
                  {proposal.rationale}
                </p>

                {proposal.status === 'pending' ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={reviewingProposalId === proposal.id}
                      onClick={() => handleReviewProposal(proposal.id, 'accept')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Accept &amp; apply</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={reviewingProposalId === proposal.id}
                      onClick={() => handleReviewProposal(proposal.id, 'reject')}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Filterable Error Notebook Entries */}
      <div className="space-y-4 border-t border-[var(--color-divider)] pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            Recorded Mistakes ({filteredErrorEntries.length})
          </h3>
          <div className="min-w-[200px]">
            <Select
              label="Filter Category"
              value={errorFilterCategory}
              onChange={(e) => setErrorFilterCategory(e.target.value)}
              options={[
                { value: 'all', label: 'All 7 categories' },
                ...ERROR_CATEGORY_OPTIONS,
              ]}
            />
          </div>
        </div>

        {filteredErrorEntries.length === 0 ? (
          errorFilterCategory !== 'all' ? (
            <StateSurface
              variant="empty"
              compact
              badgeLabel="Filter empty"
              title="No mistakes in this category"
              description="Reset the category filter to view all Error Notebook entries."
              actionLabel="Reset filters"
              onAction={() => setErrorFilterCategory('all')}
            />
          ) : (
            <StateSurface
              variant="empty"
              compact
              badgeLabel="Clean notebook"
              title="No Error Notebook entries logged yet"
              description="Log a mistake or synchronize a released evaluation from Progress & Mastery."
              actionLabel="+ Log Mistake"
              onAction={() => setIsLogErrorDrawerOpen(true)}
            />
          )
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {filteredErrorEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[var(--color-text)]">
                        {entry.topicTag}
                      </div>
                      <div className="mt-0.5 tabular-nums text-[var(--color-text-muted)]">
                        {formatErrorCategoryLabel(entry.category)} · Review by{' '}
                        {entry.nextReviewDate}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 font-semibold ${
                        entry.resolved
                          ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                          : 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
                      }`}
                    >
                      {entry.resolved ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      )}
                      {entry.resolved ? 'Resolved' : 'Needs review'}
                    </span>
                  </div>
                  <p className="mt-2 text-[var(--color-text)]">
                    {entry.promptSummary}
                  </p>
                  <p className="mt-1 text-[var(--color-text-muted)]">
                    Takeaway: {entry.takeaway}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={togglingEntryId === entry.id}
                    onClick={() => handleToggleErrorResolved(entry)}
                  >
                    {entry.resolved ? 'Reopen' : 'Mark resolved'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={
                      !selectedInstance || proposingEntryId === entry.id
                    }
                    onClick={() => handleGenerateRevisionProposal(entry.id)}
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {proposingEntryId === entry.id
                        ? 'Proposing...'
                        : 'Generate revision proposal'}
                    </span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );

  const calendarSyncTabContent = (
    <section
      aria-labelledby="external-calendar-sync-heading"
      className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar
              className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <h2
              id="external-calendar-sync-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              External Calendar Sync (Adapter)
            </h2>
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[var(--color-text-muted)]">
            Study Buddy internal calendar remains your source of truth. External
            edits or deletions in Google Calendar are surfaced as conflict flags
            without deleting your personal plan items.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-semibold ${
            isCalendarAdapterConfigured
              ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
              : 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
          }`}
        >
          {isCalendarAdapterConfigured ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {isCalendarAdapterConfigured
              ? 'Google Calendar Adapter Configured'
              : 'Not connected — calendar sync paused'}
          </span>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1 sm:max-w-xs">
          <Input
            label="Target Calendar ID"
            value={calendarIdInput}
            onChange={(e) => setCalendarIdInput(e.target.value)}
            placeholder="primary"
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant="primary"
          disabled={!selectedInstance || isSyncingCalendar}
          onClick={handleSyncActivePlanToCalendar}
        >
          <RefreshCw
            className={`h-4 w-4 ${isSyncingCalendar ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isSyncingCalendar
              ? 'Syncing calendar...'
              : 'Sync active plan to calendar'}
          </span>
        </Button>
      </div>

      {calendarSyncError ? (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-3 py-2 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{calendarSyncError}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!selectedInstance || isSyncingCalendar}
            onClick={handleSyncActivePlanToCalendar}
          >
            Retry sync
          </Button>
        </div>
      ) : null}

      {calendarSyncSummary ? (
        <p
          role="status"
          className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-3 py-2 text-sm text-[var(--color-success-ink)]"
        >
          {calendarSyncSummary}
        </p>
      ) : null}

      <div className="mt-5 border-t border-[var(--color-divider)] pt-4">
        <h3 className="text-xs font-semibold text-[var(--color-text-muted)]">
          Synced Calendar Bindings ({calendarBindings.length})
        </h3>
        {calendarBindings.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            No external calendar events bound yet. Configure Google Calendar
            credentials and run a sync when ready.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--color-divider)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
            {calendarBindings.map((binding) => (
              <li
                key={binding.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[var(--color-text)]">
                    Item {binding.internalItemId} → Event {binding.externalEventId}
                  </div>
                  <div className="tabular-nums text-[var(--color-text-muted)]">
                    Calendar: {binding.externalCalendarId} · Last synced:{' '}
                    {binding.lastSyncedAt}
                  </div>
                  {binding.lastError ? (
                    <div className="text-[var(--color-warning-ink)]">
                      {binding.lastError}
                    </div>
                  ) : null}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 font-semibold ${getCalendarSyncStatusBadgeClasses(
                    binding.syncStatus,
                  )}`}
                >
                  {binding.syncStatus === 'none' ? (
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  )}
                  {formatCalendarSyncStatusLabel(binding.syncStatus)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );

  const workspaceTabs: readonly TabItem[] = [
    {
      id: 'schedule',
      label: `Schedule & Agenda (${selectedInstance?.items.length ?? 0})`,
      content: scheduleTabContent,
    },
    {
      id: 'error_notebook',
      label: `Error Notebook & Proposals (${pendingProposalsCount} pending)`,
      content: errorNotebookTabContent,
    },
    {
      id: 'calendar_sync',
      label: `External Calendar Sync (${calendarBindings.length})`,
      content: calendarSyncTabContent,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="My Learning"
        title="Study Planner & Schedule"
        subtitle="Manage your personal study schedules, review course plan updates safely, and approve revision suggestions."
        infoPopover={{
          label: 'Your schedule stays yours — updates ask before changing anything',
          title: 'Personal schedule protection',
          body: 'Your schedule is a personal copy. Course or source plan updates appear as optional suggestions and never silently overwrite your sessions.',
        }}
        badges={
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PERSONAL WORKSPACE ONLY</span>
          </span>
        }
        actions={
          <div data-tour="planner-actions" className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setCreatePlanError(null);
                setIsCreatePlanDrawerOpen(true);
              }}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>New Study Plan</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!selectedInstance}
              onClick={() => {
                setAddItemError(null);
                setIsAddTaskDrawerOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Task</span>
            </Button>
          </div>
        }
        secondaryActions={[
          {
            id: 'new-study-plan',
            label: 'New Study Plan',
            onSelect: () => {
              setCreatePlanError(null);
              setIsCreatePlanDrawerOpen(true);
            },
          },
          {
            id: 'check-plan-updates',
            label: isRefreshing ? 'Checking...' : 'Check Plan Updates',
            onSelect: () => void handleRefreshPlanner(),
          },
        ]}
      />

      {isOffline ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-4 py-3 text-sm text-[var(--color-warning-ink)]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            You appear offline. Schedule changes require an active connection.
          </span>
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-4 py-3 text-sm text-[var(--color-danger-ink)]"
        >
          <span>{loadError}</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleRefreshPlanner}
            disabled={isRefreshing}
          >
            Retry refresh
          </Button>
        </div>
      ) : null}

      {/* Coverage vs. Mastery & Reminders Strip */}
      <section
        aria-label="Schedule coverage and mastery metrics"
        data-tour="planner-coverage-strip"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:col-span-2 lg:col-span-6 lg:p-5">
          <ProgressRing
            value={coveragePercent}
            size={68}
            strokeWidth={6}
            label="Schedule Coverage"
            sublabel="Self-reported completion"
            tone="primary"
          />

          <div className="min-w-[180px] flex-1 space-y-2 border-t border-[var(--color-divider)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Subject Mastery</span>
              </span>
              <span className="font-mono text-sm tabular-nums text-[var(--color-text)]">
                {selectedInstance?.masteryPercent ?? 0}%
              </span>
            </div>
            <MasteryBar
              label="Measured separately from coverage"
              value={selectedInstance?.masteryPercent ?? 0}
              tone="secondary"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <MetricStatTile
            label="Due Today"
            value={reminders.dueToday.length}
            caption={
              reminders.overdue.length > 0
                ? `${reminders.overdue.length} overdue`
                : 'On schedule'
            }
            tone={reminders.overdue.length > 0 ? 'warning' : 'primary'}
          />
        </div>

        <div className="lg:col-span-2">
          <MetricStatTile
            label="Pending Proposals"
            value={pendingProposalsCount}
            caption="Approval-gated"
            tone="secondary"
          />
        </div>

        <div className="lg:col-span-2">
          <MetricStatTile
            label="Unresolved Errors"
            value={unresolvedErrorsCount}
            caption={`${errorEntries.length} total logged`}
            tone="accent"
          />
        </div>
      </section>

      {/* Source Plan Update Callout (shown ONLY when pendingSourceUpdate exists) */}
      {selectedInstance?.pendingSourceUpdate ? (
        <div
          role="region"
          aria-label="Pending source plan update"
          className="rounded-[var(--radius-lg)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] p-4 text-[var(--color-warning-ink)]"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold">
                <GitMerge className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Source Plan Update Available (v
                  {selectedInstance.sourceVersionNumber ?? 1} &rarr; v
                  {selectedInstance.pendingSourceUpdate.newVersionNumber})
                </span>
              </div>
              <p className="text-sm">
                {selectedInstance.pendingSourceUpdate.changeSummary}
              </p>
              <p className="text-xs">
                Accepting safely merges unstarted updates and new items while
                strictly preserving your customized, in-progress, or completed
                sessions.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={resolvingUpdateId === selectedInstance.id}
                onClick={() =>
                  handleResolvePendingUpdate(selectedInstance.id, 'accept_merge')
                }
              >
                Accept &amp; merge
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={resolvingUpdateId === selectedInstance.id}
                onClick={() =>
                  handleResolvePendingUpdate(selectedInstance.id, 'reject')
                }
              >
                Keep my schedule
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Focused Tabbed Workspace */}
      <div data-tour="planner-tabs">
        <Tabs
          ariaLabel="Study planner workspace sections"
          items={workspaceTabs}
          value={activeWorkspaceTab}
          onValueChange={setActiveWorkspaceTab}
        />
      </div>

      {/* Drawer 1: + Add Task */}
      <ActionDrawerForm
        open={isAddTaskDrawerOpen}
        onClose={() => !isAddingItem && setIsAddTaskDrawerOpen(false)}
        title="Add Personal Schedule Activity"
        description={
          selectedInstance
            ? `Adds a session to "${selectedInstance.title}" without altering any source plan.`
            : 'Select a study plan first.'
        }
        submitLabel="Add Activity"
        isSubmitting={isAddingItem}
        submitDisabled={!selectedInstance}
        onSubmit={handleAddScheduleItem}
      >
        <Input
          label="Activity Title"
          value={itemTitle}
          onChange={(e) => setItemTitle(e.target.value)}
          placeholder="e.g., Timed Past Paper Section B"
          required
        />
        <Input
          label="Scheduled Date"
          type="date"
          value={itemDate}
          onChange={(e) => setItemDate(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Duration (Minutes)"
            type="number"
            min={1}
            max={1440}
            value={itemDuration}
            onChange={(e) => setItemDuration(e.target.value)}
            required
          />
          <Select
            label="Recurrence"
            value={itemRecurrence}
            onChange={(e) =>
              setItemRecurrence(e.target.value as RecurrencePatternView)
            }
            options={[...RECURRENCE_OPTIONS]}
          />
        </div>
        <Input
          label="Topic / Syllabus Ref (Optional)"
          value={itemTopicRef}
          onChange={(e) => setItemTopicRef(e.target.value)}
          placeholder="e.g., topic-kinematics"
        />
        <Textarea
          label="Session Notes (Optional)"
          rows={2}
          value={itemNotes}
          onChange={(e) => setItemNotes(e.target.value)}
          placeholder="Focus notes"
        />
        {addItemError ? (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger-ink)]">
            {addItemError}
          </p>
        ) : null}
      </ActionDrawerForm>

      {/* Drawer 2: New Study Plan */}
      <ActionDrawerForm
        open={isCreatePlanDrawerOpen}
        onClose={() => !isCreatingPlan && setIsCreatePlanDrawerOpen(false)}
        title="Create Personal Study Plan"
        description="Creates a clean source study plan and derives an isolated personal schedule instance."
        submitLabel="Create & Adopt Plan"
        isSubmitting={isCreatingPlan}
        onSubmit={handleCreateAndAdoptPlan}
      >
        <Input
          label="Plan Title"
          value={planTitle}
          onChange={(e) => setPlanTitle(e.target.value)}
          placeholder="e.g., Linear Algebra 14-Day Sprint"
          required
        />
        <Select
          label="Visibility"
          value={planVisibility}
          onChange={(e) =>
            setPlanVisibility(e.target.value as PlanVisibilityView)
          }
          options={[...VISIBILITY_OPTIONS]}
        />
        <Textarea
          label="Study Objective"
          value={planObjective}
          onChange={(e) => setPlanObjective(e.target.value)}
          placeholder="What outcome is this study plan targeting?"
          rows={2}
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Start Date"
            type="date"
            value={planStartDate}
            onChange={(e) => setPlanStartDate(e.target.value)}
            required
          />
          <Input
            label="End Date"
            type="date"
            value={planEndDate}
            onChange={(e) => setPlanEndDate(e.target.value)}
            required
          />
        </div>
        <Input
          label="Daily Target Minutes"
          type="number"
          min={1}
          max={1440}
          value={planDailyMinutes}
          onChange={(e) => setPlanDailyMinutes(e.target.value)}
          required
        />
        <Input
          label="Initial Scheduled Activity (Optional)"
          value={firstActivityTitle}
          onChange={(e) => setFirstActivityTitle(e.target.value)}
          placeholder="e.g., Vector Spaces & Basis Review"
        />
        {createPlanError ? (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger-ink)]">
            {createPlanError}
          </p>
        ) : null}
      </ActionDrawerForm>

      {/* Drawer 3: + Log Mistake */}
      <ActionDrawerForm
        open={isLogErrorDrawerOpen}
        onClose={() => !isSavingErrorEntry && setIsLogErrorDrawerOpen(false)}
        title="Log Mistake in Error Notebook"
        description="Classify mistakes across the 7 diagnostic categories so revision proposals target real gaps."
        submitLabel="Log Error Entry"
        isSubmitting={isSavingErrorEntry}
        onSubmit={handleCreateErrorEntry}
      >
        <Input
          label="Topic Tag"
          value={errorTopicTag}
          onChange={(e) => setErrorTopicTag(e.target.value)}
          placeholder="e.g., Gibbs Free Energy"
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Error Category"
            value={errorCategory}
            onChange={(e) =>
              setErrorCategory(e.target.value as ErrorNotebookCategoryView)
            }
            options={[...ERROR_CATEGORY_OPTIONS]}
          />
          <Input
            label="Next Review Date"
            type="date"
            value={errorReviewDate}
            onChange={(e) => setErrorReviewDate(e.target.value)}
            required
          />
        </div>
        <Input
          label="Mistake Summary"
          value={errorPromptSummary}
          onChange={(e) => setErrorPromptSummary(e.target.value)}
          placeholder="What slipped or broke down?"
          required
        />
        <Textarea
          label="Correction Takeaway"
          value={errorTakeaway}
          onChange={(e) => setErrorTakeaway(e.target.value)}
          placeholder="Rule or check to apply next time"
          rows={3}
          required
        />
        {errorNotebookError ? (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger-ink)]">
            {errorNotebookError}
          </p>
        ) : null}
      </ActionDrawerForm>
    </div>
  );
}
