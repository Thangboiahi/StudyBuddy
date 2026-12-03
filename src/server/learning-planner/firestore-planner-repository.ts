import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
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
  type PendingSourceUpdate,
  type PersonalPlanInstance,
  type PlanVisibility,
  type RecurrencePattern,
  type ScheduleActivityItem,
  type ScheduleItemStatus,
  type StudyPlanSource,
  type StudyPlanSourceFilter,
  type StudyPlanSourceItem,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeSourceItems(raw: unknown): StudyPlanSourceItem[] {
  if (!Array.isArray(raw)) return [];
  const items: StudyPlanSourceItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const itemId = asNonEmptyString(entry.itemId, '');
    const title = asNonEmptyString(entry.title, '');
    const scheduledDate = asNonEmptyString(entry.scheduledDate, '');
    if (!itemId || !title || !scheduledDate) continue;
    const recurrence: RecurrencePattern =
      typeof entry.recurrence === 'string' &&
      VALID_RECURRENCE_PATTERNS.has(entry.recurrence as RecurrencePattern)
        ? (entry.recurrence as RecurrencePattern)
        : 'none';
    const durationMinutes =
      typeof entry.durationMinutes === 'number' &&
      Number.isFinite(entry.durationMinutes) &&
      entry.durationMinutes > 0
        ? Math.round(entry.durationMinutes)
        : 30;
    const notes = asNullableString(entry.notes);
    items.push({
      itemId,
      title,
      syllabusId: asNullableString(entry.syllabusId),
      subjectId: asNullableString(entry.subjectId),
      topicId: asNullableString(entry.topicId),
      scheduledDate,
      durationMinutes,
      recurrence,
      ...(notes ? { notes } : {}),
    });
  }
  return items;
}

function normalizeScheduleActivityItems(raw: unknown): ScheduleActivityItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ScheduleActivityItem[] = [];
  raw.forEach((entry, idx) => {
    if (!isRecord(entry)) return;
    const itemId = asNonEmptyString(entry.itemId, '');
    const title = asNonEmptyString(entry.title, '');
    const scheduledDate = asNonEmptyString(entry.scheduledDate, '');
    if (!itemId || !title || !scheduledDate) return;
    const recurrence: RecurrencePattern =
      typeof entry.recurrence === 'string' &&
      VALID_RECURRENCE_PATTERNS.has(entry.recurrence as RecurrencePattern)
        ? (entry.recurrence as RecurrencePattern)
        : 'none';
    const status: ScheduleItemStatus =
      typeof entry.status === 'string' &&
      VALID_SCHEDULE_ITEM_STATUSES.has(entry.status as ScheduleItemStatus)
        ? (entry.status as ScheduleItemStatus)
        : 'not_started';
    const durationMinutes =
      typeof entry.durationMinutes === 'number' &&
      Number.isFinite(entry.durationMinutes) &&
      entry.durationMinutes > 0
        ? Math.round(entry.durationMinutes)
        : 30;
    const completionPercent =
      typeof entry.completionPercent === 'number'
        ? clampPercent(entry.completionPercent)
        : 0;
    const actualMinutesSpent =
      typeof entry.actualMinutesSpent === 'number' &&
      Number.isFinite(entry.actualMinutesSpent) &&
      entry.actualMinutesSpent >= 0
        ? Math.round(entry.actualMinutesSpent)
        : 0;
    const confidenceScore =
      typeof entry.confidenceScore === 'number' &&
      Number.isFinite(entry.confidenceScore) &&
      entry.confidenceScore >= 0 &&
      entry.confidenceScore <= 100
        ? Math.round(entry.confidenceScore * 100) / 100
        : null;
    const notes = asNullableString(entry.notes);

    items.push({
      id: asNonEmptyString(entry.id, `act-${idx + 1}`),
      itemId,
      title,
      syllabusId: asNullableString(entry.syllabusId),
      subjectId: asNullableString(entry.subjectId),
      topicId: asNullableString(entry.topicId),
      scheduledDate,
      durationMinutes,
      recurrence,
      status,
      completionPercent,
      actualMinutesSpent,
      confidenceScore,
      ...(notes ? { notes } : {}),
      ...(entry.customizedByLearner === true ? { customizedByLearner: true } : {}),
    });
  });
  return items;
}

function normalizeStudyPlanSource(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): StudyPlanSource | null {
  const title = asNonEmptyString(data.title, '');
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const objective = asNonEmptyString(data.objective, '');
  if (!title || !ownerUserId || !objective) return null;

  const workspaceScope =
    data.workspaceScope === 'institution' || data.workspaceScope === 'public'
      ? data.workspaceScope
      : 'personal';

  const visibility: PlanVisibility =
    typeof data.visibility === 'string' &&
    VALID_PLAN_VISIBILITIES.has(data.visibility as PlanVisibility)
      ? (data.visibility as PlanVisibility)
      : 'private';

  const versionNumber =
    typeof data.versionNumber === 'number' &&
    Number.isFinite(data.versionNumber) &&
    data.versionNumber >= 1
      ? Math.round(data.versionNumber)
      : 1;

  const dailyTargetMinutes =
    typeof data.dailyTargetMinutes === 'number' &&
    Number.isFinite(data.dailyTargetMinutes) &&
    data.dailyTargetMinutes > 0
      ? Math.round(data.dailyTargetMinutes)
      : 45;

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    title,
    description: typeof data.description === 'string' ? data.description : '',
    objective,
    syllabusId: asNullableString(data.syllabusId),
    visibility,
    versionNumber,
    changeSummary: asNonEmptyString(
      data.changeSummary,
      'Initial study plan version.',
    ),
    startDate: asNonEmptyString(data.startDate, nowIso.slice(0, 10)),
    endDate: asNonEmptyString(data.endDate, nowIso.slice(0, 10)),
    dailyTargetMinutes,
    sourceItems: normalizeSourceItems(data.sourceItems),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizePendingUpdate(raw: unknown): PendingSourceUpdate | null {
  if (!isRecord(raw)) return null;
  const newVersionNumber =
    typeof raw.newVersionNumber === 'number' &&
    Number.isFinite(raw.newVersionNumber)
      ? Math.round(raw.newVersionNumber)
      : null;
  const changeSummary = asNonEmptyString(raw.changeSummary, '');
  const detectedAt = asNonEmptyString(raw.detectedAt, '');
  if (!newVersionNumber || !changeSummary || !detectedAt) return null;
  return { newVersionNumber, changeSummary, detectedAt };
}

function normalizePersonalPlanInstance(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): PersonalPlanInstance | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const title = asNonEmptyString(data.title, '');
  const objective = asNonEmptyString(data.objective, '');
  if (!ownerUserId || !title || !objective) return null;

  const sourceVersionNumber =
    typeof data.sourceVersionNumber === 'number' &&
    Number.isFinite(data.sourceVersionNumber)
      ? Math.round(data.sourceVersionNumber)
      : null;

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    sourcePlanId: asNullableString(data.sourcePlanId),
    sourceVersionNumber,
    pendingSourceUpdate: normalizePendingUpdate(data.pendingSourceUpdate),
    title,
    objective,
    startDate: asNonEmptyString(data.startDate, nowIso.slice(0, 10)),
    endDate: asNonEmptyString(data.endDate, nowIso.slice(0, 10)),
    items: normalizeScheduleActivityItems(data.items),
    masteryPercent:
      typeof data.masteryPercent === 'number'
        ? clampPercent(data.masteryPercent)
        : 0,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestorePlannerRepository implements LearningPlannerRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new LearningPlannerRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Learning planner persistence is not configured.',
      );
    }

    let app: App | undefined = getApps().find(
      (candidate) => candidate.name === FIREBASE_ADMIN_APP_NAME,
    );

    if (!app) {
      app = initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_ADMIN_APP_NAME,
      );
    }

    return getFirestore(app);
  }

  async createStudyPlanSource(
    input: CreateStudyPlanSourceInput,
  ): Promise<StudyPlanSource> {
    const db = this.getFirestoreOrThrow();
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

    const visibility = input.visibility ?? 'private';
    if (!VALID_PLAN_VISIBILITIES.has(visibility)) {
      throw new LearningPlannerRepositoryError(
        'INVALID_PLANNER_INPUT',
        'Invalid study plan visibility.',
      );
    }

    const docRef = input.id
      ? db.collection('studyPlans').doc(assertValidPlannerId(input.id, 'planId'))
      : db.collection('studyPlans').doc();
    const nowIso = new Date().toISOString();

    const plan: StudyPlanSource = {
      id: docRef.id,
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
      sourceItems: (input.sourceItems ?? []).map((item, idx) =>
        normalizeSourceItemInput(item, idx),
      ),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(plan);
      return JSON.parse(JSON.stringify(plan)) as StudyPlanSource;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to create study plan "${docRef.id}".`,
      );
    }
  }

  async getStudyPlanSourceById(planId: string): Promise<StudyPlanSource | null> {
    const safeId = assertValidPlannerId(planId, 'planId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('studyPlans').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeStudyPlanSource(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to retrieve study plan "${safeId}".`,
      );
    }
  }

  async listStudyPlanSources(
    filter?: StudyPlanSourceFilter,
  ): Promise<StudyPlanSource[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('studyPlans');
      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }
      if (filter?.workspaceScope !== undefined) {
        query = query.where('workspaceScope', '==', filter.workspaceScope);
      }
      if (filter?.visibility !== undefined) {
        query = query.where('visibility', '==', filter.visibility);
      }
      if (filter?.syllabusId !== undefined) {
        query = query.where('syllabusId', '==', filter.syllabusId);
      }

      const snapshot = await query.get();
      const plans: StudyPlanSource[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeStudyPlanSource(doc.id, data, nowIso);
          if (item) plans.push(item);
        }
      }
      return plans;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        'Failed to query study plans.',
      );
    }
  }

  async updateStudyPlanSource(plan: StudyPlanSource): Promise<StudyPlanSource> {
    const safeId = assertValidPlannerId(plan.id, 'planId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('studyPlans').doc(safeId);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new LearningPlannerRepositoryError(
          'PLAN_NOT_FOUND',
          `Study plan "${safeId}" not found.`,
        );
      }
      await docRef.set(plan);
      return JSON.parse(JSON.stringify(plan)) as StudyPlanSource;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to update study plan "${safeId}".`,
      );
    }
  }

  async createPersonalPlanInstance(
    input: CreatePersonalPlanInstanceInput,
  ): Promise<PersonalPlanInstance> {
    const db = this.getFirestoreOrThrow();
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

    const docRef = input.id
      ? db
          .collection('personalPlanInstances')
          .doc(assertValidPlannerId(input.id, 'instanceId'))
      : db.collection('personalPlanInstances').doc();
    const nowIso = new Date().toISOString();

    const instance: PersonalPlanInstance = {
      id: docRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId,
      sourcePlanId: input.sourcePlanId
        ? assertValidPlannerId(input.sourcePlanId, 'sourcePlanId')
        : null,
      sourceVersionNumber: input.sourceVersionNumber ?? null,
      pendingSourceUpdate: input.pendingSourceUpdate ?? null,
      title,
      objective,
      startDate,
      endDate,
      items: JSON.parse(JSON.stringify(input.items)) as ScheduleActivityItem[],
      masteryPercent: clampPercent(input.masteryPercent ?? 0),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(instance);
      return JSON.parse(JSON.stringify(instance)) as PersonalPlanInstance;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to create personal plan instance "${docRef.id}".`,
      );
    }
  }

  async getPersonalPlanInstanceById(
    instanceId: string,
  ): Promise<PersonalPlanInstance | null> {
    const safeId = assertValidPlannerId(instanceId, 'instanceId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('personalPlanInstances').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizePersonalPlanInstance(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to retrieve personal plan instance "${safeId}".`,
      );
    }
  }

  async listPersonalPlanInstancesByOwner(
    ownerUserId: string,
  ): Promise<PersonalPlanInstance[]> {
    const safeOwner = assertValidPlannerId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('personalPlanInstances')
        .where('ownerUserId', '==', safeOwner)
        .get();
      const instances: PersonalPlanInstance[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizePersonalPlanInstance(doc.id, data, nowIso);
          if (item) instances.push(item);
        }
      }
      return instances;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        'Failed to list personal plan instances.',
      );
    }
  }

  async listPersonalPlanInstancesBySourcePlan(
    sourcePlanId: string,
  ): Promise<PersonalPlanInstance[]> {
    const safeSource = assertValidPlannerId(sourcePlanId, 'sourcePlanId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('personalPlanInstances')
        .where('sourcePlanId', '==', safeSource)
        .get();
      const instances: PersonalPlanInstance[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizePersonalPlanInstance(doc.id, data, nowIso);
          if (item) instances.push(item);
        }
      }
      return instances;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        'Failed to list derived plan instances.',
      );
    }
  }

  async savePersonalPlanInstance(
    instance: PersonalPlanInstance,
  ): Promise<PersonalPlanInstance> {
    const safeId = assertValidPlannerId(instance.id, 'instanceId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('personalPlanInstances').doc(safeId);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new LearningPlannerRepositoryError(
          'INSTANCE_NOT_FOUND',
          `Personal plan instance "${safeId}" not found.`,
        );
      }
      const normalized: PersonalPlanInstance = {
        ...instance,
        schemaVersion: 1,
        workspaceScope: 'personal',
        masteryPercent: clampPercent(instance.masteryPercent),
      };
      await docRef.set(normalized);
      return JSON.parse(JSON.stringify(normalized)) as PersonalPlanInstance;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to save personal plan instance "${safeId}".`,
      );
    }
  }

  async deletePersonalPlanInstance(instanceId: string): Promise<boolean> {
    const safeId = assertValidPlannerId(instanceId, 'instanceId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('personalPlanInstances').doc(safeId);

    try {
      const existing = await docRef.get();
      if (!existing.exists) return false;
      await docRef.delete();
      return true;
    } catch (error) {
      if (error instanceof LearningPlannerRepositoryError) throw error;
      throw new LearningPlannerRepositoryError(
        'PLANNER_STORAGE_ERROR',
        `Failed to delete personal plan instance "${safeId}".`,
      );
    }
  }
}
