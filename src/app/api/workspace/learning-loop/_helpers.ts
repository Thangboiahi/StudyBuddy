import 'server-only';
import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { extractActiveTenantIds } from '@/app/api/workspace/question-bank/_helpers';
import { AdaptivePlanningRepositoryError } from '@/server/adaptive-planning/types';
import {
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import {
  AssessmentRepositoryError,
  type TestMonetizationKind,
  type TestVisibility,
} from '@/server/assessments/types';
import type { WorkspaceSession } from '@/server/auth/types';
import { getActiveEvaluationRepository } from '@/server/evaluation/evaluation-service';
import { EvaluationRepositoryError } from '@/server/evaluation/types';
import type { AttemptMode } from '@/server/exam-delivery/types';
import { getActiveLearningLoopRepository } from '@/server/learning-loop/learning-loop-service';
import { LearningLoopRepositoryError } from '@/server/learning-loop/types';
import { getActivePlannerRepository } from '@/server/learning-planner/planner-service';
import {
  LearningPlannerRepositoryError,
  type ScheduleItemStatus,
} from '@/server/learning-planner/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export interface LearningLoopScheduleItemPicker {
  readonly id: string;
  readonly title: string;
  readonly topicId: string | null;
  readonly scheduledDate: string;
  readonly status: ScheduleItemStatus;
}

export interface LearningLoopPlanInstancePicker {
  readonly id: string;
  readonly title: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly items: readonly LearningLoopScheduleItemPicker[];
}

export interface LearningLoopAccessibleTestPicker {
  readonly testId: string;
  readonly snapshotId: string;
  readonly title: string;
  readonly versionNumber: number;
  readonly visibility: TestVisibility;
  readonly monetizationKind: TestMonetizationKind;
}

export interface LearningLoopReleasedEvaluationPicker {
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly testTitle: string;
  readonly mode: AttemptMode;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly scorePercent: number;
  readonly releasedAt: string;
  readonly alreadySynced: boolean;
}

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function isPersistenceNotConfiguredError(error: unknown): boolean {
  if (
    error instanceof LearningLoopRepositoryError ||
    error instanceof LearningPlannerRepositoryError ||
    error instanceof AdaptivePlanningRepositoryError ||
    error instanceof EvaluationRepositoryError ||
    error instanceof AssessmentRepositoryError
  ) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export function mapLearningLoopErrorToResponse(error: unknown): NextResponse {
  if (error instanceof LearningLoopRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Learning loop persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (error.code === 'FORBIDDEN') {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: error.message,
          },
        },
        403,
      );
    }

    if (error.code === 'NOT_FOUND') {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested learning loop resource was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'EVALUATION_NOT_RELEASED') {
      return noStoreJson(
        {
          error: {
            code: 'EVALUATION_NOT_RELEASED',
            message: error.message,
          },
        },
        409,
      );
    }

    if (error.code === 'VALIDATION_ERROR') {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  if (error instanceof LearningPlannerRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Learning planner persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (error.code === 'PLAN_ACCESS_DENIED') {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have access to this learning plan resource.',
          },
        },
        403,
      );
    }

    if (
      error.code === 'PLAN_NOT_FOUND' ||
      error.code === 'INSTANCE_NOT_FOUND' ||
      error.code === 'ITEM_NOT_FOUND'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested learning plan or schedule item was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'INVALID_PLANNER_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  if (error instanceof AdaptivePlanningRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Adaptive planning persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (error.code === 'PLANNING_ACCESS_DENIED') {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied to adaptive planning resource.',
          },
        },
        403,
      );
    }

    if (
      error.code === 'ENTRY_NOT_FOUND' ||
      error.code === 'PROPOSAL_NOT_FOUND'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested adaptive planning record was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'INVALID_PLANNING_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  if (error instanceof EvaluationRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Evaluation persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (
      error.code === 'FORBIDDEN' ||
      error.code === 'RANKING_VISIBILITY_DENIED'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: error.message,
          },
        },
        403,
      );
    }

    if (error.code === 'NOT_FOUND') {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested evaluation record was not found.',
          },
        },
        404,
      );
    }

    if (
      error.code === 'ATTEMPT_NOT_SUBMITTED' ||
      error.code === 'REVIEW_REQUIRED'
    ) {
      return noStoreJson(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        409,
      );
    }

    if (error.code === 'VALIDATION_ERROR') {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  if (error instanceof AssessmentRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Assessment persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (error.code === 'ASSESSMENT_ACCESS_DENIED') {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied to assessment resource.',
          },
        },
        403,
      );
    }

    if (
      error.code === 'TEST_NOT_FOUND' ||
      error.code === 'SNAPSHOT_NOT_FOUND'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested assessment or published snapshot was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'INVALID_ASSESSMENT_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          'An unexpected error occurred while processing the Learning Loop request.',
      },
    },
    500,
  );
}

/**
 * Loads server-side picker summaries for `/app/progress`:
 * - Owned `PersonalPlanInstance` summaries (strictly scoped to `session.userId`).
 * - Published tests accessible under `checkTestAccessWithEntitlement` (ADR-0009).
 * - Released evaluations owned by `session.userId` ONLY (zero pre-release leakage).
 */
export async function loadLearningLoopPickerData(
  session: WorkspaceSession,
): Promise<{
  readonly planInstances: LearningLoopPlanInstancePicker[];
  readonly accessibleTests: LearningLoopAccessibleTestPicker[];
  readonly releasedEvaluations: LearningLoopReleasedEvaluationPicker[];
}> {
  const plannerRepo = getActivePlannerRepository();
  const assessmentRepo = getActiveAssessmentRepository();
  const evaluationRepo = getActiveEvaluationRepository();
  const learningLoopRepo = getActiveLearningLoopRepository();

  const instances = await plannerRepo.listPersonalPlanInstancesByOwner(
    session.userId,
  );
  const planInstances: LearningLoopPlanInstancePicker[] = instances.map(
    (instance) => ({
      id: instance.id,
      title: instance.title,
      startDate: instance.startDate,
      endDate: instance.endDate,
      items: instance.items.map((item) => ({
        id: item.id,
        title: item.title,
        topicId: item.topicId ?? null,
        scheduledDate: item.scheduledDate,
        status: item.status,
      })),
    }),
  );

  const accessibleTests: LearningLoopAccessibleTestPicker[] = [];
  const testTitleById = new Map<string, string>();

  if (assessmentRepo.isConfigured()) {
    const activeTenantIds = extractActiveTenantIds(session);
    const ownTests = await assessmentRepo.listTests({
      ownerUserId: session.userId,
    });
    const publicTests = await assessmentRepo.listTests({
      visibility: 'public_discoverable',
    });
    const tenantTests = await Promise.all(
      activeTenantIds.map((tenantId) =>
        assessmentRepo.listTests({
          workspaceScope: 'institution',
          tenantId,
        }),
      ),
    );

    const uniqueById = new Map<string, (typeof ownTests)[number]>();
    for (const test of [...ownTests, ...publicTests, ...tenantTests.flat()]) {
      testTitleById.set(test.id, test.title);
      if (test.latestPublishedSnapshotId) {
        uniqueById.set(test.id, test);
      }
    }

    for (const test of uniqueById.values()) {
      const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(
        test.id,
      );
      const latestSnapshot =
        snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
      if (!latestSnapshot) {
        continue;
      }

      const access = await checkTestAccessWithEntitlement({
        principalUserId: session.userId,
        testId: latestSnapshot.testId,
        action: 'read',
        tenantId: session.activeTenantId,
        testOverride: latestSnapshot,
      });

      if (access.allowed) {
        accessibleTests.push({
          testId: latestSnapshot.testId,
          snapshotId: latestSnapshot.id,
          title: latestSnapshot.title,
          versionNumber: latestSnapshot.versionNumber,
          visibility: latestSnapshot.visibility,
          monetizationKind: latestSnapshot.monetizationKind,
        });
      }
    }

    accessibleTests.sort((a, b) => a.title.localeCompare(b.title));
  }

  const syncedEvaluationIds = new Set<string>();
  if (learningLoopRepo.isConfigured()) {
    const masteryRecords = await learningLoopRepo.listTopicMasteryByOwner(
      session.userId,
    );
    for (const rec of masteryRecords) {
      for (const evalId of rec.syncedEvaluationIds) {
        syncedEvaluationIds.add(evalId);
      }
    }
  }

  const releasedEvaluations: LearningLoopReleasedEvaluationPicker[] = [];
  if (evaluationRepo.isConfigured()) {
    const allEvaluations = await evaluationRepo.listEvaluations({
      ownerUserId: session.userId,
    });
    // Strictly filter to released evaluations only (zero pre-release leakage).
    const released = allEvaluations.filter(
      (ev) => ev.releaseStatus === 'released',
    );

    for (const ev of released) {
      let resolvedTitle = testTitleById.get(ev.testId);
      if (!resolvedTitle && assessmentRepo.isConfigured()) {
        const snapshot = await assessmentRepo.getPublishedSnapshotById(
          ev.publishedSnapshotId,
        );
        resolvedTitle = snapshot?.title ?? ev.testId;
      }
      const scorePercent =
        ev.totalMaxMarks > 0
          ? Math.round((ev.totalObtainedMarks / ev.totalMaxMarks) * 10000) / 100
          : 0;

      releasedEvaluations.push({
        evaluationId: ev.id,
        attemptId: ev.attemptId,
        testId: ev.testId,
        testTitle: resolvedTitle ?? ev.testId,
        mode: ev.mode,
        totalObtainedMarks: ev.totalObtainedMarks,
        totalMaxMarks: ev.totalMaxMarks,
        scorePercent,
        releasedAt: ev.releasedAt ?? ev.updatedAt,
        alreadySynced: syncedEvaluationIds.has(ev.id),
      });
    }

    releasedEvaluations.sort((a, b) =>
      b.releasedAt.localeCompare(a.releasedAt),
    );
  }

  return {
    planInstances,
    accessibleTests,
    releasedEvaluations,
  };
}
