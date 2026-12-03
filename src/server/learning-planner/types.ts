import 'server-only';

export type PlanVisibility =
  | 'private'
  | 'public_free'
  | 'public_paid'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export type ScheduleItemStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'partially_completed'
  | 'skipped'
  | 'rescheduled';

export type RecurrencePattern =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'custom';

export type SourcePlanUpdateDecision = 'accept_merge' | 'reject';

export interface StudyPlanSourceItem {
  itemId: string;
  title: string;
  syllabusId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  scheduledDate: string;
  durationMinutes: number;
  recurrence: RecurrencePattern;
  notes?: string;
}

export interface StudyPlanSource {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal' | 'institution' | 'public';
  ownerUserId: string;
  tenantId: string | null;
  title: string;
  description: string;
  objective: string;
  syllabusId: string | null;
  visibility: PlanVisibility;
  versionNumber: number;
  changeSummary: string;
  startDate: string;
  endDate: string;
  dailyTargetMinutes: number;
  sourceItems?: StudyPlanSourceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleActivityItem {
  id: string;
  itemId: string;
  title: string;
  syllabusId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  scheduledDate: string;
  durationMinutes: number;
  recurrence: RecurrencePattern;
  status: ScheduleItemStatus;
  completionPercent: number;
  actualMinutesSpent: number;
  confidenceScore: number | null;
  notes?: string;
  customizedByLearner?: boolean;
}

export interface PendingSourceUpdate {
  newVersionNumber: number;
  changeSummary: string;
  detectedAt: string;
}

export interface PersonalPlanInstance {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  sourcePlanId: string | null;
  sourceVersionNumber: number | null;
  pendingSourceUpdate: PendingSourceUpdate | null;
  title: string;
  objective: string;
  startDate: string;
  endDate: string;
  items: ScheduleActivityItem[];
  masteryPercent: number;
  createdAt: string;
  updatedAt: string;
}

export type LearningPlannerErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'PLAN_NOT_FOUND'
  | 'INSTANCE_NOT_FOUND'
  | 'ITEM_NOT_FOUND'
  | 'PLAN_ACCESS_DENIED'
  | 'INVALID_PLANNER_INPUT'
  | 'PLANNER_STORAGE_ERROR';

export class LearningPlannerRepositoryError extends Error {
  constructor(
    public readonly code: LearningPlannerErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LearningPlannerRepositoryError';
  }
}

export interface StudyPlanSourceItemInput {
  itemId?: string;
  title: string;
  syllabusId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  scheduledDate: string;
  durationMinutes: number;
  recurrence?: RecurrencePattern;
  notes?: string;
}

export interface CreateStudyPlanSourceInput {
  id?: string;
  workspaceScope?: 'personal' | 'institution' | 'public';
  ownerUserId: string;
  tenantId?: string | null;
  title: string;
  description?: string;
  objective: string;
  syllabusId?: string | null;
  visibility?: PlanVisibility;
  changeSummary?: string;
  startDate: string;
  endDate: string;
  dailyTargetMinutes: number;
  sourceItems?: StudyPlanSourceItemInput[];
}

export interface PublishSourceVersionPatch {
  changeSummary: string;
  title?: string;
  description?: string;
  objective?: string;
  startDate?: string;
  endDate?: string;
  dailyTargetMinutes?: number;
  sourceItems?: StudyPlanSourceItemInput[];
}

export interface CreatePersonalPlanInstanceInput {
  id?: string;
  ownerUserId: string;
  sourcePlanId: string | null;
  sourceVersionNumber: number | null;
  pendingSourceUpdate?: PendingSourceUpdate | null;
  title: string;
  objective: string;
  startDate: string;
  endDate: string;
  items: ScheduleActivityItem[];
  masteryPercent?: number;
}

export interface UpsertScheduleItemInput {
  id?: string;
  itemId: string;
  title: string;
  syllabusId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  scheduledDate: string;
  durationMinutes: number;
  recurrence?: RecurrencePattern;
  status?: ScheduleItemStatus;
  completionPercent?: number;
  actualMinutesSpent?: number;
  confidenceScore?: number | null;
  notes?: string;
}

export interface RecordScheduleProgressInput {
  status: ScheduleItemStatus;
  completionPercent?: number;
  actualMinutesSpent?: number;
  confidenceScore?: number | null;
  notes?: string;
  masteryPercent?: number;
}

export interface StudyPlanSourceFilter {
  ownerUserId?: string;
  tenantId?: string | null;
  workspaceScope?: 'personal' | 'institution' | 'public';
  visibility?: PlanVisibility;
  syllabusId?: string | null;
}

export interface LearningPlannerRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createStudyPlanSource(input: CreateStudyPlanSourceInput): Promise<StudyPlanSource>;
  getStudyPlanSourceById(planId: string): Promise<StudyPlanSource | null>;
  listStudyPlanSources(filter?: StudyPlanSourceFilter): Promise<StudyPlanSource[]>;
  updateStudyPlanSource(plan: StudyPlanSource): Promise<StudyPlanSource>;
  createPersonalPlanInstance(
    input: CreatePersonalPlanInstanceInput,
  ): Promise<PersonalPlanInstance>;
  getPersonalPlanInstanceById(instanceId: string): Promise<PersonalPlanInstance | null>;
  listPersonalPlanInstancesByOwner(ownerUserId: string): Promise<PersonalPlanInstance[]>;
  listPersonalPlanInstancesBySourcePlan(sourcePlanId: string): Promise<PersonalPlanInstance[]>;
  savePersonalPlanInstance(instance: PersonalPlanInstance): Promise<PersonalPlanInstance>;
  deletePersonalPlanInstance(instanceId: string): Promise<boolean>;
}

export const VALID_PLAN_VISIBILITIES = new Set<PlanVisibility>([
  'private',
  'public_free',
  'public_paid',
  'unlisted',
  'invite_only',
  'institution_restricted',
]);

export const VALID_SCHEDULE_ITEM_STATUSES = new Set<ScheduleItemStatus>([
  'not_started',
  'in_progress',
  'completed',
  'partially_completed',
  'skipped',
  'rescheduled',
]);

export const VALID_RECURRENCE_PATTERNS = new Set<RecurrencePattern>([
  'none',
  'daily',
  'weekly',
  'monthly',
  'custom',
]);

export function assertValidPlannerId(value: string, label = 'identifier'): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      `Invalid learning planner ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidDateString(value: string, label = 'date'): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      `Valid ${label} is required.`,
    );
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      `Invalid ${label} format.`,
    );
  }
  return trimmed;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function normalizeSourceItemInput(
  input: StudyPlanSourceItemInput,
  fallbackIndex: number,
): StudyPlanSourceItem {
  const title = input.title?.trim();
  if (!title || title.length > 160) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Source schedule item title must be between 1 and 160 characters.',
    );
  }
  const scheduledDate = assertValidDateString(input.scheduledDate, 'scheduledDate');
  if (
    typeof input.durationMinutes !== 'number' ||
    !Number.isFinite(input.durationMinutes) ||
    input.durationMinutes <= 0 ||
    input.durationMinutes > 1440
  ) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Schedule item durationMinutes must be between 1 and 1440.',
    );
  }
  const recurrence: RecurrencePattern = input.recurrence ?? 'none';
  if (!VALID_RECURRENCE_PATTERNS.has(recurrence)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Invalid schedule recurrence pattern.',
    );
  }

  const itemId = input.itemId?.trim()
    ? assertValidPlannerId(input.itemId, 'itemId')
    : `src-item-${fallbackIndex + 1}`;

  return {
    itemId,
    title,
    syllabusId: input.syllabusId?.trim() || null,
    subjectId: input.subjectId?.trim() || null,
    topicId: input.topicId?.trim() || null,
    scheduledDate,
    durationMinutes: Math.round(input.durationMinutes),
    recurrence,
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
  };
}

/**
 * Computes weighted schedule coverage percentage across schedule items.
 * Distinct from `masteryPercent`: completing a scheduled activity counts toward
 * plan coverage, NOT automatic subject mastery (Master Blueprint §13.6).
 */
export function computeProgressCoveragePercent(
  items: ScheduleActivityItem[],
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
        effectiveCompletion = clampPercent(item.completionPercent);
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

  return clampPercent(weightedCompletionSum / totalWeight);
}
