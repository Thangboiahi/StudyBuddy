import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type { EntitlementRepository } from '@/server/entitlements/types';
import { FirestorePlannerRepository } from './firestore-planner-repository';
import {
  LearningPlannerRepositoryError,
  VALID_RECURRENCE_PATTERNS,
  VALID_SCHEDULE_ITEM_STATUSES,
  assertValidDateString,
  assertValidPlannerId,
  clampPercent,
  computeProgressCoveragePercent,
  normalizeSourceItemInput,
  type CreatePersonalPlanInstanceInput,
  type CreateStudyPlanSourceInput,
  type LearningPlannerRepository,
  type PersonalPlanInstance,
  type PublishSourceVersionPatch,
  type RecordScheduleProgressInput,
  type ScheduleActivityItem,
  type SourcePlanUpdateDecision,
  type StudyPlanSource,
  type StudyPlanSourceFilter,
  type StudyPlanSourceItem,
  type UpsertScheduleItemInput,
} from './types';

export { computeProgressCoveragePercent };

export const defaultPlannerRepository: LearningPlannerRepository =
  new FirestorePlannerRepository();

let testingPlannerRepository: LearningPlannerRepository | null = null;

export function getActivePlannerRepository(): LearningPlannerRepository {
  if (testingPlannerRepository) {
    return testingPlannerRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().learningPlanner;
  }
  return defaultPlannerRepository;
}

export function setPlannerRepositoryForTesting(
  repository: LearningPlannerRepository | null,
): void {
  testingPlannerRepository = repository;
}

function toScheduleActivityItemFromSource(
  src: StudyPlanSourceItem,
  index: number,
): ScheduleActivityItem {
  return {
    id: `act-${src.itemId}-${index + 1}`,
    itemId: src.itemId,
    title: src.title,
    syllabusId: src.syllabusId ?? null,
    subjectId: src.subjectId ?? null,
    topicId: src.topicId ?? null,
    scheduledDate: src.scheduledDate,
    durationMinutes: src.durationMinutes,
    recurrence: src.recurrence,
    status: 'not_started',
    completionPercent: 0,
    actualMinutesSpent: 0,
    confidenceScore: null,
    ...(src.notes ? { notes: src.notes } : {}),
    customizedByLearner: false,
  };
}

function isLearnerCustomizedOrProgressed(item: ScheduleActivityItem): boolean {
  return (
    item.customizedByLearner === true ||
    item.status !== 'not_started' ||
    item.completionPercent > 0 ||
    item.actualMinutesSpent > 0 ||
    item.confidenceScore !== null
  );
}

export async function createStudyPlanSource(
  input: CreateStudyPlanSourceInput,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<StudyPlanSource> {
  return repository.createStudyPlanSource(input);
}

export async function getStudyPlanSource(
  planId: string,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<StudyPlanSource | null> {
  return repository.getStudyPlanSourceById(planId);
}

export async function listStudyPlanSources(
  filter: StudyPlanSourceFilter = {},
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<StudyPlanSource[]> {
  return repository.listStudyPlanSources(filter);
}

/**
 * Publishes a new version of a source study plan and records `pendingSourceUpdate`
 * notifications on derived personal plan instances WITHOUT silently overwriting
 * any learner schedule items, dates, or completed history (Master Blueprint §13.2).
 */
export async function publishNewSourceVersion(
  planId: string,
  actorUserId: string,
  patch: PublishSourceVersionPatch,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<StudyPlanSource> {
  const safePlanId = assertValidPlannerId(planId, 'planId');
  const safeActorId = assertValidPlannerId(actorUserId, 'actorUserId');
  const changeSummary = patch.changeSummary?.trim();
  if (!changeSummary || changeSummary.length > 400) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'changeSummary must be between 1 and 400 characters when publishing a new version.',
    );
  }

  const existing = await repository.getStudyPlanSourceById(safePlanId);
  if (!existing) {
    throw new LearningPlannerRepositoryError(
      'PLAN_NOT_FOUND',
      `Study plan "${safePlanId}" not found.`,
    );
  }

  if (existing.ownerUserId !== safeActorId) {
    throw new LearningPlannerRepositoryError(
      'PLAN_ACCESS_DENIED',
      'Only the owning author may publish a new version of this study plan.',
    );
  }

  const nextStartDate =
    patch.startDate !== undefined
      ? assertValidDateString(patch.startDate, 'startDate')
      : existing.startDate;
  const nextEndDate =
    patch.endDate !== undefined
      ? assertValidDateString(patch.endDate, 'endDate')
      : existing.endDate;
  if (Date.parse(nextEndDate) < Date.parse(nextStartDate)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Study plan endDate cannot precede startDate.',
    );
  }

  const nextDailyTargetMinutes =
    patch.dailyTargetMinutes !== undefined
      ? (() => {
          if (
            typeof patch.dailyTargetMinutes !== 'number' ||
            !Number.isFinite(patch.dailyTargetMinutes) ||
            patch.dailyTargetMinutes <= 0 ||
            patch.dailyTargetMinutes > 1440
          ) {
            throw new LearningPlannerRepositoryError(
              'INVALID_PLANNER_INPUT',
              'dailyTargetMinutes must be between 1 and 1440.',
            );
          }
          return Math.round(patch.dailyTargetMinutes);
        })()
      : existing.dailyTargetMinutes;

  const nextTitle =
    patch.title !== undefined
      ? (() => {
          const trimmed = patch.title.trim();
          if (!trimmed || trimmed.length > 160) {
            throw new LearningPlannerRepositoryError(
              'INVALID_PLANNER_INPUT',
              'Study plan title must be between 1 and 160 characters.',
            );
          }
          return trimmed;
        })()
      : existing.title;

  const nextObjective =
    patch.objective !== undefined
      ? (() => {
          const trimmed = patch.objective.trim();
          if (!trimmed || trimmed.length > 400) {
            throw new LearningPlannerRepositoryError(
              'INVALID_PLANNER_INPUT',
              'Study plan objective must be between 1 and 400 characters.',
            );
          }
          return trimmed;
        })()
      : existing.objective;

  const nextSourceItems =
    patch.sourceItems !== undefined
      ? patch.sourceItems.map((item, idx) => normalizeSourceItemInput(item, idx))
      : existing.sourceItems ?? [];

  const nowIso = new Date().toISOString();
  const updatedSource: StudyPlanSource = {
    ...existing,
    title: nextTitle,
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : existing.description,
    objective: nextObjective,
    startDate: nextStartDate,
    endDate: nextEndDate,
    dailyTargetMinutes: nextDailyTargetMinutes,
    sourceItems: nextSourceItems,
    versionNumber: existing.versionNumber + 1,
    changeSummary,
    updatedAt: nowIso,
  };

  const savedSource = await repository.updateStudyPlanSource(updatedSource);

  // Flag derived personal instances with pendingSourceUpdate without mutating their schedules
  const derivedInstances = await repository.listPersonalPlanInstancesBySourcePlan(
    savedSource.id,
  );
  for (const instance of derivedInstances) {
    await repository.savePersonalPlanInstance({
      ...instance,
      pendingSourceUpdate: {
        newVersionNumber: savedSource.versionNumber,
        changeSummary: savedSource.changeSummary,
        detectedAt: nowIso,
      },
      updatedAt: nowIso,
    });
  }

  await AuditEventLogger.logEventBestEffort({
    eventType: 'planner.source.version_published',
    actorUserId: safeActorId,
    actorRoleContext: 'creator',
    tenantId: savedSource.tenantId,
    targetResourceType: 'study_plan',
    targetResourceId: savedSource.id,
    outcome: 'success',
    reasonCode: 'SOURCE_VERSION_PUBLISHED',
    requestId: `plan-pub-${savedSource.id}-v${savedSource.versionNumber}`,
    metadata: {
      versionNumber: savedSource.versionNumber,
      notifiedInstances: derivedInstances.length,
    },
  });

  return savedSource;
}

/**
 * Adopts a source study plan into an independent `PersonalPlanInstance`
 * (`workspaceScope: "personal"`, `ownerUserId: learnerUserId`).
 * Enforces visibility & central entitlements before adoption.
 */
export async function adoptStudyPlan(
  planId: string,
  learnerUserId: string,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
  entitlementRepository: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<PersonalPlanInstance> {
  const safePlanId = assertValidPlannerId(planId, 'planId');
  const safeLearnerId = assertValidPlannerId(learnerUserId, 'learnerUserId');

  const sourcePlan = await repository.getStudyPlanSourceById(safePlanId);
  if (!sourcePlan) {
    throw new LearningPlannerRepositoryError(
      'PLAN_NOT_FOUND',
      `Study plan "${safePlanId}" not found.`,
    );
  }

  const isOwner = sourcePlan.ownerUserId === safeLearnerId;
  const isOpenAdoption =
    sourcePlan.visibility === 'public_free' || sourcePlan.visibility === 'unlisted';

  if (!isOwner && !isOpenAdoption) {
    if (sourcePlan.visibility === 'private' || !entitlementRepository.isConfigured()) {
      throw new LearningPlannerRepositoryError(
        'PLAN_ACCESS_DENIED',
        'Access denied: learner is not entitled to adopt this study plan.',
      );
    }
    const entitlement = await EntitlementService.evaluateAccess(
      {
        principalUserId: safeLearnerId,
        resourceType: 'study_plan',
        resourceId: sourcePlan.id,
        action: 'adopt',
        tenantId: sourcePlan.tenantId,
        resourceOwnerUserId: sourcePlan.ownerUserId,
        resourceVisibility: sourcePlan.visibility,
      },
      entitlementRepository,
    );
    if (!entitlement.allowed) {
      throw new LearningPlannerRepositoryError(
        'PLAN_ACCESS_DENIED',
        `Access denied (${entitlement.reasonCode}) when adopting study plan.`,
      );
    }
  }

  const derivedItems = (sourcePlan.sourceItems ?? []).map((item, idx) =>
    toScheduleActivityItemFromSource(item, idx),
  );

  const instance = await repository.createPersonalPlanInstance({
    ownerUserId: safeLearnerId,
    sourcePlanId: sourcePlan.id,
    sourceVersionNumber: sourcePlan.versionNumber,
    pendingSourceUpdate: null,
    title: sourcePlan.title,
    objective: sourcePlan.objective,
    startDate: sourcePlan.startDate,
    endDate: sourcePlan.endDate,
    items: derivedItems,
    masteryPercent: 0,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'planner.plan.adopted',
    actorUserId: safeLearnerId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'personal_plan_instance',
    targetResourceId: instance.id,
    outcome: 'success',
    reasonCode: 'PLAN_ADOPTED_PERSONAL',
    requestId: `plan-adopt-${instance.id}`,
    metadata: {
      sourcePlanId: sourcePlan.id,
      sourceVersionNumber: sourcePlan.versionNumber,
      workspaceScope: 'personal',
    },
  });

  return instance;
}

export async function createPersonalPlanInstance(
  input: Omit<CreatePersonalPlanInstanceInput, 'sourcePlanId' | 'sourceVersionNumber'> & {
    sourcePlanId?: string | null;
    sourceVersionNumber?: number | null;
  },
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<PersonalPlanInstance> {
  return repository.createPersonalPlanInstance({
    ...input,
    sourcePlanId: input.sourcePlanId ?? null,
    sourceVersionNumber: input.sourceVersionNumber ?? null,
  });
}

export async function getPersonalPlanInstance(
  instanceId: string,
  learnerUserId: string,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<PersonalPlanInstance> {
  const safeInstanceId = assertValidPlannerId(instanceId, 'instanceId');
  const safeLearnerId = assertValidPlannerId(learnerUserId, 'learnerUserId');

  const instance = await repository.getPersonalPlanInstanceById(safeInstanceId);
  if (!instance) {
    throw new LearningPlannerRepositoryError(
      'INSTANCE_NOT_FOUND',
      `Personal plan instance "${safeInstanceId}" not found.`,
    );
  }
  if (instance.ownerUserId !== safeLearnerId) {
    throw new LearningPlannerRepositoryError(
      'PLAN_ACCESS_DENIED',
      'Access denied: personal study plan belongs to another user.',
    );
  }
  return instance;
}

export async function listPersonalPlanInstances(
  learnerUserId: string,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<PersonalPlanInstance[]> {
  return repository.listPersonalPlanInstancesByOwner(learnerUserId);
}

/**
 * Applies a learner's explicit decision on a `pendingSourceUpdate` notification:
 * - `"accept_merge"`: merges non-conflicting new/unmodified source items while strictly
 *   preserving learner-edited, learner-added, and started/completed schedule items.
 * - `"reject"`: dismisses `pendingSourceUpdate` while leaving learner schedule untouched.
 */
export async function applySourcePlanUpdate(
  instanceId: string,
  learnerUserId: string,
  decision: SourcePlanUpdateDecision,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<PersonalPlanInstance> {
  const instance = await getPersonalPlanInstance(
    instanceId,
    learnerUserId,
    repository,
  );

  if (!instance.sourcePlanId) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Cannot apply source plan update to a standalone personal plan.',
    );
  }

  if (!instance.pendingSourceUpdate) {
    return instance;
  }

  const nowIso = new Date().toISOString();

  if (decision === 'reject') {
    const saved = await repository.savePersonalPlanInstance({
      ...instance,
      pendingSourceUpdate: null,
      updatedAt: nowIso,
    });

    await AuditEventLogger.logEventBestEffort({
      eventType: 'planner.source_update.applied',
      actorUserId: learnerUserId,
      actorRoleContext: 'learner',
      tenantId: null,
      targetResourceType: 'personal_plan_instance',
      targetResourceId: saved.id,
      outcome: 'success',
      reasonCode: 'SOURCE_UPDATE_REJECTED',
      requestId: `plan-update-${saved.id}-reject`,
      metadata: {
        decision: 'reject',
        preservedVersionNumber: saved.sourceVersionNumber,
      },
    });

    return saved;
  }

  const sourcePlan = await repository.getStudyPlanSourceById(instance.sourcePlanId);
  if (!sourcePlan) {
    throw new LearningPlannerRepositoryError(
      'PLAN_NOT_FOUND',
      `Source study plan "${instance.sourcePlanId}" not found.`,
    );
  }

  const sourceItemByItemId = new Map<string, StudyPlanSourceItem>();
  for (const src of sourcePlan.sourceItems ?? []) {
    sourceItemByItemId.set(src.itemId, src);
  }

  const existingItemIds = new Set<string>();
  const mergedItems: ScheduleActivityItem[] = instance.items.map((existingItem) => {
    existingItemIds.add(existingItem.itemId);

    // Strictly preserve any item modified, added, or progressed by the learner
    if (isLearnerCustomizedOrProgressed(existingItem)) {
      return { ...existingItem };
    }

    const updatedSrc = sourceItemByItemId.get(existingItem.itemId);
    if (!updatedSrc) {
      return { ...existingItem };
    }

    return {
      ...existingItem,
      title: updatedSrc.title,
      syllabusId: updatedSrc.syllabusId ?? null,
      subjectId: updatedSrc.subjectId ?? null,
      topicId: updatedSrc.topicId ?? null,
      scheduledDate: updatedSrc.scheduledDate,
      durationMinutes: updatedSrc.durationMinutes,
      recurrence: updatedSrc.recurrence,
      ...(updatedSrc.notes ? { notes: updatedSrc.notes } : {}),
    };
  });

  // Append newly added source items that do not conflict with existing itemIds
  let appendIndex = mergedItems.length;
  for (const src of sourcePlan.sourceItems ?? []) {
    if (!existingItemIds.has(src.itemId)) {
      mergedItems.push(toScheduleActivityItemFromSource(src, appendIndex++));
      existingItemIds.add(src.itemId);
    }
  }

  const saved = await repository.savePersonalPlanInstance({
    ...instance,
    sourceVersionNumber: sourcePlan.versionNumber,
    pendingSourceUpdate: null,
    items: mergedItems,
    updatedAt: nowIso,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'planner.source_update.applied',
    actorUserId: learnerUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'personal_plan_instance',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'SOURCE_UPDATE_ACCEPTED_MERGED',
    requestId: `plan-update-${saved.id}-accept`,
    metadata: {
      decision: 'accept_merge',
      newVersionNumber: sourcePlan.versionNumber,
      itemCount: saved.items.length,
    },
  });

  return saved;
}

export async function upsertScheduleItem(
  instanceId: string,
  learnerUserId: string,
  itemInput: UpsertScheduleItemInput,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<PersonalPlanInstance> {
  const instance = await getPersonalPlanInstance(
    instanceId,
    learnerUserId,
    repository,
  );

  const itemId = assertValidPlannerId(itemInput.itemId, 'itemId');
  const title = itemInput.title?.trim();
  if (!title || title.length > 160) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Schedule item title must be between 1 and 160 characters.',
    );
  }
  const scheduledDate = assertValidDateString(
    itemInput.scheduledDate,
    'scheduledDate',
  );
  if (
    typeof itemInput.durationMinutes !== 'number' ||
    !Number.isFinite(itemInput.durationMinutes) ||
    itemInput.durationMinutes <= 0 ||
    itemInput.durationMinutes > 1440
  ) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Schedule item durationMinutes must be between 1 and 1440.',
    );
  }
  const recurrence = itemInput.recurrence ?? 'none';
  if (!VALID_RECURRENCE_PATTERNS.has(recurrence)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Invalid schedule recurrence pattern.',
    );
  }

  const existingIndex = instance.items.findIndex(
    (entry) =>
      entry.itemId === itemId || (itemInput.id && entry.id === itemInput.id),
  );
  const existing = existingIndex >= 0 ? instance.items[existingIndex] : undefined;

  const status = itemInput.status ?? existing?.status ?? 'not_started';
  if (!VALID_SCHEDULE_ITEM_STATUSES.has(status)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Invalid schedule item status.',
    );
  }

  const completionPercent =
    itemInput.completionPercent !== undefined
      ? clampPercent(itemInput.completionPercent)
      : existing?.completionPercent ?? (status === 'completed' ? 100 : 0);

  const actualMinutesSpent =
    itemInput.actualMinutesSpent !== undefined
      ? Math.max(0, Math.round(itemInput.actualMinutesSpent))
      : existing?.actualMinutesSpent ?? 0;

  const confidenceScore =
    itemInput.confidenceScore !== undefined
      ? itemInput.confidenceScore
      : existing?.confidenceScore ?? null;

  if (
    confidenceScore !== null &&
    (typeof confidenceScore !== 'number' ||
      !Number.isFinite(confidenceScore) ||
      confidenceScore < 0 ||
      confidenceScore > 100)
  ) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'confidenceScore must be null or a number between 0 and 100.',
    );
  }

  const nextItem: ScheduleActivityItem = {
    id:
      itemInput.id?.trim()
        ? assertValidPlannerId(itemInput.id, 'id')
        : existing?.id ?? `act-${itemId}-${instance.items.length + 1}`,
    itemId,
    title,
    syllabusId:
      itemInput.syllabusId !== undefined
        ? itemInput.syllabusId?.trim() || null
        : existing?.syllabusId ?? null,
    subjectId:
      itemInput.subjectId !== undefined
        ? itemInput.subjectId?.trim() || null
        : existing?.subjectId ?? null,
    topicId:
      itemInput.topicId !== undefined
        ? itemInput.topicId?.trim() || null
        : existing?.topicId ?? null,
    scheduledDate,
    durationMinutes: Math.round(itemInput.durationMinutes),
    recurrence,
    status,
    completionPercent,
    actualMinutesSpent,
    confidenceScore,
    ...(itemInput.notes !== undefined
      ? itemInput.notes.trim()
        ? { notes: itemInput.notes.trim() }
        : {}
      : existing?.notes
        ? { notes: existing.notes }
        : {}),
    customizedByLearner: true,
  };

  const updatedItems = [...instance.items];
  if (existingIndex >= 0) {
    updatedItems[existingIndex] = nextItem;
  } else {
    updatedItems.push(nextItem);
  }

  return repository.savePersonalPlanInstance({
    ...instance,
    items: updatedItems,
    updatedAt: new Date().toISOString(),
  });
}

export interface RecordScheduleProgressResult {
  instance: PersonalPlanInstance;
  item: ScheduleActivityItem;
  progressCoveragePercent: number;
}

export async function recordScheduleProgress(
  instanceId: string,
  learnerUserId: string,
  itemId: string,
  progress: RecordScheduleProgressInput,
  repository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<RecordScheduleProgressResult> {
  const safeItemId = assertValidPlannerId(itemId, 'itemId');
  const instance = await getPersonalPlanInstance(
    instanceId,
    learnerUserId,
    repository,
  );

  if (!VALID_SCHEDULE_ITEM_STATUSES.has(progress.status)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Invalid schedule item status.',
    );
  }

  const targetIndex = instance.items.findIndex(
    (entry) => entry.itemId === safeItemId || entry.id === safeItemId,
  );
  if (targetIndex === -1) {
    throw new LearningPlannerRepositoryError(
      'ITEM_NOT_FOUND',
      `Schedule item "${safeItemId}" not found on plan instance "${instance.id}".`,
    );
  }

  const existingItem = instance.items[targetIndex]!;

  let nextCompletionPercent: number;
  if (progress.completionPercent !== undefined) {
    if (
      typeof progress.completionPercent !== 'number' ||
      !Number.isFinite(progress.completionPercent) ||
      progress.completionPercent < 0 ||
      progress.completionPercent > 100
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'completionPercent must be a number between 0 and 100.',
      );
    }
    nextCompletionPercent = clampPercent(progress.completionPercent);
  } else if (progress.status === 'completed') {
    nextCompletionPercent = 100;
  } else if (
    progress.status === 'not_started' ||
    progress.status === 'skipped'
  ) {
    nextCompletionPercent = 0;
  } else {
    nextCompletionPercent = existingItem.completionPercent;
  }

  let nextActualMinutes = existingItem.actualMinutesSpent;
  if (progress.actualMinutesSpent !== undefined) {
    if (
      typeof progress.actualMinutesSpent !== 'number' ||
      !Number.isFinite(progress.actualMinutesSpent) ||
      progress.actualMinutesSpent < 0
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'actualMinutesSpent must be a non-negative number.',
      );
    }
    nextActualMinutes = Math.round(progress.actualMinutesSpent);
  }

  let nextConfidence = existingItem.confidenceScore;
  if (progress.confidenceScore !== undefined) {
    if (
      progress.confidenceScore !== null &&
      (typeof progress.confidenceScore !== 'number' ||
        !Number.isFinite(progress.confidenceScore) ||
        progress.confidenceScore < 0 ||
        progress.confidenceScore > 100)
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'confidenceScore must be null or a number between 0 and 100.',
      );
    }
    nextConfidence =
      progress.confidenceScore === null
        ? null
        : Math.round(progress.confidenceScore * 100) / 100;
  }

  let nextMasteryPercent = instance.masteryPercent;
  if (progress.masteryPercent !== undefined) {
    if (
      typeof progress.masteryPercent !== 'number' ||
      !Number.isFinite(progress.masteryPercent) ||
      progress.masteryPercent < 0 ||
      progress.masteryPercent > 100
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'masteryPercent must be a number between 0 and 100.',
      );
    }
    nextMasteryPercent = clampPercent(progress.masteryPercent);
  }

  const updatedItem: ScheduleActivityItem = {
    ...existingItem,
    status: progress.status,
    completionPercent: nextCompletionPercent,
    actualMinutesSpent: nextActualMinutes,
    confidenceScore: nextConfidence,
    ...(progress.notes !== undefined
      ? progress.notes.trim()
        ? { notes: progress.notes.trim() }
        : {}
      : existingItem.notes
        ? { notes: existingItem.notes }
        : {}),
    customizedByLearner: true,
  };

  const updatedItems = [...instance.items];
  updatedItems[targetIndex] = updatedItem;

  const savedInstance = await repository.savePersonalPlanInstance({
    ...instance,
    items: updatedItems,
    masteryPercent: nextMasteryPercent,
    updatedAt: new Date().toISOString(),
  });

  const savedItem = savedInstance.items[targetIndex] ?? updatedItem;

  return {
    instance: savedInstance,
    item: savedItem,
    progressCoveragePercent: computeProgressCoveragePercent(savedInstance.items),
  };
}

export const LearningPlannerService = {
  createStudyPlanSource,
  getStudyPlanSource,
  listStudyPlanSources,
  publishNewSourceVersion,
  adoptStudyPlan,
  createPersonalPlanInstance,
  getPersonalPlanInstance,
  listPersonalPlanInstances,
  applySourcePlanUpdate,
  upsertScheduleItem,
  recordScheduleProgress,
  computeProgressCoveragePercent,
} as const;
