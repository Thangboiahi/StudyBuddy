import 'server-only';
import {
  LearningPlannerRepositoryError,
  VALID_PLAN_VISIBILITIES,
  VALID_RECURRENCE_PATTERNS,
  VALID_SCHEDULE_ITEM_STATUSES,
  assertValidDateString,
  assertValidPlannerId,
  clampPercent,
  normalizeSourceItemInput,
  type CreatePersonalPlanInstanceInput,
  type CreateStudyPlanSourceInput,
  type LearningPlannerRepository,
  type PersonalPlanInstance,
  type PlanVisibility,
  type ScheduleActivityItem,
  type StudyPlanSource,
  type StudyPlanSourceFilter,
} from './types';

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function validateVisibility(value?: PlanVisibility): PlanVisibility {
  const visibility = value ?? 'private';
  if (!VALID_PLAN_VISIBILITIES.has(visibility)) {
    throw new LearningPlannerRepositoryError(
      'INVALID_PLANNER_INPUT',
      'Invalid study plan visibility.',
    );
  }
  return visibility;
}

function validateScheduleItems(items: ScheduleActivityItem[]): ScheduleActivityItem[] {
  return items.map((item, idx) => {
    const id = item.id?.trim() ? assertValidPlannerId(item.id, 'id') : `act-${idx + 1}`;
    const itemId = assertValidPlannerId(item.itemId, 'itemId');
    const title = item.title?.trim();
    if (!title || title.length > 160) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Schedule item title must be between 1 and 160 characters.',
      );
    }
    const scheduledDate = assertValidDateString(item.scheduledDate, 'scheduledDate');
    if (
      typeof item.durationMinutes !== 'number' ||
      !Number.isFinite(item.durationMinutes) ||
      item.durationMinutes <= 0 ||
      item.durationMinutes > 1440
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Schedule item durationMinutes must be between 1 and 1440.',
      );
    }
    if (!VALID_RECURRENCE_PATTERNS.has(item.recurrence)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Invalid schedule recurrence pattern.',
      );
    }
    if (!VALID_SCHEDULE_ITEM_STATUSES.has(item.status)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Invalid schedule item status.',
      );
    }
    if (
      typeof item.actualMinutesSpent !== 'number' ||
      !Number.isFinite(item.actualMinutesSpent) ||
      item.actualMinutesSpent < 0
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'actualMinutesSpent must be a non-negative number.',
      );
    }
    if (
      item.confidenceScore !== null &&
      (typeof item.confidenceScore !== 'number' ||
        !Number.isFinite(item.confidenceScore) ||
        item.confidenceScore < 0 ||
        item.confidenceScore > 100)
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'confidenceScore must be null or a number between 0 and 100.',
      );
    }

    return {
      id,
      itemId,
      title,
      syllabusId: item.syllabusId?.trim() || null,
      subjectId: item.subjectId?.trim() || null,
      topicId: item.topicId?.trim() || null,
      scheduledDate,
      durationMinutes: Math.round(item.durationMinutes),
      recurrence: item.recurrence,
      status: item.status,
      completionPercent: clampPercent(item.completionPercent),
      actualMinutesSpent: Math.round(item.actualMinutesSpent),
      confidenceScore:
        item.confidenceScore === null ? null : Math.round(item.confidenceScore * 100) / 100,
      ...(item.notes?.trim() ? { notes: item.notes.trim() } : {}),
      ...(item.customizedByLearner ? { customizedByLearner: true } : {}),
    };
  });
}

export class MemoryPlannerRepository implements LearningPlannerRepository {
  readonly providerName = 'in-memory-learning-planner';

  private sourcePlans: StudyPlanSource[] = [];
  private personalInstances: PersonalPlanInstance[] = [];
  private sourceCounter = 0;
  private instanceCounter = 0;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.sourcePlans = [];
    this.personalInstances = [];
    this.sourceCounter = 0;
    this.instanceCounter = 0;
  }

  async createStudyPlanSource(
    input: CreateStudyPlanSourceInput,
  ): Promise<StudyPlanSource> {
    const ownerUserId = assertValidPlannerId(input.ownerUserId, 'ownerUserId');
    const title = input.title?.trim();
    const objective = input.objective?.trim();
    if (!title || title.length > 160) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Study plan title must be between 1 and 160 characters.',
      );
    }
    if (!objective || objective.length > 400) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Study plan objective must be between 1 and 400 characters.',
      );
    }

    const workspaceScope = input.workspaceScope ?? 'personal';
    const tenantId = input.tenantId?.trim() || null;
    if (workspaceScope === 'institution' && !tenantId) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'tenantId is required for institution-scoped study plans.',
      );
    }
    if (workspaceScope === 'personal' && tenantId !== null) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Personal study plans must not carry an institutional tenantId.',
      );
    }

    const startDate = assertValidDateString(input.startDate, 'startDate');
    const endDate = assertValidDateString(input.endDate, 'endDate');
    if (Date.parse(endDate) < Date.parse(startDate)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Study plan endDate cannot precede startDate.',
      );
    }

    if (
      typeof input.dailyTargetMinutes !== 'number' ||
      !Number.isFinite(input.dailyTargetMinutes) ||
      input.dailyTargetMinutes <= 0 ||
      input.dailyTargetMinutes > 1440
    ) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'dailyTargetMinutes must be between 1 and 1440.',
      );
    }

    const visibility = validateVisibility(input.visibility);
    const id = input.id
      ? assertValidPlannerId(input.id, 'planId')
      : `plan-${++this.sourceCounter}`;
    if (this.sourcePlans.some((p) => p.id === id)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        `Study plan "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const sourceItems = (input.sourceItems ?? []).map((item, idx) =>
      normalizeSourceItemInput(item, idx),
    );

    const plan: StudyPlanSource = {
      id,
      schemaVersion: 1,
      workspaceScope,
      ownerUserId,
      tenantId,
      title,
      description: input.description?.trim() ?? '',
      objective,
      syllabusId: input.syllabusId?.trim() || null,
      visibility,
      versionNumber: 1,
      changeSummary: input.changeSummary?.trim() || 'Initial study plan version.',
      startDate,
      endDate,
      dailyTargetMinutes: Math.round(input.dailyTargetMinutes),
      sourceItems,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.sourcePlans.push(plan);
    return cloneValue(plan);
  }

  async getStudyPlanSourceById(planId: string): Promise<StudyPlanSource | null> {
    const safeId = assertValidPlannerId(planId, 'planId');
    const match = this.sourcePlans.find((p) => p.id === safeId);
    return match ? cloneValue(match) : null;
  }

  async listStudyPlanSources(
    filter?: StudyPlanSourceFilter,
  ): Promise<StudyPlanSource[]> {
    return this.sourcePlans
      .filter((plan) => {
        if (filter?.ownerUserId !== undefined && plan.ownerUserId !== filter.ownerUserId) {
          return false;
        }
        if (filter?.tenantId !== undefined && plan.tenantId !== filter.tenantId) {
          return false;
        }
        if (
          filter?.workspaceScope !== undefined &&
          plan.workspaceScope !== filter.workspaceScope
        ) {
          return false;
        }
        if (filter?.visibility !== undefined && plan.visibility !== filter.visibility) {
          return false;
        }
        if (filter?.syllabusId !== undefined && plan.syllabusId !== filter.syllabusId) {
          return false;
        }
        return true;
      })
      .map((plan) => cloneValue(plan));
  }

  async updateStudyPlanSource(plan: StudyPlanSource): Promise<StudyPlanSource> {
    const safeId = assertValidPlannerId(plan.id, 'planId');
    const index = this.sourcePlans.findIndex((p) => p.id === safeId);
    if (index === -1) {
      throw new LearningPlannerRepositoryError(
        'PLAN_NOT_FOUND',
        `Study plan "${safeId}" not found.`,
      );
    }

    const stored = cloneValue(plan);
    this.sourcePlans[index] = stored;
    return cloneValue(stored);
  }

  async createPersonalPlanInstance(
    input: CreatePersonalPlanInstanceInput,
  ): Promise<PersonalPlanInstance> {
    const ownerUserId = assertValidPlannerId(input.ownerUserId, 'ownerUserId');
    const title = input.title?.trim();
    const objective = input.objective?.trim();
    if (!title || title.length > 160) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Personal plan title must be between 1 and 160 characters.',
      );
    }
    if (!objective || objective.length > 400) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Personal plan objective must be between 1 and 400 characters.',
      );
    }

    const startDate = assertValidDateString(input.startDate, 'startDate');
    const endDate = assertValidDateString(input.endDate, 'endDate');
    if (Date.parse(endDate) < Date.parse(startDate)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Personal plan endDate cannot precede startDate.',
      );
    }

    const id = input.id
      ? assertValidPlannerId(input.id, 'instanceId')
      : `pplan-${++this.instanceCounter}`;
    if (this.personalInstances.some((inst) => inst.id === id)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        `Personal plan instance "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const instance: PersonalPlanInstance = {
      id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId,
      sourcePlanId: input.sourcePlanId ? assertValidPlannerId(input.sourcePlanId, 'sourcePlanId') : null,
      sourceVersionNumber: input.sourceVersionNumber ?? null,
      pendingSourceUpdate: input.pendingSourceUpdate ? cloneValue(input.pendingSourceUpdate) : null,
      title,
      objective,
      startDate,
      endDate,
      items: validateScheduleItems(input.items),
      masteryPercent: clampPercent(input.masteryPercent ?? 0),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.personalInstances.push(instance);
    return cloneValue(instance);
  }

  async getPersonalPlanInstanceById(
    instanceId: string,
  ): Promise<PersonalPlanInstance | null> {
    const safeId = assertValidPlannerId(instanceId, 'instanceId');
    const match = this.personalInstances.find((inst) => inst.id === safeId);
    return match ? cloneValue(match) : null;
  }

  async listPersonalPlanInstancesByOwner(
    ownerUserId: string,
  ): Promise<PersonalPlanInstance[]> {
    const safeOwner = assertValidPlannerId(ownerUserId, 'ownerUserId');
    return this.personalInstances
      .filter((inst) => inst.ownerUserId === safeOwner)
      .map((inst) => cloneValue(inst));
  }

  async listPersonalPlanInstancesBySourcePlan(
    sourcePlanId: string,
  ): Promise<PersonalPlanInstance[]> {
    const safeSourceId = assertValidPlannerId(sourcePlanId, 'sourcePlanId');
    return this.personalInstances
      .filter((inst) => inst.sourcePlanId === safeSourceId)
      .map((inst) => cloneValue(inst));
  }

  async savePersonalPlanInstance(
    instance: PersonalPlanInstance,
  ): Promise<PersonalPlanInstance> {
    const safeId = assertValidPlannerId(instance.id, 'instanceId');
    const index = this.personalInstances.findIndex((inst) => inst.id === safeId);
    if (index === -1) {
      throw new LearningPlannerRepositoryError(
        'INSTANCE_NOT_FOUND',
        `Personal plan instance "${safeId}" not found.`,
      );
    }

    const sanitized: PersonalPlanInstance = {
      ...cloneValue(instance),
      schemaVersion: 1,
      workspaceScope: 'personal',
      items: validateScheduleItems(instance.items),
      masteryPercent: clampPercent(instance.masteryPercent),
    };

    this.personalInstances[index] = sanitized;
    return cloneValue(sanitized);
  }

  async deletePersonalPlanInstance(instanceId: string): Promise<boolean> {
    const safeId = assertValidPlannerId(instanceId, 'instanceId');
    const index = this.personalInstances.findIndex((inst) => inst.id === safeId);
    if (index === -1) return false;
    this.personalInstances.splice(index, 1);
    return true;
  }
}
