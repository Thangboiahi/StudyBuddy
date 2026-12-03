import type { NextRequest } from 'next/server';
import {
  buildCandidateSafePreview,
  checkTestAccessWithEntitlement,
  getPublishedSnapshotById,
} from '@/server/assessments/assessment-service';
import {
  extractActiveTenantIds,
  mapAssessmentErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
} from '../_helpers';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const snapshotIdParam = searchParams.get('snapshotId');
  if (!snapshotIdParam || snapshotIdParam.trim().length === 0) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_ASSESSMENT_INPUT',
          message: 'Query parameter "snapshotId" is required.',
        },
      },
      400,
    );
  }

  try {
    const snapshot = await getPublishedSnapshotById(snapshotIdParam.trim());
    if (!snapshot) {
      return noStoreJson(
        {
          error: {
            code: 'SNAPSHOT_NOT_FOUND',
            message: 'Requested published test snapshot was not found.',
          },
        },
        404,
      );
    }

    const activeTenantIds = extractActiveTenantIds(auth.session);
    if (snapshot.ownerUserId === auth.session.userId) {
      if (
        snapshot.workspaceScope === 'institution' &&
        (!snapshot.tenantId || !activeTenantIds.includes(snapshot.tenantId))
      ) {
        return noStoreJson(
          {
            error: {
              code: 'ASSESSMENT_ACCESS_DENIED',
              message:
                'You do not have active institutional access to preview this test snapshot.',
            },
          },
          403,
        );
      }
    } else {
      const access = await checkTestAccessWithEntitlement({
        principalUserId: auth.session.userId,
        testId: snapshot.testId,
        action: 'read',
        tenantId: snapshot.tenantId,
        testOverride: snapshot,
      });

      if (!access.allowed) {
        return noStoreJson(
          {
            error: {
              code: 'ASSESSMENT_ACCESS_DENIED',
              reasonCode: access.reasonCode,
              message:
                'You are not entitled to access this published test snapshot.',
            },
          },
          403,
        );
      }
    }

    const preview = buildCandidateSafePreview(snapshot);
    return noStoreJson({ preview }, 200);
  } catch (error) {
    return mapAssessmentErrorToResponse(error);
  }
}
