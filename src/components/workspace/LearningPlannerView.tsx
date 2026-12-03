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
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Input,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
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
  type PersonalPlanInstanceView,
  type PlanVisibilityView,
  type RecurrencePatternView,
  type ScheduleActivityItemView,
  type ScheduleItemStatusView,
  type StudyPlanSourceView,
  type SyncedCalendarBindingView,
} from './plannerClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface LearningPlannerViewProps {
  readonly initialPlans: readonly StudyPlanSourceView[] | null;
  readonly initialInstances: readonly PersonalPlanInstanceView[] | null;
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
    readonly PersonalPlanInstanceView[] | null
  >(initialInstances);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    initialInstances && initialInstances.length > 0
      ? (initialInstances[0]?.id ?? null)
      : null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);
  const [filterTab, setFilterTab] = useState<ScheduleFilterTab>('all');

  // Create & adopt personal study plan form state
  const [showCreatePlanForm, setShowCreatePlanForm] = useState(false);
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

  // Phase 7: External calendar sync state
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

  // Phase 7: Error Notebook & adaptive planning proposals state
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

  function replaceInstanceInState(updated: PersonalPlanInstanceView) {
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
        instances?: PersonalPlanInstanceView[];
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

      // Immediately adopt into an isolated personal plan instance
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
        instance?: PersonalPlanInstanceView;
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
      setShowCreatePlanForm(false);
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
        instance?: PersonalPlanInstanceView;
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
        instance?: PersonalPlanInstanceView;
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
        instance?: PersonalPlanInstanceView;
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
        instance?: PersonalPlanInstanceView;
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
        instance?: PersonalPlanInstanceView | null;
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
      <div className="space-y-6">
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
      <div className="space-y-6">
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
      <div className="space-y-6" aria-label="Loading Study Planner">
        <SkeletonCard />
        <SkeletonList rows={4} />
      </div>
    );
  }

  const totalPendingReminders =
    reminders.overdue.length + reminders.dueToday.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-1 text-xs font-semibold tracking-wide text-[var(--color-brand-primary-ink)]">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PERSONAL WORKSPACE ONLY</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            Study Planner &amp; Schedule
          </h1>
          <p className="max-w-2xl text-sm text-[var(--color-text-muted)]">
            Manage derived personal study schedules without altering source plans,
            review source version updates on your terms, and track schedule coverage
            independently from subject mastery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRefreshPlanner}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowCreatePlanForm((prev) => !prev)}
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {showCreatePlanForm ? 'Close Plan Builder' : 'New Study Plan'}
          </Button>
        </div>
      </header>

      {isOffline && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-4 py-3 text-sm text-[var(--color-warning-ink)]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            You appear offline. Schedule changes require an active connection.
          </span>
        </div>
      )}

      {loadError && (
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
      )}

      {/* Internal Reminders & Due Today Surface */}
      <section
        aria-labelledby="planner-reminders-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing
              className="h-5 w-5 text-[var(--color-brand-accent-ink)]"
              aria-hidden="true"
            />
            <h2
              id="planner-reminders-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Internal Reminders &amp; Due Today ({effectiveToday})
            </h2>
          </div>
          <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)]">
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
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {/* Overdue */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-danger-ink)]">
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
                      <div className="mt-0.5 text-[var(--color-text-muted)]">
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
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedInstanceId(entry.instanceId)}
                        >
                          Open
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Due Today */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-primary-ink)]">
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
                      <div className="mt-0.5 text-[var(--color-text-muted)]">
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
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedInstanceId(entry.instanceId)}
                        >
                          Focus
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Upcoming */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-secondary-ink)]">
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
                      <div className="mt-0.5 text-[var(--color-text-muted)]">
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

      {/* Create & Adopt Personal Plan Builder */}
      {showCreatePlanForm && (
        <section
          aria-labelledby="create-plan-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <h2
            id="create-plan-heading"
            className="text-lg font-semibold text-[var(--color-text)]"
          >
            Create Personal Study Plan
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Creates a clean source study plan and immediately derives an isolated
            personal schedule instance for your calendar.
          </p>

          <form
            onSubmit={handleCreateAndAdoptPlan}
            className="mt-4 grid gap-4 sm:grid-cols-2"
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
            <div className="sm:col-span-2">
              <Textarea
                label="Study Objective"
                value={planObjective}
                onChange={(e) => setPlanObjective(e.target.value)}
                placeholder="What outcome is this study plan targeting?"
                rows={2}
                required
              />
            </div>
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
            {createPlanError && (
              <p
                role="alert"
                className="text-sm font-medium text-[var(--color-danger-ink)] sm:col-span-2"
              >
                {createPlanError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowCreatePlanForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isCreatingPlan}>
                {isCreatingPlan ? 'Creating...' : 'Create & Adopt Plan'}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Main Two-Column Planner Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Personal Plan Instances + Source Plans */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Personal Instances */}
          <section
            aria-labelledby="personal-instances-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="personal-instances-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                My Personal Schedules ({instances.length})
              </h2>
            </div>

            {instances.length === 0 ? (
              <div className="mt-3">
                <StateSurface
                  variant="empty"
                  title="No personal schedules yet"
                  description="Create a new study plan or adopt a source plan below to build your personal schedule."
                  actionLabel="Create Study Plan"
                  onAction={() => setShowCreatePlanForm(true)}
                />
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {instances.map((inst) => {
                  const instCoverage = computeClientCoveragePercent(inst.items);
                  const isSelected = selectedInstance?.id === inst.id;
                  return (
                    <li key={inst.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedInstanceId(inst.id)}
                        className={`w-full rounded-[var(--radius-md)] border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] ${
                          isSelected
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--color-text)]">
                            {inst.title}
                          </span>
                          {inst.pendingSourceUpdate && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-warning-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-warning-ink)]">
                              <GitMerge className="h-3 w-3" aria-hidden="true" />
                              v{inst.pendingSourceUpdate.newVersionNumber}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-[var(--color-text-muted)]">
                          {inst.startDate} to {inst.endDate} · {inst.items.length}{' '}
                          activities
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs font-medium">
                          <span className="text-[var(--color-brand-primary-ink)]">
                            Coverage: {instCoverage}%
                          </span>
                          <span className="text-[var(--color-brand-secondary-ink)]">
                            Mastery: {inst.masteryPercent}%
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Source Plans Available to Adopt */}
          <section
            aria-labelledby="source-plans-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
          >
            <div className="flex items-center gap-2">
              <Layers
                className="h-4 w-4 text-[var(--color-brand-secondary-ink)]"
                aria-hidden="true"
              />
              <h2
                id="source-plans-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Source Plans ({plans.length})
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Adopting creates a personal derived copy. Source updates never
              silently overwrite your personal schedule.
            </p>

            {plans.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                No source plans visible yet. Use &ldquo;New Study Plan&rdquo; or
                import a study plan draft from the JSON Import Centre.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {plans.map((plan) => (
                  <li
                    key={plan.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-[var(--color-text)]">
                        {plan.title}
                      </div>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                        v{plan.versionNumber}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {plan.objective}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
                      <span>{plan.dailyTargetMinutes} min/day</span>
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
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        {/* Right Detail Column */}
        <section className="space-y-6 lg:col-span-8">
          {!selectedInstance ? (
            <StateSurface
              variant="empty"
              title="Select or create a study plan"
              description="Choose one of your personal schedules on the left, adopt a source plan, or build a fresh personal study plan."
              actionLabel="New Study Plan"
              onAction={() => setShowCreatePlanForm(true)}
            />
          ) : (
            <>
              {/* Pending Source Update Review Banner */}
              {selectedInstance.pendingSourceUpdate && (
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
                          handleResolvePendingUpdate(
                            selectedInstance.id,
                            'accept_merge',
                          )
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
                          handleResolvePendingUpdate(
                            selectedInstance.id,
                            'reject',
                          )
                        }
                      >
                        Keep my schedule
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Progress Coverage vs Subject Mastery Metrics */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-primary-ink)]">
                    <Target className="h-4 w-4" aria-hidden="true" />
                    <span>Schedule Coverage</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--color-text)]">
                    {coveragePercent}%
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]">
                    <div
                      className="h-full bg-[var(--color-brand-primary)] transition-all"
                      style={{ width: `${coveragePercent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    Weighted by scheduled activity completion only.
                  </p>
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-secondary-ink)]">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                    <span>Subject Mastery</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--color-text)]">
                    {selectedInstance.masteryPercent}%
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]">
                    <div
                      className="h-full bg-[var(--color-brand-secondary)] transition-all"
                      style={{ width: `${selectedInstance.masteryPercent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    Separate from schedule coverage; reflects practice &amp;
                    assessment mastery.
                  </p>
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-accent-ink)]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>Time &amp; Confidence</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--color-text)]">
                    {totalActualMinutes} min
                  </div>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    Avg confidence:{' '}
                    {averageConfidence !== null
                      ? `${averageConfidence}%`
                      : 'Not scored yet'}
                  </p>
                </div>
              </div>

              {/* Active Plan Schedule List */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      {selectedInstance.title}
                    </h2>
                    <p className="text-sm text-[var(--color-text-muted)]">
                      {selectedInstance.objective}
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
                        className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium transition-colors ${
                          filterTab === tabKey
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="mt-4">
                    <StateSurface
                      variant="empty"
                      title="No schedule items in this view"
                      description="Add a study session below or reset filters to view all scheduled activities."
                      {...(filterTab !== 'all'
                        ? {
                            actionLabel: 'Reset filters',
                            onAction: () => setFilterTab('all'),
                          }
                        : {})}
                    />
                  </div>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {filteredItems.map((item) => {
                      const statusMeta = getStatusBadgeClasses(item.status);
                      const isEditing = editingItemId === item.itemId;
                      return (
                        <li
                          key={item.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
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
                                {item.customizedByLearner && (
                                  <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                                    Customized
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
                                <span>Date: {item.scheduledDate}</span>
                                <span>Planned: {item.durationMinutes} min</span>
                                <span>
                                  Recurrence: {formatRecurrenceLabel(item.recurrence)}
                                </span>
                                <span>Completion: {item.completionPercent}%</span>
                                <span>
                                  Actual: {item.actualMinutesSpent} min
                                </span>
                                {item.confidenceScore !== null && (
                                  <span>
                                    Confidence: {item.confidenceScore}%
                                  </span>
                                )}
                                {item.topicId && (
                                  <span>Topic: {item.topicId}</span>
                                )}
                              </div>
                              {item.notes && (
                                <p className="text-xs text-[var(--color-text-muted)]">
                                  Notes: {item.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                              {item.status !== 'completed' && (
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
                              )}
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
                            </div>
                          </div>

                          {isEditing && (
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
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Add Schedule Activity Form */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                <h3 className="text-base font-semibold text-[var(--color-text)]">
                  Add Personal Schedule Activity
                </h3>
                <form
                  onSubmit={handleAddScheduleItem}
                  className="mt-3 grid gap-3 sm:grid-cols-2"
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
                  <Input
                    label="Topic / Syllabus Ref (Optional)"
                    value={itemTopicRef}
                    onChange={(e) => setItemTopicRef(e.target.value)}
                    placeholder="e.g., topic-kinematics"
                  />
                  <Input
                    label="Session Notes (Optional)"
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="Focus notes"
                  />
                  {addItemError && (
                    <p
                      role="alert"
                      className="text-sm font-medium text-[var(--color-danger-ink)] sm:col-span-2"
                    >
                      {addItemError}
                    </p>
                  )}
                  <div className="flex justify-end sm:col-span-2">
                    <Button
                      type="submit"
                      size="sm"
                      variant="primary"
                      disabled={isAddingItem}
                    >
                      <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      {isAddingItem ? 'Adding...' : 'Add Activity'}
                    </Button>
                  </div>
                </form>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Phase 7: External Calendar Sync (Study Buddy Internal Calendar = Source of Truth) */}
      <section
        aria-labelledby="external-calendar-sync-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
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
            <p className="text-sm text-[var(--color-text-muted)]">
              Exports active schedule sessions behind a pluggable calendar adapter.
              Study Buddy remains your source of truth—external edits or deletions
              are surfaced as conflicts without deleting your plan items.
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
                : 'Unconfigured — fail-closed'}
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
              className={`mr-1.5 h-4 w-4 ${isSyncingCalendar ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isSyncingCalendar
              ? 'Syncing calendar...'
              : 'Sync active plan to calendar'}
          </Button>
        </div>

        {calendarSyncError && (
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
        )}

        {calendarSyncSummary && (
          <p
            role="status"
            className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-3 py-2 text-sm text-[var(--color-success-ink)]"
          >
            {calendarSyncSummary}
          </p>
        )}

        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Synced Calendar Bindings ({calendarBindings.length})
          </h3>
          {calendarBindings.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              No external calendar events bound yet. Configure Google Calendar
              credentials and run a sync when ready.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {calendarBindings.map((binding) => (
                <li
                  key={binding.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[var(--color-text)]">
                      Item {binding.internalItemId} → Event {binding.externalEventId}
                    </div>
                    <div className="tabular-nums text-[var(--color-text-muted)]">
                      Calendar: {binding.externalCalendarId} · Last synced:{' '}
                      {binding.lastSyncedAt}
                    </div>
                    {binding.lastError && (
                      <div className="text-[var(--color-warning-ink)]">
                        {binding.lastError}
                      </div>
                    )}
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

      {/* Phase 7: Error Notebook & Approval-Gated Adaptive Proposals */}
      <section
        aria-labelledby="error-notebook-adaptive-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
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
            <p className="text-sm text-[var(--color-text-muted)]">
              Capture recurring mistakes across all seven diagnostic categories and
              generate spaced-revision proposals. Proposals stay pending until you
              explicitly accept or reject them.
            </p>
          </div>
          <span className="tabular-nums rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)]">
            {errorEntries.length} logged ·{' '}
            {selectedInstanceProposals.filter((p) => p.status === 'pending').length}{' '}
            pending proposals
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Error Notebook Entry Form & List */}
          <div className="space-y-4 lg:col-span-6">
            <form
              onSubmit={handleCreateErrorEntry}
              className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:grid-cols-2"
            >
              <h3 className="text-sm font-semibold text-[var(--color-text)] sm:col-span-2">
                Log Mistake in Error Notebook
              </h3>
              <Input
                label="Topic Tag"
                value={errorTopicTag}
                onChange={(e) => setErrorTopicTag(e.target.value)}
                placeholder="e.g., Gibbs Free Energy"
                required
              />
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
              <Input
                label="Mistake Summary"
                value={errorPromptSummary}
                onChange={(e) => setErrorPromptSummary(e.target.value)}
                placeholder="What slipped or broke down?"
                required
              />
              <div className="sm:col-span-2">
                <Textarea
                  label="Correction Takeaway"
                  value={errorTakeaway}
                  onChange={(e) => setErrorTakeaway(e.target.value)}
                  placeholder="Rule or check to apply next time"
                  rows={2}
                  required
                />
              </div>
              {errorNotebookError && (
                <p
                  role="alert"
                  className="text-sm font-medium text-[var(--color-danger-ink)] sm:col-span-2"
                >
                  {errorNotebookError}
                </p>
              )}
              <div className="flex justify-end sm:col-span-2">
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={isSavingErrorEntry}
                >
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {isSavingErrorEntry ? 'Saving...' : 'Log Error Entry'}
                </Button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Recorded Mistakes ({filteredErrorEntries.length})
              </h3>
              <div className="min-w-[180px]">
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
                <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">
                  No Error Notebook entries match this filter yet.
                </p>
              )
            ) : (
              <ul className="space-y-3">
                {filteredErrorEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
                  >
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
                        <Lightbulb
                          className="mr-1.5 h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {proposingEntryId === entry.id
                          ? 'Proposing...'
                          : 'Generate revision proposal'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Approval-Gated Adaptive Planning Proposals */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Adaptive Schedule Proposals ({selectedInstanceProposals.length})
              </h3>
              <span className="text-xs text-[var(--color-text-muted)]">
                Approval-gated · Never edits schedule silently
              </span>
            </div>

            {proposalActionError && (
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
            )}

            {selectedInstanceProposals.length === 0 ? (
              <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-5 text-sm text-[var(--color-text-muted)]">
                No adaptive proposals yet. Generate a revision proposal from any
                Error Notebook item to review it here before modifying your
                schedule.
              </div>
            ) : (
              <ul className="space-y-3">
                {selectedInstanceProposals.map((proposal) => (
                  <li
                    key={proposal.id}
                    className={`rounded-[var(--radius-md)] border p-4 text-xs ${
                      proposal.status === 'pending'
                        ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]'
                    }`}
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

                    {proposal.status === 'pending' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={reviewingProposalId === proposal.id}
                          onClick={() =>
                            handleReviewProposal(proposal.id, 'accept')
                          }
                        >
                          <CheckCircle2
                            className="mr-1.5 h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Accept &amp; apply
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={reviewingProposalId === proposal.id}
                          onClick={() =>
                            handleReviewProposal(proposal.id, 'reject')
                          }
                        >
                          <XCircle
                            className="mr-1.5 h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Reject
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
