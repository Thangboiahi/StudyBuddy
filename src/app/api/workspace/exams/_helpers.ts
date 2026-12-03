import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { extractActiveTenantIds } from '@/app/api/workspace/question-bank/_helpers';
import {
  buildCandidateSafePreview,
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import {
  AssessmentRepositoryError,
  type CandidateSafeTestPreview,
  type PublishedTestSnapshot,
  type TestMonetizationKind,
  type TestScope,
  type TestVisibility,
} from '@/server/assessments/types';
import type { WorkspaceSession } from '@/server/auth/types';
import {
  ExamDeliveryRepositoryError,
  type ExamDeliveryActorContext,
} from '@/server/exam-delivery/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export interface AccessiblePublishedTestSummary {
  readonly snapshotId: string;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly workspaceScope: TestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly visibility: TestVisibility;
  readonly monetizationKind: TestMonetizationKind;
  readonly candidatePreview: CandidateSafeTestPreview;
}

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function buildExamDeliveryActorContext(
  session: WorkspaceSession,
): ExamDeliveryActorContext {
  return {
    userId: session.userId,
    tenantIds: extractActiveTenantIds(session),
  };
}

export function toAccessiblePublishedTestSummary(
  snapshot: PublishedTestSnapshot,
): AccessiblePublishedTestSummary {
  return {
    snapshotId: snapshot.id,
    testId: snapshot.testId,
    versionNumber: snapshot.versionNumber,
    publishedAt: snapshot.publishedAt,
    workspaceScope: snapshot.workspaceScope,
    ownerUserId: snapshot.ownerUserId,
    tenantId: snapshot.tenantId,
    visibility: snapshot.visibility,
    monetizationKind: snapshot.monetizationKind,
    candidatePreview: buildCandidateSafePreview(snapshot),
  };
}

export async function listAccessiblePublishedSnapshotsForUser(
  session: WorkspaceSession,
): Promise<AccessiblePublishedTestSummary[]> {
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

  const summaries: AccessiblePublishedTestSummary[] = [];
  for (const test of uniqueTestsById.values()) {
    const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(
      test.id,
    );
    const latestSnapshot = snapshots[0];
    if (!latestSnapshot) {
      continue;
    }

    const access = await checkTestAccessWithEntitlement({
      principalUserId: session.userId,
      testId: latestSnapshot.testId,
      action: 'attempt',
      tenantId: latestSnapshot.tenantId,
      testOverride: latestSnapshot,
    });

    if (access.allowed) {
      summaries.push(toAccessiblePublishedTestSummary(latestSnapshot));
    }
  }

  return summaries.sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  );
}

export function mapExamDeliveryErrorToResponse(error: unknown): NextResponse {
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
            message:
              'Requested test attempt or published snapshot was not found.',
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
      error.code === 'MAX_ATTEMPTS_REACHED' ||
      error.code === 'LOBBY_COUNTDOWN_ACTIVE' ||
      error.code === 'ATTEMPT_EXPIRED' ||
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
            message:
              'Requested test attempt or published snapshot was not found.',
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
          'An unexpected error occurred while processing the Examination Delivery request.',
      },
    },
    500,
  );
}
