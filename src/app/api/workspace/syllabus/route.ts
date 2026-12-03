import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../learner/_helpers';
import { handleSyllabusResourceError } from './_helpers';
import {
  createSyllabusDraft,
  createSyllabusVersion,
  listSyllabusesForScope,
} from '@/server/syllabus-resources/syllabus-resource-service';

export const dynamic = 'force-dynamic';

const postSyllabusBodySchema = z
  .object({
    action: z.enum(['create', 'version']).default('create'),
    // For create:
    title: z.string().trim().min(1).max(200).optional(),
    versionLabel: z.string().trim().max(50).optional(),
    issuerAuthority: z.string().trim().max(200).nullable().optional(),
    sourceKind: z
      .enum(['personal', 'community', 'official_preset', 'institution', 'imported'])
      .optional(),
    sourceReference: z.string().trim().max(500).nullable().optional(),
    applicableYear: z.string().trim().max(50).nullable().optional(),
    licenceNote: z.string().trim().max(500).nullable().optional(),
    isAiGenerated: z.boolean().optional(),
    isImported: z.boolean().optional(),
    hasOfficialEvidence: z.boolean().optional(),
    subjects: z.array(z.any()).optional(),
    // For versioning:
    sourceSyllabusId: z.string().trim().min(1).max(128).optional(),
    nextVersionLabel: z.string().trim().min(1).max(50).optional(),
    changeSummary: z.string().trim().max(500).optional(),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const all = await listSyllabusesForScope({});
    const visible = all.filter(
      (s) => s.workspaceScope === 'public' || s.ownerUserId === auth.session.userId,
    );

    return NextResponse.json(
      { syllabuses: visible },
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

  const parsed = postSyllabusBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid syllabus input payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'version') {
      if (!data.sourceSyllabusId || !data.nextVersionLabel) {
        return invalidWorkspaceInputResponse(
          'sourceSyllabusId and nextVersionLabel are required when action is "version".',
        );
      }

      const versioned = await createSyllabusVersion(data.sourceSyllabusId, {
        newVersionLabel: data.nextVersionLabel,
        title: data.title,
        issuerAuthority: data.issuerAuthority,
        sourceReference: data.sourceReference,
        applicableYear: data.applicableYear,
        hasOfficialEvidence: data.hasOfficialEvidence,
        licenceNote: data.licenceNote,
        subjects: data.subjects,
        changeSummary: data.changeSummary,
      });

      return NextResponse.json(
        { syllabus: versioned },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    // Default: create draft
    if (!data.title) {
      return invalidWorkspaceInputResponse('title is required to create a syllabus.');
    }

    const created = await createSyllabusDraft({
      title: data.title,
      versionLabel: data.versionLabel || '1.0',
      ownerUserId: auth.session.userId,
      workspaceScope: 'personal',
      issuerAuthority: data.issuerAuthority,
      sourceKind: data.sourceKind || 'personal',
      sourceReference: data.sourceReference,
      applicableYear: data.applicableYear,
      licenceNote: data.licenceNote,
      isAiGenerated: data.isAiGenerated,
      isImported: data.isImported,
      hasOfficialEvidence: data.hasOfficialEvidence,
      subjects: data.subjects,
    });

    return NextResponse.json(
      { syllabus: created },
      { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleSyllabusResourceError(error);
  }
}
