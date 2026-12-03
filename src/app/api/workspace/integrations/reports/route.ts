import { z } from 'zod';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import { getActiveDeveloperRepository } from '@/server/developer-platform/developer-platform-service';
import { getActiveEvaluationRepository } from '@/server/evaluation/evaluation-service';
import { getActiveAttemptRepository } from '@/server/exam-delivery/exam-delivery-service';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import {
  getActiveIntegrationRepository,
  getIntegrationMonitoringSummary,
  getPartnerLearnerAttemptResultFlow,
  getPartnerTeacherScopedReport,
} from '@/server/integrations/integration-service';
import {
  mapIntegrationErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  safeIntegrationIdSchema,
  validationErrorResponse,
} from '../_helpers';

const reportModeSchema = z.enum([
  'learner_result',
  'teacher_report',
  'monitoring',
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const integrationRepo = getActiveIntegrationRepository();
  const institutionRepo = getActiveInstitutionRepository();
  const developerRepo = getActiveDeveloperRepository();
  if (
    !integrationRepo.isConfigured() ||
    !institutionRepo.isConfigured() ||
    !developerRepo.isConfigured()
  ) {
    return persistenceNotConfiguredResponse();
  }

  const url = new URL(request.url);
  const parsedMode = reportModeSchema.safeParse(
    url.searchParams.get('mode') ?? '',
  );
  if (!parsedMode.success) {
    return validationErrorResponse(parsedMode.error);
  }

  const parsedConnectionId = safeIntegrationIdSchema.safeParse(
    url.searchParams.get('connectionId') ?? '',
  );
  if (!parsedConnectionId.success) {
    return validationErrorResponse(parsedConnectionId.error);
  }

  try {
    if (parsedMode.data === 'learner_result') {
      const attemptRepo = getActiveAttemptRepository();
      const evaluationRepo = getActiveEvaluationRepository();
      const assessmentRepo = getActiveAssessmentRepository();
      if (
        !attemptRepo.isConfigured() ||
        !evaluationRepo.isConfigured() ||
        !assessmentRepo.isConfigured()
      ) {
        return persistenceNotConfiguredResponse();
      }

      const parsedAttemptId = safeIntegrationIdSchema.safeParse(
        url.searchParams.get('attemptId') ?? '',
      );
      if (!parsedAttemptId.success) {
        return validationErrorResponse(parsedAttemptId.error);
      }

      const rawLearnerId = url.searchParams.get('learnerUserId');
      let learnerUserId = auth.session.userId;
      if (rawLearnerId !== null && rawLearnerId.trim().length > 0) {
        const parsedLearnerId = safeIntegrationIdSchema.safeParse(rawLearnerId);
        if (!parsedLearnerId.success) {
          return validationErrorResponse(parsedLearnerId.error);
        }
        learnerUserId = parsedLearnerId.data;
      }

      const flow = await getPartnerLearnerAttemptResultFlow(
        {
          connectionId: parsedConnectionId.data,
          actorUserId: auth.session.userId,
          learnerUserId,
          attemptId: parsedAttemptId.data,
        },
        integrationRepo,
        institutionRepo,
        attemptRepo,
        evaluationRepo,
        assessmentRepo,
      );
      return noStoreJson({ flow });
    }

    if (parsedMode.data === 'teacher_report') {
      const parsedAssignmentId = safeIntegrationIdSchema.safeParse(
        url.searchParams.get('assignmentId') ?? '',
      );
      if (!parsedAssignmentId.success) {
        return validationErrorResponse(parsedAssignmentId.error);
      }

      const report = await getPartnerTeacherScopedReport(
        {
          connectionId: parsedConnectionId.data,
          actorUserId: auth.session.userId,
          assignmentId: parsedAssignmentId.data,
        },
        integrationRepo,
        institutionRepo,
      );
      return noStoreJson({ report });
    }

    const summary = await getIntegrationMonitoringSummary(
      parsedConnectionId.data,
      auth.session.userId,
      integrationRepo,
      institutionRepo,
      developerRepo,
    );
    return noStoreJson({ summary });
  } catch (error) {
    return mapIntegrationErrorToResponse(error);
  }
}
