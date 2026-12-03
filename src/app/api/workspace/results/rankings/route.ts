import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import {
  computeOfficialRankingBoard,
  getActiveEvaluationRepository,
} from '@/server/evaluation/evaluation-service';
import {
  isAuthorizedExaminerForSnapshot,
  mapEvaluationErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
} from '../_helpers';

const rankingsQuerySchema = z.object({
  testId: z.string().trim().min(1).max(128),
  scope: z
    .enum(['overall', 'sectional', 'institution_batch'])
    .optional()
    .default('overall'),
  sectionId: z.string().trim().min(1).max(128).nullable().optional(),
  tenantId: z.string().trim().min(1).max(128).nullable().optional(),
  minimumParticipantThreshold: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawParams = {
      testId: searchParams.get('testId') ?? '',
      scope: searchParams.get('scope') ?? undefined,
      sectionId: searchParams.get('sectionId') ?? undefined,
      tenantId: searchParams.get('tenantId') ?? undefined,
      minimumParticipantThreshold:
        searchParams.get('minimumParticipantThreshold') ?? undefined,
    };

    const parsed = rankingsQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid rankings query parameters.',
            issues: parsed.error.issues,
          },
        },
        400,
      );
    }

    const { testId, scope, sectionId, tenantId, minimumParticipantThreshold } =
      parsed.data;

    if (scope === 'sectional' && !sectionId) {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message:
              'sectionId query parameter is required when scope is "sectional".',
          },
        },
        400,
      );
    }

    const assessmentRepo = getActiveAssessmentRepository();
    const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(testId);
    const testDraft = await assessmentRepo.getTestById(testId);
    const latestSnapshot =
      snapshots.length > 0 ? (snapshots[snapshots.length - 1] ?? null) : null;

    if (!latestSnapshot && !testDraft) {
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

    const isExaminer = isAuthorizedExaminerForSnapshot(
      auth.session,
      latestSnapshot,
    );
    const isOwner =
      isExaminer || testDraft?.ownerUserId === auth.session.userId;

    if (!isOwner) {
      const access = await checkTestAccessWithEntitlement({
        principalUserId: auth.session.userId,
        testId,
        action: 'read',
        tenantId: latestSnapshot?.tenantId ?? testDraft?.tenantId ?? null,
        testOverride: latestSnapshot ?? undefined,
      });

      if (!access.allowed) {
        const userEvaluations =
          await getActiveEvaluationRepository().listEvaluations({
            testId,
            ownerUserId: auth.session.userId,
          });
        if (userEvaluations.length === 0) {
          return noStoreJson(
            {
              error: {
                code: 'RANKING_ACCESS_DENIED',
                message:
                  'You do not have permission or entitlement to view rankings for this test.',
              },
            },
            403,
          );
        }
      }
    }

    const rankingBoard = await computeOfficialRankingBoard({
      testId,
      actorUserId: auth.session.userId,
      scope,
      sectionId: sectionId ?? null,
      tenantId: tenantId ?? null,
      minimumParticipantThreshold,
    });

    return noStoreJson({ rankingBoard }, 200);
  } catch (error) {
    return mapEvaluationErrorToResponse(error);
  }
}
