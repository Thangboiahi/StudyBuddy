import 'server-only';
import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
} from '@/app/api/workspace/learner/_helpers';
import { AdaptivePlanningRepositoryError } from '@/server/adaptive-planning/types';
import { CalendarSyncError } from '@/server/calendar-sync/types';
import { listStudyPlanSources } from '@/server/learning-planner/planner-service';
import {
  LearningPlannerRepositoryError,
  type StudyPlanSource,
} from '@/server/learning-planner/types';

export async function listVisibleSourcePlansForUser(
  userId: string,
): Promise<StudyPlanSource[]> {
  const [ownedPlans, publicFreePlans] = await Promise.all([
    listStudyPlanSources({ ownerUserId: userId }),
    listStudyPlanSources({ visibility: 'public_free' }),
  ]);

  const byId = new Map<string, StudyPlanSource>();
  for (const plan of ownedPlans) {
    byId.set(plan.id, plan);
  }
  for (const plan of publicFreePlans) {
    if (!byId.has(plan.id)) {
      byId.set(plan.id, plan);
    }
  }

  return [...byId.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function handlePlannerError(error: unknown): NextResponse {
  if (error instanceof LearningPlannerRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Learning planner persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_PLANNER_INPUT') {
      return invalidWorkspaceInputResponse(error.message);
    }

    if (
      error.code === 'PLAN_NOT_FOUND' ||
      error.code === 'INSTANCE_NOT_FOUND' ||
      error.code === 'ITEM_NOT_FOUND' ||
      error.code === 'PLAN_ACCESS_DENIED'
    ) {
      return NextResponse.json(
        {
          error: {
            code: error.code === 'PLAN_ACCESS_DENIED' ? 'PLAN_NOT_FOUND' : error.code,
            message: 'Study plan or schedule item not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }
  }

  if (error instanceof CalendarSyncError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Calendar sync persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'PROVIDER_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PROVIDER_NOT_CONFIGURED',
            message: 'External calendar provider is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_SYNC_INPUT') {
      return invalidWorkspaceInputResponse(error.message);
    }

    if (error.code === 'BINDING_NOT_FOUND' || error.code === 'SYNC_ACCESS_DENIED') {
      return NextResponse.json(
        {
          error: {
            code: 'BINDING_NOT_FOUND',
            message: 'Calendar binding or personal plan not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }
  }

  if (error instanceof AdaptivePlanningRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Adaptive planning persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_PLANNING_INPUT') {
      return invalidWorkspaceInputResponse(error.message);
    }

    if (
      error.code === 'ENTRY_NOT_FOUND' ||
      error.code === 'PROPOSAL_NOT_FOUND' ||
      error.code === 'PLANNING_ACCESS_DENIED'
    ) {
      return NextResponse.json(
        {
          error: {
            code:
              error.code === 'PLANNING_ACCESS_DENIED'
                ? 'RESOURCE_NOT_FOUND'
                : error.code,
            message: 'Error Notebook entry or planning proposal not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_WORKSPACE_ERROR',
        message: 'Unable to complete learning planner request.',
      },
    },
    { status: 500, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}
