export type PlanVisibilityView =
  | 'private'
  | 'public_free'
  | 'public_paid'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export type ScheduleItemStatusView =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'partially_completed'
  | 'skipped'
  | 'rescheduled';

export type RecurrencePatternView =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'custom';

export interface StudyPlanSourceItemView {
  readonly itemId: string;
  readonly title: string;
  readonly syllabusId?: string | null;
  readonly subjectId?: string | null;
  readonly topicId?: string | null;
  readonly scheduledDate: string;
  readonly durationMinutes: number;
  readonly recurrence: RecurrencePatternView;
  readonly notes?: string;
}

export interface StudyPlanSourceView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly objective: string;
  readonly syllabusId: string | null;
  readonly visibility: PlanVisibilityView;
  readonly versionNumber: number;
  readonly changeSummary: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly dailyTargetMinutes: number;
  readonly sourceItems?: readonly StudyPlanSourceItemView[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ScheduleActivityItemView {
  readonly id: string;
  readonly itemId: string;
  readonly title: string;
  readonly syllabusId?: string | null;
  readonly subjectId?: string | null;
  readonly topicId?: string | null;
  readonly scheduledDate: string;
  readonly durationMinutes: number;
  readonly recurrence: RecurrencePatternView;
  readonly status: ScheduleItemStatusView;
  readonly completionPercent: number;
  readonly actualMinutesSpent: number;
  readonly confidenceScore: number | null;
  readonly notes?: string;
  readonly customizedByLearner?: boolean;
}

export interface PendingSourceUpdateView {
  readonly newVersionNumber: number;
  readonly changeSummary: string;
  readonly detectedAt: string;
}

export type SchedulePlanInstanceView = PersonalPlanInstanceView;

export interface PersonalPlanInstanceView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly sourcePlanId: string | null;
  readonly sourceVersionNumber: number | null;
  readonly pendingSourceUpdate: PendingSourceUpdateView | null;
  readonly title: string;
  readonly objective: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly items: readonly ScheduleActivityItemView[];
  readonly masteryPercent: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PlannerReminderEntry {
  readonly instanceId: string;
  readonly instanceTitle: string;
  readonly item: ScheduleActivityItemView;
  readonly bucket: 'overdue' | 'due_today' | 'upcoming';
}

export const SCHEDULE_STATUS_OPTIONS: ReadonlyArray<{
  readonly value: ScheduleItemStatusView;
  readonly label: string;
}> = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'partially_completed', label: 'Partially completed' },
  { value: 'completed', label: 'Completed' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'skipped', label: 'Skipped' },
];

export const RECURRENCE_OPTIONS: ReadonlyArray<{
  readonly value: RecurrencePatternView;
  readonly label: string;
}> = [
  { value: 'none', label: 'One-time' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom cadence' },
];

export function formatRecurrenceLabel(
  recurrence: RecurrencePatternView,
): string {
  return (
    RECURRENCE_OPTIONS.find((opt) => opt.value === recurrence)?.label ??
    recurrence
  );
}

export const VISIBILITY_OPTIONS: ReadonlyArray<{
  readonly value: PlanVisibilityView;
  readonly label: string;
}> = [
  { value: 'private', label: 'Private (personal)' },
  { value: 'unlisted', label: 'Unlisted (shareable link)' },
  { value: 'public_free', label: 'Public Free' },
];

function clampPercentClient(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Mirrors server `computeProgressCoveragePercent` for client rendering without importing server code.
 * Measures weighted schedule activity completion, strictly separate from `masteryPercent`.
 */
export function computeClientCoveragePercent(
  items: readonly ScheduleActivityItemView[],
): number {
  if (!Array.isArray(items) || items.length === 0) {
    return 0;
  }

  let weightedCompletionSum = 0;
  let totalWeight = 0;

  for (const item of items) {
    const weight =
      typeof item.durationMinutes === 'number' &&
      Number.isFinite(item.durationMinutes) &&
      item.durationMinutes > 0
        ? item.durationMinutes
        : 1;

    let effectiveCompletion: number;
    switch (item.status) {
      case 'completed':
        effectiveCompletion = 100;
        break;
      case 'not_started':
      case 'skipped':
        effectiveCompletion = 0;
        break;
      case 'partially_completed':
      case 'in_progress':
      case 'rescheduled':
        effectiveCompletion = clampPercentClient(item.completionPercent);
        break;
      default:
        effectiveCompletion = 0;
        break;
    }

    weightedCompletionSum += effectiveCompletion * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) {
    return 0;
  }

  return clampPercentClient(weightedCompletionSum / totalWeight);
}

export function extractDateKey(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

export function buildPlannerReminders(
  instances: readonly PersonalPlanInstanceView[],
  todayIsoDate: string,
): {
  readonly overdue: readonly PlannerReminderEntry[];
  readonly dueToday: readonly PlannerReminderEntry[];
  readonly upcoming: readonly PlannerReminderEntry[];
} {
  const todayKey = extractDateKey(todayIsoDate);
  const overdue: PlannerReminderEntry[] = [];
  const dueToday: PlannerReminderEntry[] = [];
  const upcoming: PlannerReminderEntry[] = [];

  for (const instance of instances) {
    for (const item of instance.items) {
      if (item.status === 'completed' || item.status === 'skipped') {
        continue;
      }
      const dateKey = extractDateKey(item.scheduledDate);
      if (dateKey < todayKey) {
        overdue.push({
          instanceId: instance.id,
          instanceTitle: instance.title,
          item,
          bucket: 'overdue',
        });
      } else if (dateKey === todayKey) {
        dueToday.push({
          instanceId: instance.id,
          instanceTitle: instance.title,
          item,
          bucket: 'due_today',
        });
      } else {
        upcoming.push({
          instanceId: instance.id,
          instanceTitle: instance.title,
          item,
          bucket: 'upcoming',
        });
      }
    }
  }

  const byDate = (a: PlannerReminderEntry, b: PlannerReminderEntry) =>
    a.item.scheduledDate.localeCompare(b.item.scheduledDate);

  return {
    overdue: overdue.sort(byDate),
    dueToday: dueToday.sort(byDate),
    upcoming: upcoming.sort(byDate),
  };
}

// =============================================================================
// Phase 7 — External Calendar Sync, Error Notebook & Adaptive Planning Types
// =============================================================================

export type CalendarProviderIdView = 'google_calendar';

export type CalendarSyncConflictStatusView =
  | 'none'
  | 'duplicate_detected'
  | 'time_or_title_mismatch'
  | 'external_deleted';

export interface SyncedCalendarBindingView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly provider: CalendarProviderIdView;
  readonly internalItemId: string;
  readonly externalEventId: string;
  readonly externalCalendarId: string;
  readonly lastSyncedAt: string;
  readonly syncStatus: CalendarSyncConflictStatusView;
  readonly lastError: string | null;
}

export type ErrorNotebookCategoryView =
  | 'conceptual'
  | 'factual'
  | 'recall'
  | 'application'
  | 'calculation'
  | 'carelessness'
  | 'time_management';

export interface ErrorNotebookEntryView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly topicTag: string;
  readonly syllabusId?: string | null;
  readonly category: ErrorNotebookCategoryView;
  readonly promptSummary: string;
  readonly takeaway: string;
  readonly nextReviewDate: string;
  readonly resolved: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type PlanningProposalKindView =
  | 'spaced_revision'
  | 'weak_topic_recovery'
  | 'workload_balance'
  | 'reschedule';

export type PlanningProposalStatusView = 'pending' | 'accepted' | 'rejected';

export interface AdaptiveSuggestedItemView {
  readonly title: string;
  readonly topicId?: string | null;
  readonly scheduledDate: string;
  readonly durationMinutes: number;
  readonly targetItemId?: string | null;
}

export interface AdaptivePlanningProposalView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly instanceId: string;
  readonly kind: PlanningProposalKindView;
  readonly rationale: string;
  readonly suggestedItem: AdaptiveSuggestedItemView;
  readonly status: PlanningProposalStatusView;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export const ERROR_CATEGORY_OPTIONS: ReadonlyArray<{
  readonly value: ErrorNotebookCategoryView;
  readonly label: string;
}> = [
  { value: 'conceptual', label: 'Conceptual gap' },
  { value: 'factual', label: 'Factual miss' },
  { value: 'recall', label: 'Recall slip' },
  { value: 'application', label: 'Application error' },
  { value: 'calculation', label: 'Calculation error' },
  { value: 'carelessness', label: 'Carelessness' },
  { value: 'time_management', label: 'Time management' },
];

export function formatErrorCategoryLabel(
  category: ErrorNotebookCategoryView,
): string {
  return (
    ERROR_CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ??
    category
  );
}

export function formatCalendarSyncStatusLabel(
  status: CalendarSyncConflictStatusView,
): string {
  switch (status) {
    case 'none':
      return 'Synced';
    case 'duplicate_detected':
      return 'Duplicate linked';
    case 'time_or_title_mismatch':
      return 'Time/title mismatch';
    case 'external_deleted':
      return 'Deleted externally';
    default:
      return status;
  }
}

export function formatProposalKindLabel(
  kind: PlanningProposalKindView,
): string {
  switch (kind) {
    case 'spaced_revision':
      return 'Spaced revision';
    case 'weak_topic_recovery':
      return 'Weak-topic recovery';
    case 'workload_balance':
      return 'Workload balance';
    case 'reschedule':
      return 'Reschedule suggestion';
    default:
      return kind;
  }
}

