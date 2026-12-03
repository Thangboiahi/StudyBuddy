import 'server-only';
import { z } from 'zod';
import {
  createInstitutionCohort,
  createInstitutionWorkspace,
  getActiveInstitutionRepository,
  leaveInstitutionWorkspace,
  listCohortsForActor,
  listInstitutionsForUser,
  listMembershipsForInstitution,
  manageInstitutionMembership,
  updateCohortRoster,
} from '@/server/institutions/institution-service';
import { InstitutionRepositoryError } from '@/server/institutions/types';
import {
  invalidJsonBodyResponse,
  mapInstitutionErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeInstitutionIdSchema,
  validationErrorResponse,
} from '../_helpers';

const institutionRoleSchema = z.enum([
  'institution_admin',
  'teacher',
  'evaluator',
  'student',
  'guardian_observer',
]);

const membershipStatusSchema = z.enum([
  'active',
  'invited',
  'suspended',
  'left',
]);

const cohortKindSchema = z.enum(['class', 'course', 'batch', 'group']);

const workspaceActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('create_institution'),
      name: z.string().trim().min(1).max(160),
      slug: z
        .string()
        .trim()
        .toLowerCase()
        .regex(
          /^[a-z0-9][a-z0-9-_]{1,62}[a-z0-9]$/,
          'Institution slug must be 3-64 lowercase alphanumeric characters.',
        ),
      description: z.string().trim().max(2000).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('manage_membership'),
      institutionId: safeInstitutionIdSchema,
      targetUserId: safeInstitutionIdSchema,
      roles: z.array(institutionRoleSchema).min(1),
      status: membershipStatusSchema.optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('leave_institution'),
      institutionId: safeInstitutionIdSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal('create_cohort'),
      institutionId: safeInstitutionIdSchema,
      kind: cohortKindSchema,
      name: z.string().trim().min(1).max(160),
      code: z.string().trim().min(1).max(48),
      description: z.string().trim().max(2000).optional(),
      academicTerm: z.string().trim().min(1).max(80),
      teacherUserIds: z.array(safeInstitutionIdSchema).optional(),
      studentUserIds: z.array(safeInstitutionIdSchema).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('update_cohort_roster'),
      institutionId: safeInstitutionIdSchema,
      cohortId: safeInstitutionIdSchema,
      name: z.string().trim().min(1).max(160).optional(),
      description: z.string().trim().max(2000).optional(),
      academicTerm: z.string().trim().min(1).max(80).optional(),
      teacherUserIds: z.array(safeInstitutionIdSchema).optional(),
      studentUserIds: z.array(safeInstitutionIdSchema).optional(),
      status: z.enum(['active', 'archived']).optional(),
    })
    .strict(),
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const url = new URL(request.url);
    const rawInstitutionId = url.searchParams.get('institutionId');

    if (!rawInstitutionId || rawInstitutionId.trim() === '') {
      const institutions = await listInstitutionsForUser(auth.session.userId);
      return noStoreJson({ institutions });
    }

    const parsedId = safeInstitutionIdSchema.safeParse(rawInstitutionId);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }

    const institutionId = parsedId.data;
    const repo = getActiveInstitutionRepository();
    const institution = await repo.getInstitutionById(institutionId);
    if (!institution) {
      throw new InstitutionRepositoryError(
        'NOT_FOUND',
        'Institution not found.',
      );
    }

    const callerMembership = await repo.getMembershipByInstitutionAndUser(
      institution.id,
      auth.session.userId,
    );
    if (!callerMembership || callerMembership.status !== 'active') {
      throw new InstitutionRepositoryError(
        'FORBIDDEN',
        `Actor "${auth.session.userId}" does not hold an active membership in institution "${institution.id}".`,
      );
    }

    const isStaff =
      callerMembership.roles.includes('institution_admin') ||
      callerMembership.roles.includes('teacher');

    const [memberships, cohorts] = await Promise.all([
      isStaff
        ? listMembershipsForInstitution(institution.id, auth.session.userId)
        : Promise.resolve([callerMembership]),
      listCohortsForActor(institution.id, auth.session.userId),
    ]);

    return noStoreJson({
      institution,
      membership: callerMembership,
      memberships,
      cohorts,
    });
  } catch (error) {
    return mapInstitutionErrorToResponse(error);
  }
}

export async function POST(request: Request) {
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
    return invalidJsonBodyResponse();
  }

  const parsed = workspaceActionSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const payload = parsed.data;

  try {
    switch (payload.action) {
      case 'create_institution': {
        const result = await createInstitutionWorkspace({
          name: payload.name,
          slug: payload.slug,
          description: payload.description,
          createdByUserId: auth.session.userId,
        });
        return noStoreJson(result, 201);
      }
      case 'manage_membership': {
        const membership = await manageInstitutionMembership({
          institutionId: payload.institutionId,
          actorUserId: auth.session.userId,
          targetUserId: payload.targetUserId,
          roles: payload.roles,
          status: payload.status,
        });
        return noStoreJson({ membership });
      }
      case 'leave_institution': {
        const membership = await leaveInstitutionWorkspace({
          institutionId: payload.institutionId,
          userId: auth.session.userId,
        });
        return noStoreJson({ membership });
      }
      case 'create_cohort': {
        const cohort = await createInstitutionCohort({
          institutionId: payload.institutionId,
          actorUserId: auth.session.userId,
          kind: payload.kind,
          name: payload.name,
          code: payload.code,
          description: payload.description,
          academicTerm: payload.academicTerm,
          teacherUserIds: payload.teacherUserIds,
          studentUserIds: payload.studentUserIds,
        });
        return noStoreJson({ cohort }, 201);
      }
      case 'update_cohort_roster': {
        const cohort = await updateCohortRoster({
          institutionId: payload.institutionId,
          cohortId: payload.cohortId,
          actorUserId: auth.session.userId,
          name: payload.name,
          description: payload.description,
          academicTerm: payload.academicTerm,
          teacherUserIds: payload.teacherUserIds,
          studentUserIds: payload.studentUserIds,
          status: payload.status,
        });
        return noStoreJson({ cohort });
      }
    }
  } catch (error) {
    return mapInstitutionErrorToResponse(error);
  }
}
