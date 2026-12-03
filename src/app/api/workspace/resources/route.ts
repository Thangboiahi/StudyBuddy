import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../learner/_helpers';
import { handleSyllabusResourceError } from '../syllabus/_helpers';
import {
  checkResourceAccessWithEntitlement,
  createLearningResource,
  listResources,
  mapResourceToTopic,
} from '@/server/syllabus-resources/syllabus-resource-service';

export const dynamic = 'force-dynamic';

const mappingSchema = z
  .object({
    syllabusId: z.string().trim().min(1).max(128),
    subjectId: z.string().trim().max(128).optional(),
    unitId: z.string().trim().max(128).optional(),
    topicId: z.string().trim().max(128).optional(),
    subtopicId: z.string().trim().max(128).optional(),
  })
  .strict();

const postResourceBodySchema = z
  .object({
    action: z.enum(['create', 'map']).default('create'),
    // For create:
    title: z.string().trim().min(1).max(200).optional(),
    resourceKind: z
      .enum([
        'book_reference',
        'document',
        'article',
        'video',
        'question_bank_ref',
        'test_ref',
        'guide',
      ])
      .optional(),
    visibility: z
      .enum([
        'private',
        'public_free',
        'public_paid',
        'unlisted',
        'invite_only',
        'institution_restricted',
      ])
      .optional(),
    summary: z.string().trim().max(1000).optional(),
    sourceUrlOrRef: z.string().trim().max(500).nullable().optional(),
    editionOrVersion: z.string().trim().max(100).nullable().optional(),
    provenanceNote: z.string().trim().max(500).optional(),
    licenceNote: z.string().trim().max(500).nullable().optional(),
    syllabusMappings: z.array(mappingSchema).optional(),
    // For map:
    resourceId: z.string().trim().min(1).max(128).optional(),
    mapping: mappingSchema.optional(),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const topicId = searchParams.get('topicId') || undefined;
  const syllabusId = searchParams.get('syllabusId') || undefined;

  try {
    const resources = await listResources({
      topicId,
      syllabusId,
    });

    // Evaluate access for each resource under ADR-0009 non-transitivity
    const evaluated = await Promise.all(
      resources.map(async (resource) => {
        const access = await checkResourceAccessWithEntitlement({
          principalUserId: auth.session.userId,
          resourceId: resource.id,
          resourceOverride: resource,
        });

        return {
          ...resource,
          access: {
            allowed: access.allowed,
            reasonCode: access.reasonCode,
          },
        };
      }),
    );

    return NextResponse.json(
      { resources: evaluated },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleSyllabusResourceError(error);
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

  const parsed = postResourceBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid resource input payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'map') {
      if (!data.resourceId || !data.mapping) {
        return invalidWorkspaceInputResponse(
          'resourceId and mapping are required when action is "map".',
        );
      }

      const updated = await mapResourceToTopic(data.resourceId, data.mapping);

      return NextResponse.json(
        { resource: updated },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    // Default: create resource
    if (!data.title || !data.resourceKind || !data.visibility) {
      return invalidWorkspaceInputResponse(
        'title, resourceKind, and visibility are required to create a resource.',
      );
    }

    const created = await createLearningResource({
      ownerUserId: auth.session.userId,
      workspaceScope: 'personal',
      title: data.title,
      resourceKind: data.resourceKind,
      visibility: data.visibility,
      summary: data.summary,
      sourceUrlOrRef: data.sourceUrlOrRef,
      editionOrVersion: data.editionOrVersion,
      provenanceNote: data.provenanceNote,
      licenceNote: data.licenceNote,
      syllabusMappings: data.syllabusMappings,
    });

    return NextResponse.json(
      { resource: created },
      { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleSyllabusResourceError(error);
  }
}
