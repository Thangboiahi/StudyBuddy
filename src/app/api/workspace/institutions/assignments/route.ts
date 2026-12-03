import 'server-only';
import { z } from 'zod';
import {
  createAcademicAssignment,
  distributeAcademicAssignment,
  evaluateAssignmentSubmission,
  getActiveInstitutionRepository,
  getTeacherAuthorisedReport,
  listInstitutionsForUser,
  listVisibleAssignmentsForLearner,
  listVisibleDistributionsForLearner,
  publishSelectiveDistribution,
  submitAssignmentResponse,
} from '@/server/institutions/institution-service';
import {
  InstitutionRepositoryError,
  type AcademicAssignmentRecord,
  type AssignmentSubmissionRecord,
  type InstitutionalDistributionRecord,
} from '@/server/institutions/types';
import {
  invalidJsonBodyResponse,
  mapInstitutionErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeInstitutionIdSchema,
  safeOptionalHttpUrlSchema,
  validationErrorResponse,
} from '../_helpers';

const referenceKindSchema = z.enum([
  'test',
  'practice',
  'study_plan',
  'topic',
  'document',
  'live_class',
  'external_resource',
  'custom_task',
]);

const completionMethodSchema = z.enum([
  'test_attempt',
  'pdf_upload_ref',
  'written_response',
  'project_link',
  'attendance',
  'practice_set',
  'other',
]);

const distributionResourceKindSchema = z.enum([
  'notice',
  'syllabus_ref',
  'resource_ref',
  'schedule_notice',
]);

const distributionTargetSchema = z
  .object({
    scope: z.enum(['cohort', 'selected_learners']),
    cohortIds: z.array(safeInstitutionIdSchema),
    learnerUserIds: z.array(safeInstitutionIdSchema),
  })
  .strict();

const assignmentActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('create_assignment'),
      institutionId: safeInstitutionIdSchema,
      cohortId: safeInstitutionIdSchema.nullable().optional(),
      evaluatorUserIds: z.array(safeInstitutionIdSchema).optional(),
      title: z.string().trim().min(1).max(200),
      instructions: z.string().trim().max(8000).optional(),
      referenceKind: referenceKindSchema,
      referenceResourceId: safeInstitutionIdSchema.nullable().optional(),
      externalResourceUrl: safeOptionalHttpUrlSchema,
      permittedCompletionMethods: z.array(completionMethodSchema).min(1),
      dueAt: z
        .string()
        .trim()
        .refine((v) => !Number.isNaN(Date.parse(v)), 'dueAt must be a valid ISO timestamp.')
        .nullable()
        .optional(),
      lateSubmissionAllowed: z.boolean().optional(),
      maxPoints: z.number().finite().min(0).nullable().optional(),
      distributionTarget: distributionTargetSchema.optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('distribute_assignment'),
      institutionId: safeInstitutionIdSchema,
      assignmentId: safeInstitutionIdSchema,
      distributionTarget: distributionTargetSchema,
      cohortId: safeInstitutionIdSchema.nullable().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('submit_response'),
      institutionId: safeInstitutionIdSchema,
      assignmentId: safeInstitutionIdSchema,
      completionMethod: completionMethodSchema,
      linkedAttemptId: safeInstitutionIdSchema.nullable().optional(),
      writtenResponse: z.string().max(20000).nullable().optional(),
      artifactRef: z.string().trim().max(512).nullable().optional(),
      note: z.string().trim().max(1000).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('evaluate_submission'),
      institutionId: safeInstitutionIdSchema,
      assignmentId: safeInstitutionIdSchema,
      submissionId: safeInstitutionIdSchema,
      awardedPoints: z.number().finite().min(0).nullable(),
      evaluatorFeedback: z.string().trim().max(4000).nullable().optional(),
      status: z.enum(['evaluated', 'returned']).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('publish_distribution'),
      institutionId: safeInstitutionIdSchema,
      title: z.string().trim().min(1).max(200),
      body: z.string().trim().max(8000).optional(),
      resourceKind: distributionResourceKindSchema,
      referenceResourceId: safeInstitutionIdSchema.nullable().optional(),
      target: distributionTargetSchema,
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
    const mode = url.searchParams.get('mode');
    const rawInstitutionId = url.searchParams.get('institutionId');
    const rawAssignmentId = url.searchParams.get('assignmentId');

    if (mode === 'report') {
      const parsedInst = safeInstitutionIdSchema.safeParse(rawInstitutionId);
      if (!parsedInst.success) {
        return validationErrorResponse(parsedInst.error);
      }
      const parsedAssignment = safeInstitutionIdSchema.safeParse(rawAssignmentId);
      if (!parsedAssignment.success) {
        return validationErrorResponse(parsedAssignment.error);
      }

      const report = await getTeacherAuthorisedReport({
        institutionId: parsedInst.data,
        assignmentId: parsedAssignment.data,
        actorUserId: auth.session.userId,
      });
      return noStoreJson({ report });
    }

    if (mode === 'manage') {
      const parsedInst = safeInstitutionIdSchema.safeParse(rawInstitutionId);
      if (!parsedInst.success) {
        return validationErrorResponse(parsedInst.error);
      }
      const institutionId = parsedInst.data;
      const repo = getActiveInstitutionRepository();
      const institution = await repo.getInstitutionById(institutionId);
      if (!institution) {
        throw new InstitutionRepositoryError(
          'NOT_FOUND',
          'Institution not found.',
        );
      }
      const membership = await repo.getMembershipByInstitutionAndUser(
        institution.id,
        auth.session.userId,
      );
      if (!membership || membership.status !== 'active') {
        throw new InstitutionRepositoryError(
          'FORBIDDEN',
          `Actor "${auth.session.userId}" does not hold an active membership in institution "${institution.id}".`,
        );
      }

      const isAdminOrTeacher =
        membership.roles.includes('institution_admin') ||
        membership.roles.includes('teacher');
      const isEvaluator = membership.roles.includes('evaluator');

      if (!isAdminOrTeacher && !isEvaluator) {
        throw new InstitutionRepositoryError(
          'FORBIDDEN',
          'Only active institution_admin, teacher, or evaluator members may manage institutional assignments.',
        );
      }

      const [allAssignments, allDistributions] = await Promise.all([
        repo.listAssignmentsByInstitution(institution.id),
        repo.listDistributionsByInstitution(institution.id),
      ]);

      const assignments = isAdminOrTeacher
        ? allAssignments
        : allAssignments.filter((a) =>
            a.evaluatorUserIds.includes(auth.session.userId),
          );

      const submissionLists = await Promise.all(
        assignments.map((a) => repo.listSubmissionsByAssignment(a.id)),
      );
      const submissions = submissionLists.flat();

      return noStoreJson({
        assignments,
        distributions: isAdminOrTeacher ? allDistributions : [],
        submissions,
      });
    }

    const repo = getActiveInstitutionRepository();

    if (rawInstitutionId && rawInstitutionId.trim() !== '') {
      const parsedInst = safeInstitutionIdSchema.safeParse(rawInstitutionId);
      if (!parsedInst.success) {
        return validationErrorResponse(parsedInst.error);
      }
      const institutionId = parsedInst.data;
      const [assignments, distributions] = await Promise.all([
        listVisibleAssignmentsForLearner(institutionId, auth.session.userId),
        listVisibleDistributionsForLearner(institutionId, auth.session.userId),
      ]);
      const submissionsRaw = await Promise.all(
        assignments.map((a) =>
          repo.getSubmissionByAssignmentAndLearner(a.id, auth.session.userId),
        ),
      );
      const mySubmissions = submissionsRaw.filter(
        (s): s is AssignmentSubmissionRecord => s !== null,
      );
      return noStoreJson({ assignments, distributions, mySubmissions });
    }

    const memberships = await listInstitutionsForUser(auth.session.userId);
    const allAssignments: AcademicAssignmentRecord[] = [];
    const allDistributions: InstitutionalDistributionRecord[] = [];

    for (const item of memberships) {
      const [assignments, distributions] = await Promise.all([
        listVisibleAssignmentsForLearner(
          item.institution.id,
          auth.session.userId,
        ),
        listVisibleDistributionsForLearner(
          item.institution.id,
          auth.session.userId,
        ),
      ]);
      allAssignments.push(...assignments);
      allDistributions.push(...distributions);
    }

    const submissionsRaw = await Promise.all(
      allAssignments.map((a) =>
        repo.getSubmissionByAssignmentAndLearner(a.id, auth.session.userId),
      ),
    );
    const mySubmissions = submissionsRaw.filter(
      (s): s is AssignmentSubmissionRecord => s !== null,
    );

    return noStoreJson({
      assignments: allAssignments,
      distributions: allDistributions,
      mySubmissions,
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

  const parsed = assignmentActionSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const payload = parsed.data;

  try {
    switch (payload.action) {
      case 'create_assignment': {
        const assignment = await createAcademicAssignment({
          institutionId: payload.institutionId,
          actorUserId: auth.session.userId,
          cohortId: payload.cohortId,
          evaluatorUserIds: payload.evaluatorUserIds,
          title: payload.title,
          instructions: payload.instructions ?? '',
          referenceKind: payload.referenceKind,
          referenceResourceId: payload.referenceResourceId,
          externalResourceUrl: payload.externalResourceUrl ?? null,
          permittedCompletionMethods: payload.permittedCompletionMethods,
          dueAt: payload.dueAt,
          lateSubmissionAllowed: payload.lateSubmissionAllowed,
          maxPoints: payload.maxPoints,
          distributionTarget: payload.distributionTarget,
        });
        return noStoreJson({ assignment }, 201);
      }
      case 'distribute_assignment': {
        const assignment = await distributeAcademicAssignment({
          institutionId: payload.institutionId,
          assignmentId: payload.assignmentId,
          actorUserId: auth.session.userId,
          distributionTarget: payload.distributionTarget,
          cohortId: payload.cohortId,
        });
        return noStoreJson({ assignment });
      }
      case 'submit_response': {
        const submission = await submitAssignmentResponse({
          institutionId: payload.institutionId,
          assignmentId: payload.assignmentId,
          learnerUserId: auth.session.userId,
          completionMethod: payload.completionMethod,
          linkedAttemptId: payload.linkedAttemptId,
          writtenResponse: payload.writtenResponse,
          artifactRef: payload.artifactRef,
          note: payload.note,
        });
        return noStoreJson({ submission });
      }
      case 'evaluate_submission': {
        const submission = await evaluateAssignmentSubmission({
          institutionId: payload.institutionId,
          assignmentId: payload.assignmentId,
          submissionId: payload.submissionId,
          evaluatorUserId: auth.session.userId,
          awardedPoints: payload.awardedPoints,
          evaluatorFeedback: payload.evaluatorFeedback,
          status: payload.status,
        });
        return noStoreJson({ submission });
      }
      case 'publish_distribution': {
        const distribution = await publishSelectiveDistribution({
          institutionId: payload.institutionId,
          publishedByUserId: auth.session.userId,
          title: payload.title,
          body: payload.body ?? '',
          resourceKind: payload.resourceKind,
          referenceResourceId: payload.referenceResourceId,
          target: payload.target,
        });
        return noStoreJson({ distribution }, 201);
      }
    }
  } catch (error) {
    return mapInstitutionErrorToResponse(error);
  }
}
