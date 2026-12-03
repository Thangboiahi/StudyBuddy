import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  approveDraftImport,
  listImportJobsForOwner,
  materializeApprovedImportDraft,
  stageImportDraft,
} from '@/server/prompt-studio/import-service';
import { PromptImportRepositoryError } from '@/server/prompt-studio/types';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../learner/_helpers';

export const dynamic = 'force-dynamic';

const stageBodySchema = z
  .object({
    action: z.literal('stage').default('stage'),
    rawPayload: z.string().max(500_000),
    expectedKind: z
      .enum(['syllabus', 'book_syllabus_mapping', 'resource_manifest', 'study_plan'])
      .optional(),
    workspaceScope: z.enum(['personal', 'institution']).default('personal'),
    tenantId: z.string().trim().min(1).max(128).nullable().optional(),
    idempotencyKey: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

const approveBodySchema = z
  .object({
    action: z.literal('approve'),
    jobId: z.string().trim().min(1).max(128),
  })
  .strict();

const materializeBodySchema = z
  .object({
    action: z.literal('materialize'),
    jobId: z.string().trim().min(1).max(128),
  })
  .strict();

const postImportSchema = z.union([
  approveBodySchema,
  materializeBodySchema,
  stageBodySchema,
]);

function handlePromptImportError(error: unknown): NextResponse {
  if (error instanceof PromptImportRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Import repository persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_IMPORT_INPUT') {
      return invalidWorkspaceInputResponse(error.message);
    }

    if (error.code === 'IMPORT_NOT_VALID') {
      return NextResponse.json(
        {
          error: {
            code: 'IMPORT_NOT_VALID',
            message: error.message,
          },
        },
        { status: 400, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (
      error.code === 'IMPORT_JOB_NOT_FOUND' ||
      error.code === 'IMPORT_ACCESS_DENIED'
    ) {
      return NextResponse.json(
        {
          error: {
            code: 'IMPORT_JOB_NOT_FOUND',
            message: 'Import draft not found.',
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
        message: 'Unable to complete import workspace request.',
      },
    },
    { status: 500, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const imports = await listImportJobsForOwner({
      ownerUserId: auth.session.userId,
    });

    return NextResponse.json(
      { imports },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePromptImportError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Request body must be valid JSON.');
  }

  const parsed = postImportSchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid JSON import request payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'approve') {
      const record = await approveDraftImport({
        jobId: data.jobId,
        approvedByUserId: auth.session.userId,
      });

      return NextResponse.json(
        { record },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (data.action === 'materialize') {
      const materialization = await materializeApprovedImportDraft(
        data.jobId,
        auth.session.userId,
      );

      return NextResponse.json(
        {
          record: materialization.record,
          materialization: {
            targetType: materialization.targetType,
            createdIds: materialization.createdIds,
            summary: materialization.summary,
            draftOnly: materialization.draftOnly,
            autoPublished: materialization.autoPublished,
            autoScheduled: materialization.autoScheduled,
          },
        },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    // Scope isolation: institutional staging requires an active membership for tenantId
    if (data.workspaceScope === 'institution') {
      const targetTenantId = data.tenantId?.trim() ?? '';
      if (!targetTenantId) {
        return invalidWorkspaceInputResponse(
          'tenantId is required for institutional import staging.',
        );
      }

      const hasActiveMembership = auth.session.memberships.some(
        (m) => m.institutionId === targetTenantId && m.membershipStatus === 'active',
      );
      if (!hasActiveMembership) {
        return NextResponse.json(
          {
            error: {
              code: 'WORKSPACE_ACCESS_DENIED',
              message: 'Institutional workspace access denied for this tenant.',
            },
          },
          { status: 403, headers: WORKSPACE_NO_STORE_HEADERS },
        );
      }
    } else if (data.tenantId !== undefined && data.tenantId !== null) {
      return invalidWorkspaceInputResponse(
        'Personal import drafts must not carry an institutional tenantId.',
      );
    }

    const record = await stageImportDraft({
      ownerUserId: auth.session.userId,
      workspaceScope: data.workspaceScope,
      tenantId: data.workspaceScope === 'institution' ? (data.tenantId ?? null) : null,
      rawInput: data.rawPayload,
      expectedKind: data.expectedKind,
      idempotencyKey: data.idempotencyKey,
    });

    const statusCode =
      record.status === 'validated_draft' && record.report.warningsCount === 0
        ? 201
        : 200;

    return NextResponse.json(
      { record, report: record.report },
      { status: statusCode, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePromptImportError(error);
  }
}
