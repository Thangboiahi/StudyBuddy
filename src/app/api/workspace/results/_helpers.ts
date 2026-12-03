import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { extractActiveTenantIds } from '@/app/api/workspace/question-bank/_helpers';
import {
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import {
  AssessmentRepositoryError,
  type PublishedTestSnapshot,
  type RankingVisibility,
  type ResultReleasePolicy,
  type TestScope,
} from '@/server/assessments/types';
import type { WorkspaceSession } from '@/server/auth/types';
import {
  getActiveEvaluationRepository,
  getCandidateResultView,
} from '@/server/evaluation/evaluation-service';
import {
  EvaluationRepositoryError,
  type AttemptEvaluationRecord,
  type CandidateResultView,
  type EvaluationActorContext,
} from '@/server/evaluation/types';
import { listAttemptsForUser } from '@/server/exam-delivery/exam-delivery-service';
import {
  ExamDeliveryRepositoryError,
  type AttemptMode,
  type AttemptStatus,
} from '@/server/exam-delivery/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export interface SubmittedAttemptSummary {
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: AttemptMode;
  readonly status: AttemptStatus;
  readonly attemptNumber: number;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly startedAt: string | null;
  readonly submittedAt: string | null;
  readonly hasEvaluation: boolean;
}

export interface ResultsTestSummary {
  readonly testId: string;
  readonly snapshotId: string;
  readonly title: string;
  readonly versionNumber: number;
  readonly workspaceScope: TestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly rankingVisibility: RankingVisibility;
  readonly resultReleasePolicy: ResultReleasePolicy;
  readonly isOwnedByCurrentUser: boolean;
  readonly sections: Array<{
    readonly id: string;
    readonly title: string;
  }>;
}

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function buildEvaluationActorContext(
  session: WorkspaceSession,
): EvaluationActorContext {
  return {
    userId: session.userId,
    tenantIds: extractActiveTenantIds(session),
  };
}

export function isAuthorizedExaminerForSnapshot(
  session: WorkspaceSession,
  snapshot: PublishedTestSnapshot | null,
): boolean {
  if (!snapshot) {
    return false;
  }
  if (snapshot.ownerUserId === session.userId) {
    return true;
  }
  if (snapshot.workspaceScope === 'institution' && snapshot.tenantId) {
    const activeTenantIds = extractActiveTenantIds(session);
    return activeTenantIds.includes(snapshot.tenantId);
  }
  return false;
}

/**
 * Strips restricted score/question details when returning an evaluation response
 * to a candidate before release. Examiners/owners and released evaluations receive
 * the full AttemptEvaluationRecord.
 */
export function sanitizeEvaluationForCaller(
  evaluation: AttemptEvaluationRecord,
  isExaminerOrOwner: boolean,
): AttemptEvaluationRecord | Record<string, unknown> {
  if (evaluation.releaseStatus === 'released' || isExaminerOrOwner) {
    return evaluation;
  }

  return {
    id: evaluation.id,
    schemaVersion: evaluation.schemaVersion,
    workspaceScope: evaluation.workspaceScope,
    ownerUserId: evaluation.ownerUserId,
    tenantId: evaluation.tenantId,
    attemptId: evaluation.attemptId,
    testId: evaluation.testId,
    publishedSnapshotId: evaluation.publishedSnapshotId,
    snapshotVersionNumber: evaluation.snapshotVersionNumber,
    mode: evaluation.mode,
    isFirstEligibleRankingAttempt: evaluation.isFirstEligibleRankingAttempt,
    mandatoryHumanReview: evaluation.mandatoryHumanReview,
    evaluationStatus: evaluation.evaluationStatus,
    releaseStatus: 'unreleased',
    releasedAt: null,
    totalMaxMarks: evaluation.totalMaxMarks,
    timeSpentSeconds: evaluation.timeSpentSeconds,
    completionPercent: evaluation.completionPercent,
    createdAt: evaluation.createdAt,
    updatedAt: evaluation.updatedAt,
  };
}

export async function listCandidateResultViewsForUser(
  userId: string,
): Promise<CandidateResultView[]> {
  const evaluationRepo = getActiveEvaluationRepository();
  const evaluations = await evaluationRepo.listEvaluations({
    ownerUserId: userId,
  });

  const views = await Promise.all(
    evaluations.map((evaluation) =>
      getCandidateResultView({
        evaluationId: evaluation.id,
        actorUserId: userId,
      }),
    ),
  );

  return views.sort((a, b) =>
    (b.releasedAt ?? b.evaluationId).localeCompare(
      a.releasedAt ?? a.evaluationId,
    ),
  );
}

export async function listSubmittedAttemptsForUser(
  userId: string,
  existingResultViews?: readonly CandidateResultView[],
): Promise<SubmittedAttemptSummary[]> {
  const attempts = await listAttemptsForUser(userId);
  const evaluatedAttemptIds = new Set(
    (existingResultViews ?? []).map((view) => view.attemptId),
  );

  return attempts
    .filter(
      (attempt) =>
        attempt.status === 'submitted' ||
        attempt.status === 'auto_submitted_expired',
    )
    .map((attempt) => ({
      attemptId: attempt.id,
      testId: attempt.testId,
      publishedSnapshotId: attempt.publishedSnapshotId,
      snapshotVersionNumber: attempt.snapshotVersionNumber,
      mode: attempt.mode,
      status: attempt.status,
      attemptNumber: attempt.attemptNumber,
      isFirstEligibleRankingAttempt: attempt.isFirstEligibleRankingAttempt,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      hasEvaluation: evaluatedAttemptIds.has(attempt.id),
    }));
}

export async function listResultsTestSummariesForUser(
  session: WorkspaceSession,
): Promise<{
  readonly ownedTests: ResultsTestSummary[];
  readonly rankableTests: ResultsTestSummary[];
}> {
  const assessmentRepo = getActiveAssessmentRepository();
  const activeTenantIds = extractActiveTenantIds(session);

  const ownTests = await assessmentRepo.listTests({
    ownerUserId: session.userId,
  });
  const publicTests = await assessmentRepo.listTests({
    visibility: 'public_discoverable',
  });
  const tenantTestLists = await Promise.all(
    activeTenantIds.map((tenantId) =>
      assessmentRepo.listTests({
        workspaceScope: 'institution',
        tenantId,
      }),
    ),
  );

  const uniqueTestsById = new Map<string, (typeof ownTests)[number]>();
  for (const test of [...ownTests, ...publicTests, ...tenantTestLists.flat()]) {
    if (test.latestPublishedSnapshotId) {
      uniqueTestsById.set(test.id, test);
    }
  }

  const ownedTests: ResultsTestSummary[] = [];
  const rankableTests: ResultsTestSummary[] = [];

  for (const test of uniqueTestsById.values()) {
    const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(
      test.id,
    );
    const latestSnapshot =
      snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
    if (!latestSnapshot) {
      continue;
    }

    const isExaminer = isAuthorizedExaminerForSnapshot(session, latestSnapshot);
    const summary: ResultsTestSummary = {
      testId: latestSnapshot.testId,
      snapshotId: latestSnapshot.id,
      title: latestSnapshot.title,
      versionNumber: latestSnapshot.versionNumber,
      workspaceScope: latestSnapshot.workspaceScope,
      ownerUserId: latestSnapshot.ownerUserId,
      tenantId: latestSnapshot.tenantId,
      rankingVisibility: latestSnapshot.rankingVisibility,
      resultReleasePolicy: latestSnapshot.resultReleasePolicy,
      isOwnedByCurrentUser: isExaminer,
      sections: latestSnapshot.sections.map((section) => ({
        id: section.id,
        title: section.title,
      })),
    };

    if (isExaminer) {
      ownedTests.push(summary);
      rankableTests.push(summary);
      continue;
    }

    const access = await checkTestAccessWithEntitlement({
      principalUserId: session.userId,
      testId: latestSnapshot.testId,
      action: 'read',
      tenantId: latestSnapshot.tenantId,
      testOverride: latestSnapshot,
    });
    if (access.allowed) {
      rankableTests.push(summary);
    }
  }

  ownedTests.sort((a, b) => a.title.localeCompare(b.title));
  rankableTests.sort((a, b) => a.title.localeCompare(b.title));

  return { ownedTests, rankableTests };
}

export function mapEvaluationErrorToResponse(error: unknown): NextResponse {
  if (error instanceof EvaluationRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Evaluation and results persistence is not configured in this environment.',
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
            code: error.code,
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
            code: 'RESOURCE_NOT_FOUND',
            message: 'Requested evaluation, attempt, or test was not found.',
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

  if (error instanceof ExamDeliveryRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Examination delivery persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (error.code === 'NOT_FOUND') {
      return noStoreJson(
        {
          error: {
            code: 'RESOURCE_NOT_FOUND',
            message: 'Requested evaluation, attempt, or test was not found.',
          },
        },
        404,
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

    if (
      error.code === 'ATTEMPT_EXPIRED' ||
      error.code === 'MAX_ATTEMPTS_REACHED' ||
      error.code === 'LOBBY_COUNTDOWN_ACTIVE' ||
      error.code === 'SECTION_LOCKED'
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

    if (
      error.code === 'TEST_NOT_FOUND' ||
      error.code === 'SNAPSHOT_NOT_FOUND' ||
      error.code === 'ASSESSMENT_ACCESS_DENIED'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'RESOURCE_NOT_FOUND',
            message: 'Requested evaluation, attempt, or test was not found.',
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
          'An unexpected error occurred while processing the Evaluation & Results request.',
      },
    },
    500,
  );
}
