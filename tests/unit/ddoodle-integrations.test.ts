import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GET as connectionsGet,
  POST as connectionsPost,
} from '@/app/api/workspace/integrations/connections/route';
import {
  GET as dispatchGet,
  POST as dispatchPost,
} from '@/app/api/workspace/integrations/dispatch/route';
import { GET as reportsGet } from '@/app/api/workspace/integrations/reports/route';
import {
  GET as ssoGet,
  POST as ssoPost,
} from '@/app/api/workspace/integrations/sso/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { IntegrationsPortalView } from '@/components/workspace/IntegrationsPortalView';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  createTestDraft,
  publishTestVersion,
  setAssessmentRepositoryForTesting,
} from '@/server/assessments/assessment-service';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  computePkceS256Challenge,
  verifyWebhookSignature,
} from '@/server/developer-platform/crypto-utils';
import {
  createOAuthAuthorizationCode,
  exchangeOAuthAuthorizationCode,
  issueClientCredentialsToken,
  issueDeveloperCredential,
  recordWebhookDeliveryAttempt,
  registerDeveloperApp,
  registerWebhookEndpoint,
  setDeveloperRepositoryForTesting,
  verifyBearerAccessToken,
} from '@/server/developer-platform/developer-platform-service';
import { MemoryDeveloperRepository } from '@/server/developer-platform/memory-developer-repository';
import {
  grantEntitlementIdempotent,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  evaluateSubmittedAttempt,
  recordHumanEvaluationReview,
  releaseEvaluationResult,
  setEvaluationRepositoryForTesting,
} from '@/server/evaluation/evaluation-service';
import { MemoryEvaluationRepository } from '@/server/evaluation/memory-evaluation-repository';
import {
  enterWaitingLobby,
  saveAttemptAnswer,
  setAttemptRepositoryForTesting,
  startAttemptFromLobby,
  submitAttemptIdempotent,
} from '@/server/exam-delivery/exam-delivery-service';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import {
  createAcademicAssignment,
  createInstitutionCohort,
  createInstitutionWorkspace,
  distributeAcademicAssignment,
  evaluateAssignmentSubmission,
  grantPersonalShareConsent,
  manageInstitutionMembership,
  revokePersonalShareConsent,
  setInstitutionRepositoryForTesting,
  submitAssignmentResponse,
} from '@/server/institutions/institution-service';
import { MemoryInstitutionRepository } from '@/server/institutions/memory-institution-repository';
import { FirestoreIntegrationRepository } from '@/server/integrations/firestore-integration-repository';
import {
  completePartnerSsoLink,
  dispatchPartnerAssignmentOrAssessment,
  getIntegrationMonitoringSummary,
  getPartnerLearnerAttemptResultFlow,
  getPartnerTeacherScopedReport,
  initiatePartnerSsoLink,
  listDispatchesForConnection,
  listIntegrationConnectionsForInstitution,
  listPartnerAccountLinksForUser,
  registerInstitutionIntegrationConnection,
  revokeInstitutionIntegrationConnection,
  revokePartnerAccountLink,
  setIntegrationRepositoryForTesting,
} from '@/server/integrations/integration-service';
import { MemoryIntegrationRepository } from '@/server/integrations/memory-integration-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  createPersonalPlanInstance,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';

describe('Phase 17 — DD-oodle & Coaching Ecosystem Integrations Core Contracts (P17-01)', () => {
  let integrationRepo: MemoryIntegrationRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let developerRepo: MemoryDeveloperRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    integrationRepo = new MemoryIntegrationRepository();
    institutionRepo = new MemoryInstitutionRepository();
    developerRepo = new MemoryDeveloperRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setIntegrationRepositoryForTesting(integrationRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setDeveloperRepositoryForTesting(developerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setIntegrationRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setDeveloperRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  async function seedInstitutionWithApp(now = new Date('2026-12-02T10:00:00.000Z')) {
    const { institution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'admin-alpha',
        name: 'Alpha Coaching & DD-oodle Campus',
        slug: 'alpha-campus',
        description: 'Primary institution workspace',
      },
      institutionRepo,
      now,
    );

    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'teacher-alpha',
        roles: ['teacher'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-1',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-2',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-3',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    const app = await registerDeveloperApp(
      {
        ownerUserId: 'admin-alpha',
        tenantId: institution.id,
        name: 'DD-oodle Bridge App',
        description: 'Official DD-oodle integration client',
        environment: 'production',
        tier: 'institution',
        redirectUris: ['https://ddoodle.example.edu/oauth/callback'],
        allowedScopes: [
          'syllabuses:read',
          'assignments:read',
          'tests:read',
          'attempts:read',
          'attempts:create',
          'results:read',
          'analytics:read',
          'webhooks:manage',
        ],
        now,
      },
      developerRepo,
      institutionRepo,
    );

    const cred = await issueDeveloperCredential(
      {
        appId: app.id,
        actorUserId: 'admin-alpha',
        scopes: app.allowedScopes,
        now,
      },
      developerRepo,
      institutionRepo,
    );

    const webhook = await registerWebhookEndpoint(
      {
        appId: app.id,
        actorUserId: 'admin-alpha',
        url: 'https://ddoodle.example.edu/webhooks/studybuddy',
        subscribedEvents: ['institution.assignment.created', 'test.published'],
        now,
      },
      developerRepo,
      institutionRepo,
    );

    return { institution, app, cred, webhook };
  }

  it('registers partner connections behind institution_admin + pilot consent checks, prevents cross-tenant app binding and duplicates, and emits redacted audit + monitoring events', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app, webhook } = await seedInstitutionWithApp(now);

    const { institution: foreignInst } = await createInstitutionWorkspace(
      {
        createdByUserId: 'admin-beta',
        name: 'Beta Academy',
        slug: 'beta-academy',
      },
      institutionRepo,
      now,
    );

    const foreignApp = await registerDeveloperApp(
      {
        ownerUserId: 'admin-beta',
        tenantId: foreignInst.id,
        name: 'Foreign Beta App',
        environment: 'production',
        tier: 'institution',
        redirectUris: ['https://beta.example.edu/cb'],
        allowedScopes: ['assignments:read'],
        now,
      },
      developerRepo,
      institutionRepo,
    );

    // Non-admin teacher cannot register connection
    await expect(
      registerInstitutionIntegrationConnection({
        institutionId: institution.id,
        actorUserId: 'teacher-alpha',
        partnerKind: 'ddoodle',
        partnerDisplayName: 'DD-oodle Campus',
        externalTenantId: 'ddoodle-tenant-01',
        developerAppId: app.id,
        enabledModules: ['assignments', 'online_examinations'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: true,
        pilotConsentAccepted: true,
        pilotConsentPolicyVersion: 'pilot-v1.0',
        now,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Missing pilot consent fails closed
    await expect(
      registerInstitutionIntegrationConnection({
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        partnerKind: 'ddoodle',
        partnerDisplayName: 'DD-oodle Campus',
        externalTenantId: 'ddoodle-tenant-01',
        developerAppId: app.id,
        enabledModules: ['assignments', 'online_examinations'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: true,
        pilotConsentAccepted: false,
        pilotConsentPolicyVersion: 'pilot-v1.0',
        now,
      }),
    ).rejects.toMatchObject({ code: 'PILOT_CONSENT_REQUIRED' });

    // Foreign-tenant developer app binding blocked
    await expect(
      registerInstitutionIntegrationConnection({
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        partnerKind: 'ddoodle',
        partnerDisplayName: 'DD-oodle Campus',
        externalTenantId: 'ddoodle-tenant-01',
        developerAppId: foreignApp.id,
        enabledModules: ['assignments'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: true,
        pilotConsentAccepted: true,
        pilotConsentPolicyVersion: 'pilot-v1.0',
        now,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle Campus',
      externalTenantId: 'ddoodle-tenant-01',
      developerAppId: app.id,
      webhookEndpointId: webhook.endpoint.id,
      enabledModules: ['assignments', 'assessments', 'online_examinations'],
      allowedReportingScopes: [
        'assignment_submissions',
        'consented_topic_mastery',
      ],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    expect(connection.status).toBe('active');
    expect(connection.pilotMode).toBe(true);
    expect(connection.pilotConsentAcceptedByUserId).toBe('admin-alpha');

    // Duplicate active (institutionId, partnerKind, externalTenantId) rejected
    await expect(
      registerInstitutionIntegrationConnection({
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        partnerKind: 'ddoodle',
        partnerDisplayName: 'DD-oodle Campus Duplicate',
        externalTenantId: 'ddoodle-tenant-01',
        developerAppId: app.id,
        enabledModules: ['assignments'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: true,
        pilotConsentAccepted: true,
        pilotConsentPolicyVersion: 'pilot-v1.0',
        now,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    const listed = await listIntegrationConnectionsForInstitution(
      institution.id,
      'teacher-alpha',
    );
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(connection.id);

    const summary = await getIntegrationMonitoringSummary(
      connection.id,
      'admin-alpha',
    );
    expect(summary.recentEvents.map((e) => e.kind)).toContain(
      'connection_registered',
    );

    const auditEvents = await auditRepo.listRecent(10);
    expect(
      auditEvents.some(
        (e) =>
          e.eventType === 'integration.connection.registered' &&
          e.targetResourceId === connection.id,
      ),
    ).toBe(true);
  });

  it('performs hashed single-use partner SSO linking to universal Study Buddy accounts, enforces learner consent, and blocks state replay or cross-user identity takeover', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app } = await seedInstitutionWithApp(now);

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle SSO',
      externalTenantId: 'ddoodle-sso-01',
      developerAppId: app.id,
      enabledModules: ['assignments', 'online_examinations'],
      allowedReportingScopes: ['assignment_submissions'],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    // Reject unregistered redirectUri
    await expect(
      initiatePartnerSsoLink({
        connectionId: connection.id,
        partnerExternalUserId: 'ddoodle-student-900',
        redirectUri: 'https://evil.example.net/phish',
        now,
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const initiated = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'ddoodle-student-900',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      ttlSeconds: 300,
      now,
    });

    expect(initiated.ssoStateRecord.stateHash).not.toBe(initiated.stateOnce);
    expect(initiated.ssoStateRecord.nonceHash).not.toBe(initiated.nonceOnce);

    // Reject expired SSO handshake
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: initiated.stateOnce,
        nonce: initiated.nonceOnce,
        userId: 'learner-1',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now: new Date(now.getTime() + 301 * 1000),
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // Reject wrong nonce
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: initiated.stateOnce,
        nonce: 'wrong-nonce',
        userId: 'learner-1',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Reject missing learner consent
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: initiated.stateOnce,
        nonce: initiated.nonceOnce,
        userId: 'learner-1',
        learnerConsentAccepted: false,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'LEARNER_CONSENT_REQUIRED' });

    // Reject non-member user
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: initiated.stateOnce,
        nonce: initiated.nonceOnce,
        userId: 'outsider-user',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Valid completion binds universal learner-1 account
    const link = await completePartnerSsoLink({
      connectionId: connection.id,
      state: initiated.stateOnce,
      nonce: initiated.nonceOnce,
      userId: 'learner-1',
      linkMethod: 'sso_oauth',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'learner-link-v1',
      now,
    });

    expect(link.userId).toBe('learner-1');
    expect(link.partnerExternalUserId).toBe('ddoodle-student-900');
    expect(link.status).toBe('active');
    expect(link.learnerConsentAccepted).toBe(true);

    // Replay of consumed SSO state rejected
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: initiated.stateOnce,
        nonce: initiated.nonceOnce,
        userId: 'learner-1',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // Cross-user takeover of same partnerExternalUserId rejected
    const secondInit = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'ddoodle-student-900',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: secondInit.stateOnce,
        nonce: secondInit.nonceOnce,
        userId: 'learner-2',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // Same user cannot bind a conflicting second external partner ID on same connection
    const conflictingInit = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'ddoodle-student-other',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    await expect(
      completePartnerSsoLink({
        connectionId: connection.id,
        state: conflictingInit.stateOnce,
        nonce: conflictingInit.nonceOnce,
        userId: 'learner-1',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'learner-link-v1',
        now,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    const userLinks = await listPartnerAccountLinksForUser('learner-1');
    expect(userLinks).toHaveLength(1);
    expect(userLinks[0]?.id).toBe(link.id);

    const events = await auditRepo.listRecent(20);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(initiated.stateOnce);
    expect(serialized).not.toContain(initiated.nonceOnce);
    expect(
      events.some(
        (e) =>
          e.eventType === 'integration.sso.linked' &&
          e.targetResourceId === link.id,
      ),
    ).toBe(true);
  });

  it('dispatches assignments and assessments selectively to targeted cohorts/learners without mutating personal schedules and enqueues signed webhooks', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app, webhook } = await seedInstitutionWithApp(now);

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'coaching_lms',
      partnerDisplayName: 'Coaching LMS Alpha',
      externalTenantId: 'coaching-batch-01',
      developerAppId: app.id,
      webhookEndpointId: webhook.endpoint.id,
      enabledModules: ['assignments', 'assessments'],
      allowedReportingScopes: ['assignment_submissions'],
      pilotMode: false,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    const cohort = await createInstitutionCohort({
      institutionId: institution.id,
      actorUserId: 'teacher-alpha',
      kind: 'batch',
      name: 'Physics Batch A',
      code: 'PHY-A',
      academicTerm: '2026-Q4',
      teacherUserIds: ['teacher-alpha'],
      studentUserIds: ['learner-1'],
    });

    const assignment = await createAcademicAssignment({
      institutionId: institution.id,
      actorUserId: 'teacher-alpha',
      cohortId: cohort.id,
      title: 'Wave Optics Problem Set',
      instructions: 'Submit written derivations or test attempt.',
      referenceKind: 'custom_task',
      permittedCompletionMethods: ['written_response'],
      maxPoints: 20,
      distributionTarget: {
        scope: 'cohort',
        cohortIds: [cohort.id],
        learnerUserIds: [],
      },
    });

    // Personal study plan owned by learner-1 must NEVER be modified by institutional dispatch
    const personalPlan = await createPersonalPlanInstance({
      ownerUserId: 'learner-1',
      sourcePlanId: null,
      sourceVersionNumber: null,
      title: 'Learner 1 Private Revision Schedule',
      objective: 'Self-paced study',
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      items: [
        {
          id: 'item-private-1',
          itemId: 'private-topic-1',
          title: 'Private Thermodynamics Review',
          syllabusId: null,
          subjectId: null,
          topicId: null,
          scheduledDate: '2026-12-04',
          durationMinutes: 45,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
          notes: 'Do not touch',
        },
      ],
    });
    const beforePlanSnapshot = structuredClone(personalPlan.items);

    // Reject empty/broadcast dispatch
    await expect(
      dispatchPartnerAssignmentOrAssessment({
        connectionId: connection.id,
        actorUserId: 'teacher-alpha',
        kind: 'assignment',
        sourceAssignmentId: assignment.id,
        targetCohortIds: [],
        targetLearnerUserIds: [],
        now,
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // Reject student dispatch
    await expect(
      dispatchPartnerAssignmentOrAssessment({
        connectionId: connection.id,
        actorUserId: 'learner-1',
        kind: 'assignment',
        sourceAssignmentId: assignment.id,
        targetCohortIds: [cohort.id],
        now,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const dispatch = await dispatchPartnerAssignmentOrAssessment({
      connectionId: connection.id,
      actorUserId: 'teacher-alpha',
      kind: 'assignment',
      sourceAssignmentId: assignment.id,
      targetCohortIds: [cohort.id],
      notes: 'Selective push to Physics Batch A',
      now,
    });

    expect(dispatch.targetedLearnerCount).toBe(1);
    expect(dispatch.targetCohortIds).toEqual([cohort.id]);
    expect(dispatch.webhookDeliveryId).toBeTruthy();

    // Verify learner-1 personal schedule untouched
    const reloadedPlan = await plannerRepo.getPersonalPlanInstanceById(
      personalPlan.id,
    );
    expect(reloadedPlan?.items).toEqual(beforePlanSnapshot);

    // Verify signed webhook delivery
    const deliveries = await developerRepo.listWebhookDeliveriesByApp(app.id);
    const delivery = deliveries.find((d) => d.id === dispatch.webhookDeliveryId);
    expect(delivery).toBeDefined();
    expect(delivery?.eventName).toBe('institution.assignment.created');
    const sigCheck = verifyWebhookSignature({
      signingSecret: webhook.endpoint.signingSecretHash,
      payloadJson: delivery!.payloadJson,
      signatureHeader: delivery!.signatureHeader,
      now,
    });
    expect(sigCheck.valid).toBe(true);

    // Also test selective assessment dispatch
    const bank = await createQuestionBank({
      scope: 'institution',
      ownerUserId: 'teacher-alpha',
      tenantId: institution.id,
      title: 'Inst Test Bank',
    });
    const q1 = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'teacher-alpha',
      questionType: 'single_choice_mcq',
      stemRichText: 'Unit of frequency?',
      options: [
        { id: 'hz', label: 'A', text: 'Hertz', isCorrect: true },
        { id: 'w', label: 'B', text: 'Watt', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Physics',
    });
    const testDraft = await createTestDraft({
      workspaceScope: 'institution',
      ownerUserId: 'teacher-alpha',
      tenantId: institution.id,
      title: 'Optics Checkpoint',
      overallDurationMinutes: 20,
      sections: [
        {
          id: 'sec-1',
          title: 'Main',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    const publishedSnap = await publishTestVersion(testDraft.id, {
      userId: 'teacher-alpha',
      tenantIds: [institution.id],
    });

    const assessmentDispatch = await dispatchPartnerAssignmentOrAssessment({
      connectionId: connection.id,
      actorUserId: 'teacher-alpha',
      kind: 'assessment',
      sourceTestId: testDraft.id,
      targetLearnerUserIds: ['learner-1', 'learner-2'],
      now,
    });
    expect(assessmentDispatch.targetedLearnerCount).toBe(2);
    expect(assessmentDispatch.publishedSnapshotId).toBe(publishedSnap.id);

    const allDispatches = await listDispatchesForConnection(
      connection.id,
      'teacher-alpha',
    );
    expect(allDispatches).toHaveLength(2);
  });

  it('serves candidate-safe partner learner attempt & result flows with zero pre-release leakage before manual release', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app } = await seedInstitutionWithApp(now);

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle Exams',
      externalTenantId: 'ddoodle-exams-01',
      developerAppId: app.id,
      enabledModules: ['online_examinations', 'assessments'],
      allowedReportingScopes: ['assignment_submissions', 'assessment_scores'],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    // Link learner-1 via SSO
    const sso = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'ddoodle-ext-learner-1',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    await completePartnerSsoLink({
      connectionId: connection.id,
      state: sso.stateOnce,
      nonce: sso.nonceOnce,
      userId: 'learner-1',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'learner-link-v1',
      now,
    });

    // Create published institutional test with manual review gate
    const bank = await createQuestionBank({
      scope: 'institution',
      ownerUserId: 'teacher-alpha',
      tenantId: institution.id,
      title: 'Exam Bank',
    });
    const q1 = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'teacher-alpha',
      questionType: 'single_choice_mcq',
      stemRichText: 'Speed of light in vacuum approx?',
      options: [
        { id: 'c1', label: 'A', text: '3e8 m/s', isCorrect: true },
        { id: 'c2', label: 'B', text: '3e5 m/s', isCorrect: false },
      ],
      answerKeySummary: 'A (3e8 m/s)',
      explanationRichText: 'Standard physical constant.',
      marks: 5,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Optics',
    });

    const draft = await createTestDraft({
      workspaceScope: 'institution',
      ownerUserId: 'teacher-alpha',
      tenantId: institution.id,
      title: 'Midterm Assessment',
      overallDurationMinutes: 30,
      evaluationMode: 'manual_teacher',
      resultReleasePolicy: 'manual_after_review',
      visibility: 'private',
      sections: [
        {
          id: 'sec-main',
          title: 'Part A',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    const snapshot = await publishTestVersion(draft.id, {
      userId: 'teacher-alpha',
      tenantIds: [institution.id],
    });

    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: draft.id,
      tenantId: institution.id,
      grantSource: 'institution_enrolment',
      grantedBy: 'teacher-alpha',
      status: 'active',
      startsAt: now.toISOString(),
      endsAt: null,
      usageLimit: null,
      idempotencyKey: `ent-p17-${draft.id}-learner-1`,
    });

    const lobbyTime = new Date('2026-12-02T10:05:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-1',
      workspaceScope: 'institution',
      tenantId: institution.id,
      mode: 'examination',
      now: lobbyTime,
    });
    const startTime = new Date('2026-12-02T10:06:00.000Z');
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: startTime,
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-main',
      questionSnapshotId: snapshot.sections[0]!.questions[0]!.snapshot.snapshotId,
      value: { selectedOptionIds: ['c1'] },
      now: startTime,
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      idempotencyKey: 'submit-p17-1',
      now: new Date('2026-12-02T10:15:00.000Z'),
    });

    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'teacher-alpha',
      now: new Date('2026-12-02T10:16:00.000Z'),
    });
    expect(evaluation.releaseStatus).toBe('unreleased');

    // Unlinked learner-2 blocked
    await expect(
      getPartnerLearnerAttemptResultFlow({
        connectionId: connection.id,
        actorUserId: 'learner-2',
        learnerUserId: 'learner-2',
        attemptId: lobby.id,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Before release: ZERO pre-release marks, answer keys, explanations, or rubrics leaked
    const preRelease = await getPartnerLearnerAttemptResultFlow({
      connectionId: connection.id,
      actorUserId: 'learner-1',
      learnerUserId: 'learner-1',
      attemptId: lobby.id,
    });
    expect(preRelease.partnerExternalUserId).toBe('ddoodle-ext-learner-1');
    expect(preRelease.personalRecordsIsolated).toBe(true);
    expect(preRelease.resultView.releaseStatus).toBe('unreleased');
    expect(preRelease.resultView.totalObtainedMarks).toBeUndefined();
    expect(preRelease.resultView.accuracyPercent).toBeUndefined();
    expect(preRelease.resultView.questionEvaluations).toBeUndefined();
    expect(preRelease.resultView.releasedQuestions).toBeUndefined();
    expect(preRelease.resultView.analytics).toBeUndefined();

    // Human review & explicit release
    await recordHumanEvaluationReview({
      evaluationId: evaluation.id,
      questionSnapshotId: snapshot.sections[0]!.questions[0]!.snapshot.snapshotId,
      actor: {
        userId: 'teacher-alpha',
        tenantIds: [institution.id],
        isAuthorizedExaminer: true,
      },
      awardedMarks: 5,
      comment: 'Verified correct answer.',
      approved: true,
      now: new Date('2026-12-02T10:20:00.000Z'),
    });
    await releaseEvaluationResult({
      evaluationId: evaluation.id,
      actor: {
        userId: 'teacher-alpha',
        tenantIds: [institution.id],
        isAuthorizedExaminer: true,
      },
      now: new Date('2026-12-02T10:21:00.000Z'),
    });

    const released = await getPartnerLearnerAttemptResultFlow({
      connectionId: connection.id,
      actorUserId: 'learner-1',
      learnerUserId: 'learner-1',
      attemptId: lobby.id,
    });
    expect(released.resultView.releaseStatus).toBe('released');
    expect(released.resultView.totalObtainedMarks).toBe(5);
    expect(released.resultView.releasedQuestions?.[0]?.answerKeySummary).toBe(
      'A (3e8 m/s)',
    );
  });

  it('scopes teacher partner reporting strictly to connection scopes intersected with active revocable learner consents and isolates personal data', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app } = await seedInstitutionWithApp(now);

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle Reports',
      externalTenantId: 'ddoodle-reports-01',
      developerAppId: app.id,
      enabledModules: ['assignments'],
      // Intentionally omits consented_study_plan_progress
      allowedReportingScopes: [
        'assignment_submissions',
        'consented_topic_mastery',
      ],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    const sso = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'ddoodle-rep-learner-1',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    await completePartnerSsoLink({
      connectionId: connection.id,
      state: sso.stateOnce,
      nonce: sso.nonceOnce,
      userId: 'learner-1',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'learner-link-v1',
      now,
    });

    // Private personal study plan must never appear in teacher partner reports
    await createPersonalPlanInstance({
      ownerUserId: 'learner-1',
      sourcePlanId: null,
      sourceVersionNumber: null,
      title: 'SUPER_PRIVATE_PERSONAL_PLAN_DO_NOT_LEAK',
      objective: 'Private notes',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      items: [],
    });

    const assignment = await createAcademicAssignment({
      institutionId: institution.id,
      actorUserId: 'teacher-alpha',
      title: 'Thermodynamics Worksheet',
      instructions: 'Write short answers.',
      referenceKind: 'custom_task',
      permittedCompletionMethods: ['written_response'],
      maxPoints: 25,
      distributionTarget: {
        scope: 'selected_learners',
        cohortIds: [],
        learnerUserIds: ['learner-1', 'learner-2'],
      },
    });
    await distributeAcademicAssignment({
      institutionId: institution.id,
      assignmentId: assignment.id,
      actorUserId: 'teacher-alpha',
      distributionTarget: {
        scope: 'selected_learners',
        cohortIds: [],
        learnerUserIds: ['learner-1', 'learner-2'],
      },
    });

    const sub = await submitAssignmentResponse({
      institutionId: institution.id,
      assignmentId: assignment.id,
      learnerUserId: 'learner-1',
      completionMethod: 'written_response',
      writtenResponse: 'First law of thermodynamics derivation.',
      now,
    });

    await evaluateAssignmentSubmission({
      institutionId: institution.id,
      assignmentId: assignment.id,
      submissionId: sub.id,
      evaluatorUserId: 'teacher-alpha',
      awardedPoints: 23,
      evaluatorFeedback: 'Clear derivation.',
      status: 'evaluated',
    });

    // 1. Before any personal-share consents
    const initialReport = await getPartnerTeacherScopedReport({
      connectionId: connection.id,
      actorUserId: 'teacher-alpha',
      assignmentId: assignment.id,
    });
    expect(initialReport.targetedLearnerCount).toBe(2);
    expect(initialReport.submittedCount).toBe(1);
    expect(initialReport.evaluatedCount).toBe(1);
    const l1Initial = initialReport.rows.find((r) => r.learnerUserId === 'learner-1');
    const l2Initial = initialReport.rows.find((r) => r.learnerUserId === 'learner-2');
    expect(l1Initial?.partnerExternalUserId).toBe('ddoodle-rep-learner-1');
    expect(l1Initial?.awardedPoints).toBe(23);
    expect(l1Initial?.consentedPersonalScopes).toEqual([]);
    expect(l1Initial?.privatePersonalDataExposed).toBe(false);
    expect(l2Initial?.partnerExternalUserId).toBeNull();
    expect(l2Initial?.submissionStatus).toBe('not_submitted');
    expect(JSON.stringify(initialReport)).not.toContain(
      'SUPER_PRIVATE_PERSONAL_PLAN_DO_NOT_LEAK',
    );

    // 2. Learner grants BOTH topic_mastery_summary & study_plan_progress,
    //    but connection ONLY permits consented_topic_mastery
    await grantPersonalShareConsent({
      institutionId: institution.id,
      learnerUserId: 'learner-1',
      scope: 'topic_mastery_summary',
    });
    await grantPersonalShareConsent({
      institutionId: institution.id,
      learnerUserId: 'learner-1',
      scope: 'study_plan_progress',
    });

    const consentedReport = await getPartnerTeacherScopedReport({
      connectionId: connection.id,
      actorUserId: 'teacher-alpha',
      assignmentId: assignment.id,
    });
    const l1Consented = consentedReport.rows.find(
      (r) => r.learnerUserId === 'learner-1',
    );
    expect(l1Consented?.consentedPersonalScopes).toEqual([
      'topic_mastery_summary',
    ]);

    // 3. Learner revokes topic_mastery_summary -> immediately disappears from report
    await revokePersonalShareConsent({
      institutionId: institution.id,
      learnerUserId: 'learner-1',
      scope: 'topic_mastery_summary',
    });
    const postRevokeReport = await getPartnerTeacherScopedReport({
      connectionId: connection.id,
      actorUserId: 'teacher-alpha',
      assignmentId: assignment.id,
    });
    expect(
      postRevokeReport.rows.find((r) => r.learnerUserId === 'learner-1')
        ?.consentedPersonalScopes,
    ).toEqual([]);

    // Student cannot fetch teacher report
    await expect(
      getPartnerTeacherScopedReport({
        connectionId: connection.id,
        actorUserId: 'learner-1',
        assignmentId: assignment.id,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('cascades token revocation cleanly on partner link or connection revocation, preserves universal personal data, and fails closed in FirestoreIntegrationRepository', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const { institution, app, cred } = await seedInstitutionWithApp(now);

    const connection = await registerInstitutionIntegrationConnection({
      institutionId: institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle Cascade',
      externalTenantId: 'ddoodle-cascade-01',
      developerAppId: app.id,
      enabledModules: ['assignments', 'assessments'],
      allowedReportingScopes: ['assignment_submissions'],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1.0',
      now,
    });

    const personalPlan = await createPersonalPlanInstance({
      ownerUserId: 'learner-1',
      sourcePlanId: null,
      sourceVersionNumber: null,
      title: 'Learner 1 Universal Personal Plan',
      objective: 'Kept forever even if integration revokes',
      startDate: '2026-12-01',
      endDate: '2026-12-20',
      items: [],
    });

    // Link learner-1 & learner-2
    const sso1 = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'dd-u1',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    const link1 = await completePartnerSsoLink({
      connectionId: connection.id,
      state: sso1.stateOnce,
      nonce: sso1.nonceOnce,
      userId: 'learner-1',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'learner-link-v1',
      now,
    });

    const sso2 = await initiatePartnerSsoLink({
      connectionId: connection.id,
      partnerExternalUserId: 'dd-u2',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      now,
    });
    await completePartnerSsoLink({
      connectionId: connection.id,
      state: sso2.stateOnce,
      nonce: sso2.nonceOnce,
      userId: 'learner-2',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'learner-link-v1',
      now,
    });

    // Issue learner-1 OAuth authorization_code token and app-level client_credentials token
    const verifier = 'ddoodle-pkce-verifier-minimum-43-characters-long-0001';
    const challenge = computePkceS256Challenge(verifier);
    const authCode = await createOAuthAuthorizationCode({
      appId: app.id,
      userId: 'learner-1',
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      scopes: ['assignments:read', 'results:read'],
      codeChallenge: challenge,
      now,
    });
    const learner1Token = await exchangeOAuthAuthorizationCode({
      appId: app.id,
      credentialId: cred.credential.id,
      clientSecret: cred.clientSecretOnce,
      authorizationCode: authCode.authorizationCodeOnce,
      redirectUri: 'https://ddoodle.example.edu/oauth/callback',
      codeVerifier: verifier,
      now,
    });
    const clientCredToken = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: cred.credential.id,
      clientSecret: cred.clientSecretOnce,
      scopes: ['assignments:read'],
      now,
    });

    // Revoking learner-1 link revokes ONLY learner-1 tokens (client_credentials remains valid)
    const revokedLink1 = await revokePartnerAccountLink({
      linkId: link1.id,
      actorUserId: 'learner-1',
      now,
    });
    expect(revokedLink1.status).toBe('revoked');

    await expect(
      verifyBearerAccessToken({
        rawToken: learner1Token.accessTokenOnce,
        requiredScopes: ['assignments:read'],
        now,
      }),
    ).rejects.toMatchObject({ code: 'TOKEN_REVOKED' });

    const stillActiveClientCred = await verifyBearerAccessToken({
      rawToken: clientCredToken.accessTokenOnce,
      requiredScopes: ['assignments:read'],
      now,
    });
    expect(stillActiveClientCred.appId).toBe(app.id);

    // Universal personal plan untouched after link revocation
    expect(
      (await plannerRepo.getPersonalPlanInstanceById(personalPlan.id))?.title,
    ).toBe('Learner 1 Universal Personal Plan');

    // Revoking the institution integration connection cascades to ALL remaining links & tokens
    const cascade = await revokeInstitutionIntegrationConnection({
      connectionId: connection.id,
      actorUserId: 'admin-alpha',
      revocationReason: 'Pilot concluded',
      now,
    });
    expect(cascade.connection.status).toBe('revoked');
    expect(cascade.revokedLinkCount).toBe(1); // learner-2 link
    expect(cascade.revokedTokenCount).toBe(1); // clientCredToken

    await expect(
      verifyBearerAccessToken({
        rawToken: clientCredToken.accessTokenOnce,
        requiredScopes: ['assignments:read'],
        now,
      }),
    ).rejects.toMatchObject({ code: 'TOKEN_REVOKED' });

    // Further SSO / dispatch / reporting calls fail closed with INTEGRATION_REVOKED
    await expect(
      initiatePartnerSsoLink({
        connectionId: connection.id,
        partnerExternalUserId: 'dd-u3',
        redirectUri: 'https://ddoodle.example.edu/oauth/callback',
        now,
      }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_REVOKED' });

    await expect(
      dispatchPartnerAssignmentOrAssessment({
        connectionId: connection.id,
        actorUserId: 'teacher-alpha',
        kind: 'assignment',
        sourceAssignmentId: 'assign-any',
        targetLearnerUserIds: ['learner-1'],
        now,
      }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_REVOKED' });

    const monitoring = await getIntegrationMonitoringSummary(
      connection.id,
      'admin-alpha',
    );
    expect(monitoring.status).toBe('revoked');
    expect(monitoring.activeAccountLinksCount).toBe(0);
    expect(monitoring.revokedAccountLinksCount).toBe(2);

    // Fail-closed unconfigured FirestoreIntegrationRepository
    const firestoreRepo = new FirestoreIntegrationRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.getConnectionById(connection.id),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.listAccountLinksByUser('learner-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.listDispatchesByConnection(connection.id),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
  });
});

function createIntegrationSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-admin-alpha': {
      uid: 'admin-alpha',
      email: 'admin-alpha@studybuddy.test',
      displayName: 'Admin Alpha',
    },
    'cookie-teacher-alpha': {
      uid: 'teacher-alpha',
      email: 'teacher-alpha@studybuddy.test',
      displayName: 'Teacher Alpha',
    },
    'cookie-learner-1': {
      uid: 'learner-1',
      email: 'learner1@studybuddy.test',
      displayName: 'Learner One',
    },
    'cookie-learner-2': {
      uid: 'learner-2',
      email: 'learner2@studybuddy.test',
      displayName: 'Learner Two',
    },
    'cookie-outsider': {
      uid: 'outsider-user',
      email: 'outsider@studybuddy.test',
      displayName: 'Outsider User',
    },
  };

  return {
    providerName: 'mock-integration-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-admin-alpha';
    },
    async verifySessionCookie(sessionCookie) {
      const matched = users[sessionCookie];
      if (!matched) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: matched.uid,
        email: matched.email,
        emailVerified: true,
        displayName: matched.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function makeIntegrationAuthedHeaders(
  cookie: string,
  includeCsrf = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${cookie}`,
    'content-type': 'application/json',
  };
  if (includeCsrf) {
    headers.origin = 'http://localhost:3000';
    headers.host = 'localhost:3000';
    headers['x-studybuddy-csrf'] = '1';
  }
  return headers;
}

describe('Phase 17 — DD-oodle Integration API Routes & /app/integrations Portal UI (P17-02)', () => {
  let integrationRepo: MemoryIntegrationRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let developerRepo: MemoryDeveloperRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    integrationRepo = new MemoryIntegrationRepository();
    institutionRepo = new MemoryInstitutionRepository();
    developerRepo = new MemoryDeveloperRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(
      createSessionService(createIntegrationSessionAdapter()),
    );
    setIntegrationRepositoryForTesting(integrationRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setDeveloperRepositoryForTesting(developerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setIntegrationRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setDeveloperRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  async function seedPortalScenario() {
    const now = new Date('2026-12-02T12:00:00.000Z');
    const { institution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'admin-alpha',
        name: 'Alpha DD-oodle Academy',
        slug: 'alpha-ddoodle-academy',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'teacher-alpha',
        roles: ['teacher'],
        status: 'active',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-1',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-2',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    const { institution: otherInstitution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'outsider-user',
        name: 'Beta Academy',
        slug: 'beta-academy',
      },
      institutionRepo,
      now,
    );

    const cohort = await createInstitutionCohort(
      {
        institutionId: institution.id,
        actorUserId: 'teacher-alpha',
        kind: 'batch',
        name: 'Physics Bridge Batch',
        code: 'PHY-BR-1',
        academicTerm: '2026-Q4',
        teacherUserIds: ['teacher-alpha'],
        studentUserIds: ['learner-1'],
      },
      institutionRepo,
      now,
    );

    const assignment = await createAcademicAssignment(
      {
        institutionId: institution.id,
        actorUserId: 'teacher-alpha',
        cohortId: cohort.id,
        title: 'DD-oodle Kinematics Problem Set',
        instructions: 'Submit workings before the closing window.',
        referenceKind: 'custom_task',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 100,
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort.id],
          learnerUserIds: [],
        },
      },
      institutionRepo,
    );
    await distributeAcademicAssignment(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-alpha',
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort.id],
          learnerUserIds: [],
        },
      },
      institutionRepo,
    );
    const sub = await submitAssignmentResponse(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        learnerUserId: 'learner-1',
        completionMethod: 'written_response',
        writtenResponse: 'v = u + at solved cleanly.',
        now,
      },
      institutionRepo,
    );
    await evaluateAssignmentSubmission(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        submissionId: sub.id,
        evaluatorUserId: 'teacher-alpha',
        awardedPoints: 92,
        evaluatorFeedback: 'Clear derivation.',
        status: 'evaluated',
      },
      institutionRepo,
    );

    const qb = await createQuestionBank({
      scope: 'institution',
      tenantId: institution.id,
      ownerUserId: 'teacher-alpha',
      title: 'Alpha DD-oodle Bank',
    });
    const q1 = await createQuestionEntry({
      bankId: qb.id,
      ownerUserId: 'teacher-alpha',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is SI unit of force?',
      options: [
        { id: 'opt_a', label: 'A', text: 'Newton', isCorrect: true },
        { id: 'opt_b', label: 'B', text: 'Joule', isCorrect: false },
      ],
      answerKeySummary: 'A (Newton)',
      explanationRichText: 'Newton is kg*m/s^2.',
      marks: 10,
      negativeMarks: 0,
      difficulty: 'easy',
      sourceAttribution: 'Physics',
    });
    const testDraft = await createTestDraft({
      workspaceScope: 'institution',
      tenantId: institution.id,
      ownerUserId: 'teacher-alpha',
      title: 'Alpha Mechanics Check',
      overallDurationMinutes: 20,
      evaluationMode: 'manual_teacher',
      resultReleasePolicy: 'manual_after_review',
      visibility: 'private',
      sections: [
        {
          id: 'sec-main',
          title: 'Part A',
          order: 1,
          questionRefs: [{ bankId: qb.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    const publishedSnapshot = await publishTestVersion(testDraft.id, {
      userId: 'teacher-alpha',
      tenantIds: [institution.id],
    });

    await grantEntitlementIdempotent(
      {
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: testDraft.id,
        tenantId: institution.id,
        grantSource: 'institution_enrolment',
        grantedBy: 'teacher-alpha',
        status: 'active',
        startsAt: now.toISOString(),
        endsAt: null,
        usageLimit: null,
        idempotencyKey: 'ent-alpha-1',
      },
      entitlementRepo,
    );

    const personalPlan = await createPersonalPlanInstance(
      {
        ownerUserId: 'learner-1',
        sourcePlanId: null,
        sourceVersionNumber: null,
        title: 'Learner 1 Protected Personal Plan',
        objective: 'Personal Mastery',
        startDate: '2026-12-01',
        endDate: '2026-12-15',
        items: [
          {
            id: 'personal-item-1',
            itemId: 'topic-thermo-1',
            title: 'Own revision notes',
            syllabusId: null,
            subjectId: null,
            topicId: null,
            scheduledDate: '2026-12-03',
            durationMinutes: 30,
            recurrence: 'none',
            status: 'not_started',
            completionPercent: 0,
            actualMinutesSpent: 0,
            confidenceScore: null,
            notes: 'Keep private',
          },
        ],
      },
      plannerRepo,
    );

    const app = await registerDeveloperApp(
      {
        ownerUserId: 'admin-alpha',
        tenantId: institution.id,
        name: 'DD-oodle Bridge App',
        environment: 'production',
        redirectUris: ['https://ddoodle.example.edu/sso/callback'],
        allowedScopes: ['assignments:read', 'results:read', 'webhooks:manage'],
        now,
      },
      developerRepo,
      institutionRepo,
    );
    const foreignApp = await registerDeveloperApp(
      {
        ownerUserId: 'outsider-user',
        tenantId: otherInstitution.id,
        name: 'Foreign Beta App',
        environment: 'production',
        redirectUris: ['https://beta.example.edu/sso/callback'],
        allowedScopes: ['assignments:read'],
        now,
      },
      developerRepo,
      institutionRepo,
    );
    const webhookEndpoint = await registerWebhookEndpoint(
      {
        appId: app.id,
        actorUserId: 'admin-alpha',
        url: 'https://ddoodle.example.edu/webhooks',
        subscribedEvents: ['institution.assignment.created'],
        now,
      },
      developerRepo,
    );

    return {
      institution,
      otherInstitution,
      cohort,
      assignment,
      testDraft,
      publishedSnapshot,
      personalPlan,
      app,
      foreignApp,
      webhookEndpoint,
    };
  }

  it('enforces auth (401), CSRF (403), fail-closed 503, strict validation (400), pilot/learner consent (403), and cross-tenant guards across all 4 integration routes', async () => {
    const seed = await seedPortalScenario();

    // 1. Unauthenticated requests -> 401 with Cache-Control: no-store
    const unauthConns = await connectionsGet(
      new NextRequest('http://localhost:3000/api/workspace/integrations/connections'),
    );
    expect(unauthConns.status).toBe(401);
    expect(unauthConns.headers.get('cache-control')).toBe('no-store');

    const unauthSso = await ssoGet(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso'),
    );
    expect(unauthSso.status).toBe(401);

    const unauthDispatch = await dispatchGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch?connectionId=c1',
      ),
    );
    expect(unauthDispatch.status).toBe(401);

    const unauthReports = await reportsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=c1',
      ),
    );
    expect(unauthReports.status).toBe(401);

    // 2. Missing CSRF header on POST -> 403
    const noCsrfConn = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false),
          body: JSON.stringify({ action: 'revoke_connection', connectionId: 'c1' }),
        },
      ),
    );
    expect(noCsrfConn.status).toBe(403);

    const noCsrfSso = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', false),
        body: JSON.stringify({ action: 'revoke_link', linkId: 'lnk-1' }),
      }),
    );
    expect(noCsrfSso.status).toBe(403);

    const noCsrfDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false),
          body: JSON.stringify({
            connectionId: 'c1',
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetCohortIds: [seed.cohort.id],
          }),
        },
      ),
    );
    expect(noCsrfDispatch.status).toBe(403);

    // 3. Fail-closed 503 when FirestoreIntegrationRepository is unconfigured
    setIntegrationRepositoryForTesting(new FirestoreIntegrationRepository());
    const unconfiguredConns = await connectionsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(unconfiguredConns.status).toBe(503);
    expect((await unconfiguredConns.json()).error.code).toBe(
      'PERSISTENCE_NOT_CONFIGURED',
    );
    const unconfiguredReports = await reportsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=c1',
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(unconfiguredReports.status).toBe(503);
    setIntegrationRepositoryForTesting(integrationRepo);

    // 4. .strict() payload rejection & missing query validation -> 400
    const strictReject = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle Bridge',
            externalTenantId: 'dd-tenant-1',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0',
            unexpectedField: 'attack',
          }),
        },
      ),
    );
    expect(strictReject.status).toBe(400);

    const missingDispatchConn = await dispatchGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(missingDispatchConn.status).toBe(400);

    // 5. Missing pilot consent -> 403 PILOT_CONSENT_REQUIRED
    const missingPilotConsent = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle Bridge',
            externalTenantId: 'dd-tenant-1',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: false,
            pilotConsentPolicyVersion: 'v1.0',
          }),
        },
      ),
    );
    expect(missingPilotConsent.status).toBe(403);
    expect((await missingPilotConsent.json()).error.code).toBe(
      'PILOT_CONSENT_REQUIRED',
    );

    // 6. Non-admin teacher blocked from registering connection & cross-tenant developerAppId blocked -> 403
    const teacherRegister = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle Bridge',
            externalTenantId: 'dd-tenant-1',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0',
          }),
        },
      ),
    );
    expect(teacherRegister.status).toBe(403);

    const crossTenantBind = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle Cross-Tenant',
            externalTenantId: 'dd-tenant-1',
            developerAppId: seed.foreignApp.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0',
          }),
        },
      ),
    );
    expect(crossTenantBind.status).toBe(403);

    // Outsider denied GET connections for Alpha institution
    const outsiderGet = await connectionsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/connections?institutionId=${seed.institution.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-outsider', false) },
      ),
    );
    expect(outsiderGet.status).toBe(403);

    // 7. Non-leaking 404 on unknown connectionId / linkId across routes
    const unknownConnId = 'intconn_unknown_999';
    const notFoundSsoInit = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: unknownConnId,
          partnerExternalUserId: 'dd-u-missing',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(notFoundSsoInit.status).toBe(404);
    expect(notFoundSsoInit.headers.get('cache-control')).toBe('no-store');
    const notFoundSsoBody = await notFoundSsoInit.json();
    expect(notFoundSsoBody.error.code).toBe('NOT_FOUND');
    expect(notFoundSsoBody.error.message).not.toContain(unknownConnId);

    const notFoundRevokeLink = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'revoke_link',
          linkId: 'intlink_unknown_999',
        }),
      }),
    );
    expect(notFoundRevokeLink.status).toBe(404);
    expect((await notFoundRevokeLink.json()).error.message).not.toContain(
      'intlink_unknown_999',
    );

    const notFoundDispatch = await dispatchGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/dispatch?connectionId=${unknownConnId}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(notFoundDispatch.status).toBe(404);
    expect((await notFoundDispatch.json()).error.message).not.toContain(
      unknownConnId,
    );

    const notFoundReport = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=${unknownConnId}`,
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(notFoundReport.status).toBe(404);
    expect((await notFoundReport.json()).error.message).not.toContain(
      unknownConnId,
    );

    // 8. Disabled module capability fails closed with 403 & revoke_link route revokes cleanly
    const limitedConnResp = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'coaching_lms',
            partnerName: 'Assignments-Only Coaching LMS',
            externalTenantId: 'coach-assignments-only',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0',
          }),
        },
      ),
    );
    expect(limitedConnResp.status).toBe(201);
    const limitedConnId = (await limitedConnResp.json()).connection.id as string;

    const disabledModuleDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId: limitedConnId,
            kind: 'assessment',
            sourceTestId: seed.testDraft.id,
            targetCohortIds: [seed.cohort.id],
          }),
        },
      ),
    );
    expect(disabledModuleDispatch.status).toBe(403);
    expect((await disabledModuleDispatch.json()).error.code).toBe('FORBIDDEN');

    const initForRevoke = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: limitedConnId,
          partnerExternalUserId: 'coach-student-revokable',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(initForRevoke.status).toBe(201);
    const initRevokeBody = await initForRevoke.json();
    const completeForRevoke = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: limitedConnId,
          state: initRevokeBody.stateOnce,
          nonce: initRevokeBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(completeForRevoke.status).toBe(201);
    const revokableLinkId = (await completeForRevoke.json()).link.id as string;

    const revokeLinkResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'revoke_link',
          linkId: revokableLinkId,
        }),
      }),
    );
    expect(revokeLinkResp.status).toBe(200);
    expect(revokeLinkResp.headers.get('cache-control')).toBe('no-store');
    expect((await revokeLinkResp.json()).link.status).toBe('revoked');
    expect(
      (await plannerRepo.getPersonalPlanInstanceById(seed.personalPlan.id))
        ?.title,
    ).toBe('Learner 1 Protected Personal Plan');
  });

  it('executes full end-to-end API flow: connection, SSO linking, selective dispatch, zero pre-release leakage, consent-scoped report, monitoring, and cascading revocation', async () => {
    const seed = await seedPortalScenario();

    // 1. Register connection as admin -> 201
    const regResp = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle Campus Bridge',
            externalTenantId: 'ddoodle-alpha-campus',
            developerAppId: seed.app.id,
            webhookEndpointId: seed.webhookEndpoint.endpoint.id,
            enabledModules: [
              'assignments',
              'assessments',
              'online_examinations',
            ],
            allowedReportingScopes: [
              'assignment_submissions',
              'assessment_scores',
              'consented_topic_mastery',
            ],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0-pilot',
            pilotMode: true,
          }),
        },
      ),
    );
    expect(regResp.status).toBe(201);
    expect(regResp.headers.get('cache-control')).toBe('no-store');
    const regBody = await regResp.json();
    const connectionId = regBody.connection.id as string;
    expect(regBody.connection.pilotMode).toBe(true);

    // Duplicate active connection -> 409 CONFLICT
    const dupResp = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'Duplicate DD-oodle',
            externalTenantId: 'ddoodle-alpha-campus',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'v1.0-pilot',
          }),
        },
      ),
    );
    expect(dupResp.status).toBe(409);

    // GET connections without institutionId aggregates for teacher/admin
    const listConnsResp = await connectionsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(listConnsResp.status).toBe(200);
    const listConnsBody = await listConnsResp.json();
    expect(listConnsBody.connections).toHaveLength(1);
    expect(listConnsBody.connections[0].id).toBe(connectionId);

    // 2. SSO handshake initiation -> returns stateOnce & nonceOnce (no stateHash/nonceHash)
    const initSsoResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId,
          partnerExternalUserId: 'ddoodle-student-001',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(initSsoResp.status).toBe(201);
    const initSsoBody = await initSsoResp.json();
    expect(initSsoBody.stateOnce).toBeTruthy();
    expect(initSsoBody.nonceOnce).toBeTruthy();
    expect(initSsoBody.stateHash).toBeUndefined();
    expect(initSsoBody.nonceHash).toBeUndefined();

    // Reject missing learner consent -> 403 LEARNER_CONSENT_REQUIRED
    const rejectConsentResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId,
          state: initSsoBody.stateOnce,
          nonce: initSsoBody.nonceOnce,
          learnerConsentAccepted: false,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(rejectConsentResp.status).toBe(403);
    expect((await rejectConsentResp.json()).error.code).toBe(
      'LEARNER_CONSENT_REQUIRED',
    );

    // Complete SSO link with explicit consent -> 201
    const completeSsoResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId,
          state: initSsoBody.stateOnce,
          nonce: initSsoBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
          linkMethod: 'sso_oauth',
        }),
      }),
    );
    expect(completeSsoResp.status).toBe(201);
    const completeSsoBody = await completeSsoResp.json();
    expect(completeSsoBody.link.userId).toBe('learner-1');

    // Replay consumed SSO state -> 409 CONFLICT
    const replaySsoResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId,
          state: initSsoBody.stateOnce,
          nonce: initSsoBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(replaySsoResp.status).toBe(409);

    // Different user claiming same partnerExternalUserId -> 409 IDENTITY_CONFLICT
    const conflictInit = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-2', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId,
          partnerExternalUserId: 'ddoodle-student-001',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(conflictInit.status).toBe(201);
    const conflictInitBody = await conflictInit.json();
    const conflictComplete = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-2', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId,
          state: conflictInitBody.stateOnce,
          nonce: conflictInitBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(conflictComplete.status).toBe(409);
    expect((await conflictComplete.json()).error.code).toBe(
      'IDENTITY_CONFLICT',
    );

    // GET /sso lists learner-1's links
    const ssoListResp = await ssoGet(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', false),
      }),
    );
    expect(ssoListResp.status).toBe(200);
    expect((await ssoListResp.json()).links).toHaveLength(1);

    // 3. Selective dispatch: rejects empty targets (400), accepts targeted cohort (201)
    const emptyTargetDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId,
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetCohortIds: [],
            targetLearnerUserIds: [],
          }),
        },
      ),
    );
    expect(emptyTargetDispatch.status).toBe(400);

    const dispatchResp = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId,
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetCohortIds: [seed.cohort.id],
            externalCourseRef: 'ddoodle-phy-101',
          }),
        },
      ),
    );
    expect(dispatchResp.status).toBe(201);
    const dispatchBody = await dispatchResp.json();
    expect(dispatchBody.dispatch.targetedLearnerCount).toBe(1);
    expect(dispatchBody.dispatch.webhookDeliveryId).toBeTruthy();

    // PersonalPlanInstance items remain completely untouched
    const planAfterDispatch = await plannerRepo.getPersonalPlanInstanceById(
      seed.personalPlan.id,
    );
    expect(planAfterDispatch?.items).toHaveLength(1);
    expect(planAfterDispatch?.items[0]?.id).toBe('personal-item-1');

    // GET /dispatch lists dispatch
    const dispatchesListResp = await dispatchGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/dispatch?connectionId=${connectionId}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(dispatchesListResp.status).toBe(200);
    expect((await dispatchesListResp.json()).dispatches).toHaveLength(1);

    // 4. Learner attempt result flow: candidate-safe pre-release & post-release
    const lobbyTime = new Date('2026-12-02T12:05:00.000Z');
    const lobby = await enterWaitingLobby(
      {
        publishedSnapshotId: seed.publishedSnapshot.id,
        ownerUserId: 'learner-1',
        workspaceScope: 'institution',
        tenantId: seed.institution.id,
        mode: 'examination',
        now: lobbyTime,
      },
      attemptRepo,
      assessmentRepo,
      entitlementRepo,
    );
    const startTime = new Date('2026-12-02T12:06:00.000Z');
    await startAttemptFromLobby(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        now: startTime,
      },
      attemptRepo,
    );
    const snapshotQuestionId =
      seed.publishedSnapshot.sections[0]!.questions[0]!.snapshot.snapshotId;
    await saveAttemptAnswer(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        sectionId: 'sec-main',
        questionSnapshotId: snapshotQuestionId,
        value: { selectedOptionIds: ['opt_a'] },
        now: startTime,
      },
      attemptRepo,
      assessmentRepo,
    );
    await submitAttemptIdempotent(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        idempotencyKey: 'submit-p17-02-api',
        now: new Date('2026-12-02T12:15:00.000Z'),
      },
      attemptRepo,
      assessmentRepo,
    );
    const evaluation = await evaluateSubmittedAttempt(
      {
        attemptId: lobby.id,
        actorUserId: 'teacher-alpha',
        now: new Date('2026-12-02T12:16:00.000Z'),
      },
      evaluationRepo,
      attemptRepo,
      assessmentRepo,
    );

    // Before release: score withheld
    const preReleaseResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=learner_result&connectionId=${connectionId}&attemptId=${lobby.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-learner-1', false) },
      ),
    );
    expect(preReleaseResp.status).toBe(200);
    const preReleaseBody = await preReleaseResp.json();
    expect(preReleaseBody.flow.resultView.releaseStatus).toBe('unreleased');
    expect(preReleaseBody.flow.resultView.totalObtainedMarks).toBeUndefined();
    expect(JSON.stringify(preReleaseBody)).not.toContain('opt_a');

    // Human review + Release & verify score returned with personalRecordsIsolated=true
    await recordHumanEvaluationReview({
      evaluationId: evaluation.id,
      questionSnapshotId: snapshotQuestionId,
      actor: {
        userId: 'teacher-alpha',
        tenantIds: [seed.institution.id],
        isAuthorizedExaminer: true,
      },
      awardedMarks: 10,
      comment: 'Verified correct.',
      approved: true,
      now: new Date('2026-12-02T12:18:00.000Z'),
    });
    await releaseEvaluationResult({
      evaluationId: evaluation.id,
      actor: {
        userId: 'teacher-alpha',
        tenantIds: [seed.institution.id],
        isAuthorizedExaminer: true,
      },
      now: new Date('2026-12-02T12:20:00.000Z'),
    });
    const releasedResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=learner_result&connectionId=${connectionId}&attemptId=${lobby.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-learner-1', false) },
      ),
    );
    expect(releasedResp.status).toBe(200);
    const releasedBody = await releasedResp.json();
    expect(releasedBody.flow.resultView.releaseStatus).toBe('released');
    expect(releasedBody.flow.resultView.totalObtainedMarks).toBe(10);
    expect(releasedBody.flow.personalRecordsIsolated).toBe(true);

    // 5. Teacher scoped report reflects active & revoked personal share consent
    await grantPersonalShareConsent(
      {
        learnerUserId: 'learner-1',
        institutionId: seed.institution.id,
        scope: 'topic_mastery_summary',
      },
      institutionRepo,
    );
    const reportWithConsentResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=teacher_report&connectionId=${connectionId}&assignmentId=${seed.assignment.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(reportWithConsentResp.status).toBe(200);
    const reportWithConsentBody = await reportWithConsentResp.json();
    expect(
      reportWithConsentBody.report.rows[0].consentedPersonalScopes,
    ).toContain('topic_mastery_summary');
    expect(
      reportWithConsentBody.report.rows[0].privatePersonalDataExposed,
    ).toBe(false);

    await revokePersonalShareConsent(
      {
        institutionId: seed.institution.id,
        learnerUserId: 'learner-1',
        scope: 'topic_mastery_summary',
      },
      institutionRepo,
    );
    const reportAfterRevokeResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=teacher_report&connectionId=${connectionId}&assignmentId=${seed.assignment.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(reportAfterRevokeResp.status).toBe(200);
    const reportAfterRevokeBody = await reportAfterRevokeResp.json();
    expect(reportAfterRevokeBody.report.rows[0].consentedPersonalScopes).toEqual(
      [],
    );

    // 6. Monitoring endpoint returns counters with zero signing secrets or PII
    const monitoringResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=${connectionId}`,
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(monitoringResp.status).toBe(200);
    const monitoringBody = await monitoringResp.json();
    expect(monitoringBody.summary.activeAccountLinksCount).toBe(1);
    expect(monitoringBody.summary.dispatchesCount).toBe(1);
    expect(monitoringBody.summary.webhookDeliveryCounts.pending).toBe(1);
    expect(JSON.stringify(monitoringBody)).not.toContain(
      seed.webhookEndpoint.signingSecretOnce,
    );

    // 7. Revoke connection -> cascading link/token invalidation, personal data untouched
    const revokeConnResp = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'revoke_connection',
            connectionId,
            revocationReason: 'Pilot completed cleanly',
          }),
        },
      ),
    );
    expect(revokeConnResp.status).toBe(200);
    const revokeConnBody = await revokeConnResp.json();
    expect(revokeConnBody.connection.status).toBe('revoked');
    expect(revokeConnBody.revokedLinkCount).toBe(1);

    const postRevokeDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId,
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetCohortIds: [seed.cohort.id],
          }),
        },
      ),
    );
    expect(postRevokeDispatch.status).toBe(403);
    expect((await postRevokeDispatch.json()).error.code).toBe(
      'INTEGRATION_REVOKED',
    );

    expect(
      (await plannerRepo.getPersonalPlanInstanceById(seed.personalPlan.id))
        ?.title,
    ).toBe('Learner 1 Protected Personal Plan');
  });

  it('wires /app/integrations into buildLearnerWorkspaceNav and renders IntegrationsPortalView safely via SSR with zero #hex literals and zero @/server/ client imports', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/integrations',
    );
    const igItem = navItems.find((item) => item.href === '/app/integrations');
    expect(igItem).toBeDefined();
    expect(igItem?.label).toBe('Partner Integrations');
    expect(igItem?.shortLabel).toBe('IG');
    expect(igItem?.active).toBe(true);

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'admin-alpha',
          institutions: [
            {
              id: 'inst_alpha',
              name: 'Alpha DD-oodle Academy',
              roles: ['institution_admin', 'teacher'],
            },
          ],
          initialConnections: [
            {
              id: 'intconn_1',
              schemaVersion: 1,
              institutionId: 'inst_alpha',
              partnerKind: 'ddoodle',
              partnerDisplayName: 'DD-oodle Campus Bridge',
              externalTenantId: 'ddoodle-alpha',
              developerAppId: 'devapp_1',
              webhookEndpointId: 'whk_1',
              enabledModules: ['assignments', 'assessments'],
              allowedReportingScopes: ['assignment_submissions'],
              pilotMode: true,
              pilotConsentAcceptedByUserId: 'admin-alpha',
              pilotConsentAcceptedAt: '2026-12-02T12:00:00.000Z',
              pilotConsentPolicyVersion: 'v1.0-pilot',
              status: 'active',
              createdByUserId: 'admin-alpha',
              createdAt: '2026-12-02T12:00:00.000Z',
              updatedAt: '2026-12-02T12:00:00.000Z',
              revokedAt: null,
              revokedByUserId: null,
              revocationReason: null,
            },
          ],
          initialLinks: [
            {
              id: 'link_1',
              schemaVersion: 1,
              connectionId: 'intconn_1',
              institutionId: 'inst_alpha',
              userId: 'admin-alpha',
              partnerKind: 'ddoodle',
              externalTenantId: 'ddoodle-alpha',
              partnerExternalUserId: 'dd-user-1',
              linkMethod: 'sso_oauth',
              learnerConsentAccepted: true,
              learnerConsentGrantedAt: '2026-12-02T12:05:00.000Z',
              learnerConsentPolicyVersion: 'v1.0-learner',
              status: 'active',
              linkedAt: '2026-12-02T12:05:00.000Z',
              revokedAt: null,
              revokedByUserId: null,
              updatedAt: '2026-12-02T12:05:00.000Z',
            },
          ],
          initialDispatches: [
            {
              id: 'disp_1',
              schemaVersion: 1,
              connectionId: 'intconn_1',
              institutionId: 'inst_alpha',
              kind: 'assignment',
              sourceAssignmentId: 'asg_1',
              sourceTestId: null,
              publishedSnapshotId: null,
              targetCohortIds: ['coh_1'],
              targetLearnerUserIds: [],
              targetedLearnerCount: 12,
              webhookDeliveryId: 'wdel_1',
              dispatchedByUserId: 'admin-alpha',
              dispatchedAt: '2026-12-02T12:10:00.000Z',
              notes: 'Cohort dispatch',
            },
          ],
          initialMonitoring: {
            connectionId: 'intconn_1',
            institutionId: 'inst_alpha',
            partnerKind: 'ddoodle',
            status: 'active',
            pilotMode: true,
            activeAccountLinksCount: 1,
            revokedAccountLinksCount: 0,
            dispatchesCount: 1,
            webhookDeliveryCounts: {
              pending: 1,
              retrying: 0,
              delivered: 2,
              deadLetter: 0,
            },
            recentEvents: [],
          },
          persistenceConfigured: true,
        }),
      ),
    );
    expect(populatedHtml).toContain('Partner Integrations');
    expect(populatedHtml).toContain('DD-oodle Campus Bridge');
    expect(populatedHtml).toContain('Disconnect &amp; Revoke All Tokens');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'learner-1',
          institutions: [],
          initialConnections: [],
          initialLinks: [],
          persistenceConfigured: false,
          initialError: 'Sample error banner',
        }),
      ),
    );
    expect(emptyHtml).toContain('Integration persistence is not configured');
    expect(emptyHtml).toContain('No institutional DD-oodle or LMS integrations yet');
    expect(emptyHtml).toContain('Sample error banner');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Static hygiene assertions on client files & route path
    const clientFiles = [
      path.join(process.cwd(), 'src/components/workspace/IntegrationsPortalView.tsx'),
      path.join(process.cwd(), 'src/components/workspace/integrationClientTypes.ts'),
    ];
    for (const filePath of clientFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).not.toContain('@/server/');
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
    expect(
      fs.existsSync(
        path.join(process.cwd(), 'src/app/(app)/app/integrations/page.tsx'),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(process.cwd(), 'src/app/%28app%29')),
    ).toBe(false);
  });
});

describe('Phase 17 — DD-oodle & Coaching Integrations Resilience & Security Matrix (P17-03)', () => {
  let integrationRepo: MemoryIntegrationRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let developerRepo: MemoryDeveloperRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    integrationRepo = new MemoryIntegrationRepository();
    institutionRepo = new MemoryInstitutionRepository();
    developerRepo = new MemoryDeveloperRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(
      createSessionService(createIntegrationSessionAdapter()),
    );
    setIntegrationRepositoryForTesting(integrationRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setDeveloperRepositoryForTesting(developerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setIntegrationRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setDeveloperRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  async function seedResilienceFixture(
    now = new Date('2026-12-02T14:00:00.000Z'),
  ) {
    const { institution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'admin-alpha',
        name: 'Alpha Resilience Campus',
        slug: 'alpha-resilience-campus',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'teacher-alpha',
        roles: ['teacher'],
        status: 'active',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-1',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'admin-alpha',
        targetUserId: 'learner-2',
        roles: ['student'],
        status: 'active',
      },
      institutionRepo,
      now,
    );

    const { institution: foreignInstitution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'outsider-user',
        name: 'Foreign Beta Institute',
        slug: 'foreign-beta-institute',
      },
      institutionRepo,
      now,
    );

    const cohort = await createInstitutionCohort(
      {
        institutionId: institution.id,
        actorUserId: 'teacher-alpha',
        kind: 'batch',
        name: 'Batch Quantum',
        code: 'QTM-1',
        academicTerm: '2026-Q4',
        teacherUserIds: ['teacher-alpha'],
        studentUserIds: ['learner-1', 'learner-2'],
      },
      institutionRepo,
      now,
    );

    const assignment = await createAcademicAssignment(
      {
        institutionId: institution.id,
        actorUserId: 'teacher-alpha',
        cohortId: cohort.id,
        title: 'Quantum Mechanics Selective Sheet',
        instructions: 'Submit workings.',
        referenceKind: 'custom_task',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 50,
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort.id],
          learnerUserIds: [],
        },
      },
      institutionRepo,
    );
    await distributeAcademicAssignment(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-alpha',
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort.id],
          learnerUserIds: [],
        },
      },
      institutionRepo,
    );
    const submission = await submitAssignmentResponse(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        learnerUserId: 'learner-1',
        completionMethod: 'written_response',
        writtenResponse: 'Schrodinger solution.',
        now,
      },
      institutionRepo,
    );
    await evaluateAssignmentSubmission(
      {
        institutionId: institution.id,
        assignmentId: assignment.id,
        submissionId: submission.id,
        evaluatorUserId: 'teacher-alpha',
        awardedPoints: 48,
        evaluatorFeedback: 'Strong derivation.',
        status: 'evaluated',
      },
      institutionRepo,
    );

    const bank = await createQuestionBank({
      scope: 'institution',
      tenantId: institution.id,
      ownerUserId: 'teacher-alpha',
      title: 'Resilience Exam Bank',
    });
    const question = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'teacher-alpha',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is Planck constant symbol?',
      options: [
        { id: 'opt_h', label: 'A', text: 'h', isCorrect: true },
        { id: 'opt_k', label: 'B', text: 'k', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_ANSWER_KEY_A_PLANCK_H',
      explanationRichText: 'SECRET_EXPLANATION_TEXT_PLANCK_CONSTANT',
      rubricText: 'SECRET_RUBRIC_CRITERION_EXACT_SYMBOL',
      marks: 10,
      negativeMarks: 0,
      difficulty: 'easy',
      sourceAttribution: 'Quantum',
    });
    const testDraft = await createTestDraft({
      workspaceScope: 'institution',
      tenantId: institution.id,
      ownerUserId: 'teacher-alpha',
      title: 'Quantum Proctored Midterm',
      overallDurationMinutes: 30,
      evaluationMode: 'manual_teacher',
      resultReleasePolicy: 'manual_after_review',
      visibility: 'private',
      sections: [
        {
          id: 'sec-1',
          title: 'Core',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: question.id, mandatory: true },
          ],
        },
      ],
    });
    const snapshot = await publishTestVersion(testDraft.id, {
      userId: 'teacher-alpha',
      tenantIds: [institution.id],
    });
    await grantEntitlementIdempotent(
      {
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: testDraft.id,
        tenantId: institution.id,
        grantSource: 'institution_enrolment',
        grantedBy: 'teacher-alpha',
        status: 'active',
        startsAt: now.toISOString(),
        endsAt: null,
        usageLimit: null,
        idempotencyKey: `ent-resilience-${testDraft.id}`,
      },
      entitlementRepo,
    );

    const personalPlan = await createPersonalPlanInstance(
      {
        ownerUserId: 'learner-1',
        sourcePlanId: null,
        sourceVersionNumber: null,
        title: 'PRIVATE_LEARNER_STUDY_PLAN_TITLE_NEVER_LEAK',
        objective: 'PRIVATE_BOOKMARK_AND_PERSONAL_NOTES',
        startDate: '2026-12-01',
        endDate: '2026-12-30',
        items: [
          {
            id: 'private-item-alpha',
            itemId: 'topic-private-alpha',
            title: 'Private personal flashcards',
            syllabusId: null,
            subjectId: null,
            topicId: null,
            scheduledDate: '2026-12-05',
            durationMinutes: 45,
            recurrence: 'none',
            status: 'in_progress',
            completionPercent: 50,
            actualMinutesSpent: 20,
            confidenceScore: 4,
            notes: 'PRIVATE_NOTE_CONTENT_DO_NOT_OVERWRITE_OR_LEAK',
          },
        ],
      },
      plannerRepo,
    );

    const app = await registerDeveloperApp(
      {
        ownerUserId: 'admin-alpha',
        tenantId: institution.id,
        name: 'DD-oodle Resilience App',
        environment: 'production',
        tier: 'institution',
        redirectUris: ['https://ddoodle.example.edu/sso/callback'],
        allowedScopes: [
          'assignments:read',
          'tests:read',
          'attempts:read',
          'results:read',
          'webhooks:manage',
        ],
        now,
      },
      developerRepo,
      institutionRepo,
    );
    const cred = await issueDeveloperCredential(
      {
        appId: app.id,
        actorUserId: 'admin-alpha',
        scopes: app.allowedScopes,
        now,
      },
      developerRepo,
      institutionRepo,
    );
    const webhook = await registerWebhookEndpoint(
      {
        appId: app.id,
        actorUserId: 'admin-alpha',
        url: 'https://ddoodle.example.edu/webhooks/events',
        subscribedEvents: ['institution.assignment.created', 'test.published'],
        now,
      },
      developerRepo,
      institutionRepo,
    );
    const foreignApp = await registerDeveloperApp(
      {
        ownerUserId: 'outsider-user',
        tenantId: foreignInstitution.id,
        name: 'Foreign App',
        environment: 'production',
        tier: 'institution',
        redirectUris: ['https://foreign.example.edu/cb'],
        allowedScopes: ['assignments:read'],
        now,
      },
      developerRepo,
      institutionRepo,
    );

    return {
      now,
      institution,
      foreignInstitution,
      cohort,
      assignment,
      testDraft,
      snapshot,
      personalPlan,
      app,
      cred,
      webhook,
      foreignApp,
    };
  }

  it('enforces institution/learner consent, membership-before-status isolation on revoked foreign connections, and SSO expiry/replay/identity-conflict guards', async () => {
    const seed = await seedResilienceFixture();

    // Missing pilotConsentPolicyVersion fails strict validation (400)
    const missingPolicyResp = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'DD-oodle No Policy',
            externalTenantId: 'dd-no-policy',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: '   ',
          }),
        },
      ),
    );
    expect(missingPolicyResp.status).toBe(403);
    expect(missingPolicyResp.headers.get('cache-control')).toBe('no-store');
    expect((await missingPolicyResp.json()).error.code).toBe(
      'PILOT_CONSENT_REQUIRED',
    );

    // Student cannot register a connection (403)
    const studentRegister = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
          body: JSON.stringify({
            action: 'register_connection',
            institutionId: seed.institution.id,
            partnerKind: 'ddoodle',
            partnerName: 'Student Attempt',
            externalTenantId: 'dd-student-try',
            developerAppId: seed.app.id,
            enabledModules: ['assignments'],
            allowedReportingScopes: ['assignment_submissions'],
            institutionConsentAccepted: true,
            pilotConsentPolicyVersion: 'pilot-v1',
          }),
        },
      ),
    );
    expect(studentRegister.status).toBe(403);

    // Register valid connection
    const conn = await registerInstitutionIntegrationConnection({
      institutionId: seed.institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle SSO Guard',
      externalTenantId: 'dd-sso-guard',
      developerAppId: seed.app.id,
      enabledModules: ['assignments', 'assessments'],
      allowedReportingScopes: ['assignment_submissions'],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1',
      now: seed.now,
    });

    // Advance injectable now past > 600s default TTL -> expired handshake rejected
    const expiredHandshake = await initiatePartnerSsoLink({
      connectionId: conn.id,
      partnerExternalUserId: 'dd-exp-student-1',
      redirectUri: 'https://ddoodle.example.edu/sso/callback',
      now: seed.now,
    });
    await expect(
      completePartnerSsoLink({
        connectionId: conn.id,
        state: expiredHandshake.stateOnce,
        nonce: expiredHandshake.nonceOnce,
        userId: 'learner-1',
        learnerConsentAccepted: true,
        learnerConsentPolicyVersion: 'v1.0-learner',
        now: new Date(seed.now.getTime() + 601 * 1000),
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // Valid SSO link -> replay rejected (409) & second universal account takeover rejected (409 IDENTITY_CONFLICT)
    const freshInit = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: conn.id,
          partnerExternalUserId: 'dd-shared-ext-id',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(freshInit.status).toBe(201);
    const freshInitBody = await freshInit.json();

    // Missing learner consent -> 403 LEARNER_CONSENT_REQUIRED
    const noConsentComplete = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: conn.id,
          state: freshInitBody.stateOnce,
          nonce: freshInitBody.nonceOnce,
          learnerConsentAccepted: false,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(noConsentComplete.status).toBe(403);
    expect((await noConsentComplete.json()).error.code).toBe(
      'LEARNER_CONSENT_REQUIRED',
    );

    const okComplete = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: conn.id,
          state: freshInitBody.stateOnce,
          nonce: freshInitBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(okComplete.status).toBe(201);

    // Replay consumed single-use state -> 409
    const replayResp = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: conn.id,
          state: freshInitBody.stateOnce,
          nonce: freshInitBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(replayResp.status).toBe(409);

    // Second learner trying to bind same partnerExternalUserId -> 409 IDENTITY_CONFLICT
    const takeoverInit = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-2', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: conn.id,
          partnerExternalUserId: 'dd-shared-ext-id',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    const takeoverInitBody = await takeoverInit.json();
    const takeoverComplete = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-2', true),
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: conn.id,
          state: takeoverInitBody.stateOnce,
          nonce: takeoverInitBody.nonceOnce,
          learnerConsentAccepted: true,
          learnerConsentPolicyVersion: 'v1.0-learner',
        }),
      }),
    );
    expect(takeoverComplete.status).toBe(409);
    expect((await takeoverComplete.json()).error.code).toBe(
      'IDENTITY_CONFLICT',
    );

    // Revoke connection, then verify outsider gets 403 FORBIDDEN (NOT INTEGRATION_REVOKED) so status is not leaked
    await revokeInstitutionIntegrationConnection({
      connectionId: conn.id,
      actorUserId: 'admin-alpha',
      revocationReason: 'End test',
      now: seed.now,
    });
    const outsiderOnRevoked = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-outsider', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: conn.id,
          partnerExternalUserId: 'outsider-ext',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(outsiderOnRevoked.status).toBe(403);
    expect((await outsiderOnRevoked.json()).error.code).toBe('FORBIDDEN');

    const outsiderDispatchRead = await dispatchGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/dispatch?connectionId=${conn.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-outsider', false) },
      ),
    );
    expect(outsiderDispatchRead.status).toBe(403);
    expect((await outsiderDispatchRead.json()).error.code).toBe('FORBIDDEN');

    const outsiderMonitoringRead = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=${conn.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-outsider', false) },
      ),
    );
    expect(outsiderMonitoringRead.status).toBe(403);
    expect((await outsiderMonitoringRead.json()).error.code).toBe('FORBIDDEN');
  });

  it('verifies disabled module gating (assignments vs assessments), byte-for-byte personal schedule non-mutation, and signed HMAC-SHA256 webhook verification', async () => {
    const seed = await seedResilienceFixture();
    const beforeItems = structuredClone(seed.personalPlan.items);

    // Assessments-only connection blocks assignment dispatch (403)
    const assessmentsOnly = await registerInstitutionIntegrationConnection({
      institutionId: seed.institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'Assessments Only',
      externalTenantId: 'dd-assess-only',
      developerAppId: seed.app.id,
      webhookEndpointId: seed.webhook.endpoint.id,
      enabledModules: ['assessments'],
      allowedReportingScopes: ['assessment_scores'],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1',
      now: seed.now,
    });

    const blockedAssignDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId: assessmentsOnly.id,
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetCohortIds: [seed.cohort.id],
          }),
        },
      ),
    );
    expect(blockedAssignDispatch.status).toBe(403);

    // Full-capability connection dispatches assignment selectively & enqueues HMAC-SHA256 signed webhook
    const fullConn = await registerInstitutionIntegrationConnection({
      institutionId: seed.institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'coaching_lms',
      partnerDisplayName: 'Full Selective Bridge',
      externalTenantId: 'coach-full-bridge',
      developerAppId: seed.app.id,
      webhookEndpointId: seed.webhook.endpoint.id,
      enabledModules: ['assignments', 'assessments', 'online_examinations'],
      allowedReportingScopes: ['assignment_submissions', 'assessment_scores'],
      pilotMode: false,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1',
      now: seed.now,
    });

    const okDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId: fullConn.id,
            kind: 'assignment',
            sourceAssignmentId: seed.assignment.id,
            targetLearnerUserIds: ['learner-1'],
            notes: 'Targeted single learner',
          }),
        },
      ),
    );
    expect(okDispatch.status).toBe(201);
    expect(okDispatch.headers.get('cache-control')).toBe('no-store');
    const dispatchBody = await okDispatch.json();
    expect(dispatchBody.dispatch.targetedLearnerCount).toBe(1);

    // Verify PersonalPlanInstance.items are byte-for-byte identical
    const planAfter = await plannerRepo.getPersonalPlanInstanceById(
      seed.personalPlan.id,
    );
    expect(planAfter?.items).toEqual(beforeItems);
    expect(JSON.stringify(planAfter?.items)).toBe(JSON.stringify(beforeItems));

    // Verify HMAC-SHA256 webhook signature on enqueued delivery
    const deliveries = await developerRepo.listWebhookDeliveriesByApp(
      seed.app.id,
    );
    const targetDelivery = deliveries.find(
      (d) => d.id === dispatchBody.dispatch.webhookDeliveryId,
    );
    expect(targetDelivery).toBeDefined();
    const verified = verifyWebhookSignature({
      signingSecret: seed.webhook.endpoint.signingSecretHash,
      payloadJson: targetDelivery!.payloadJson,
      signatureHeader: targetDelivery!.signatureHeader,
      now: new Date(targetDelivery!.timestamp),
    });
    expect(verified.valid).toBe(true);
  });

  it('blocks pre-release answer keys/rubrics/explanations, enforces revocable consent intersection, tracks pending/delivered/retrying/dead_letter monitoring hygiene, and cascades token revocation', async () => {
    const seed = await seedResilienceFixture();

    const conn = await registerInstitutionIntegrationConnection({
      institutionId: seed.institution.id,
      actorUserId: 'admin-alpha',
      partnerKind: 'ddoodle',
      partnerDisplayName: 'DD-oodle Audit & Cascade',
      externalTenantId: 'dd-audit-cascade',
      developerAppId: seed.app.id,
      webhookEndpointId: seed.webhook.endpoint.id,
      enabledModules: ['assignments', 'assessments', 'online_examinations'],
      allowedReportingScopes: [
        'assignment_submissions',
        'assessment_scores',
        'consented_topic_mastery',
      ],
      pilotMode: true,
      pilotConsentAccepted: true,
      pilotConsentPolicyVersion: 'pilot-v1',
      now: seed.now,
    });

    // Link learner-1 & learner-2
    const init1 = await initiatePartnerSsoLink({
      connectionId: conn.id,
      partnerExternalUserId: 'dd-res-l1',
      redirectUri: 'https://ddoodle.example.edu/sso/callback',
      now: seed.now,
    });
    const link1 = await completePartnerSsoLink({
      connectionId: conn.id,
      state: init1.stateOnce,
      nonce: init1.nonceOnce,
      userId: 'learner-1',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'v1.0-learner',
      now: seed.now,
    });

    const init2 = await initiatePartnerSsoLink({
      connectionId: conn.id,
      partnerExternalUserId: 'dd-res-l2',
      redirectUri: 'https://ddoodle.example.edu/sso/callback',
      now: seed.now,
    });
    await completePartnerSsoLink({
      connectionId: conn.id,
      state: init2.stateOnce,
      nonce: init2.nonceOnce,
      userId: 'learner-2',
      learnerConsentAccepted: true,
      learnerConsentPolicyVersion: 'v1.0-learner',
      now: seed.now,
    });

    // Submit manual-release exam attempt for learner-1
    const lobby = await enterWaitingLobby(
      {
        publishedSnapshotId: seed.snapshot.id,
        ownerUserId: 'learner-1',
        workspaceScope: 'institution',
        tenantId: seed.institution.id,
        mode: 'examination',
        now: new Date('2026-12-02T14:05:00.000Z'),
      },
      attemptRepo,
      assessmentRepo,
      entitlementRepo,
    );
    await startAttemptFromLobby(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        now: new Date('2026-12-02T14:06:00.000Z'),
      },
      attemptRepo,
    );
    const snapQId =
      seed.snapshot.sections[0]!.questions[0]!.snapshot.snapshotId;
    await saveAttemptAnswer(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        sectionId: 'sec-1',
        questionSnapshotId: snapQId,
        value: { selectedOptionIds: ['opt_h'] },
        now: new Date('2026-12-02T14:07:00.000Z'),
      },
      attemptRepo,
      assessmentRepo,
    );
    await submitAttemptIdempotent(
      {
        attemptId: lobby.id,
        actorUserId: 'learner-1',
        idempotencyKey: 'submit-resilience-1',
        now: new Date('2026-12-02T14:15:00.000Z'),
      },
      attemptRepo,
      assessmentRepo,
    );
    await evaluateSubmittedAttempt(
      {
        attemptId: lobby.id,
        actorUserId: 'teacher-alpha',
        now: new Date('2026-12-02T14:16:00.000Z'),
      },
      evaluationRepo,
      attemptRepo,
      assessmentRepo,
    );

    // 1. Pre-release learner_result route MUST strip answer keys, hidden rubrics, explanations, and marks
    const preReleaseResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=learner_result&connectionId=${conn.id}&attemptId=${lobby.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-learner-1', false) },
      ),
    );
    expect(preReleaseResp.status).toBe(200);
    expect(preReleaseResp.headers.get('cache-control')).toBe('no-store');
    const preReleaseBody = await preReleaseResp.json();
    const preReleaseSerialized = JSON.stringify(preReleaseBody);
    expect(preReleaseBody.flow.resultView.releaseStatus).toBe('unreleased');
    expect(preReleaseBody.flow.resultView.totalObtainedMarks).toBeUndefined();
    expect(preReleaseBody.flow.resultView.questionEvaluations).toBeUndefined();
    expect(preReleaseBody.flow.resultView.releasedQuestions).toBeUndefined();
    expect(preReleaseSerialized).not.toContain('SECRET_ANSWER_KEY_A_PLANCK_H');
    expect(preReleaseSerialized).not.toContain(
      'SECRET_EXPLANATION_TEXT_PLANCK_CONSTANT',
    );
    expect(preReleaseSerialized).not.toContain(
      'SECRET_RUBRIC_CRITERION_EXACT_SYMBOL',
    );

    // 2. Teacher report consent intersection + zero personal data leakage
    await grantPersonalShareConsent(
      {
        institutionId: seed.institution.id,
        learnerUserId: 'learner-1',
        scope: 'topic_mastery_summary',
      },
      institutionRepo,
    );
    await grantPersonalShareConsent(
      {
        institutionId: seed.institution.id,
        learnerUserId: 'learner-1',
        scope: 'study_plan_progress', // NOT in connection.allowedReportingScopes
      },
      institutionRepo,
    );
    const teacherReportResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=teacher_report&connectionId=${conn.id}&assignmentId=${seed.assignment.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(teacherReportResp.status).toBe(200);
    const teacherReportBody = await teacherReportResp.json();
    const l1Row = teacherReportBody.report.rows.find(
      (r: { learnerUserId: string }) => r.learnerUserId === 'learner-1',
    );
    expect(l1Row.consentedPersonalScopes).toEqual(['topic_mastery_summary']);
    expect(l1Row.privatePersonalDataExposed).toBe(false);
    const teacherReportSerialized = JSON.stringify(teacherReportBody);
    expect(teacherReportSerialized).not.toContain(
      'PRIVATE_LEARNER_STUDY_PLAN_TITLE_NEVER_LEAK',
    );
    expect(teacherReportSerialized).not.toContain(
      'PRIVATE_NOTE_CONTENT_DO_NOT_OVERWRITE_OR_LEAK',
    );

    // Revoking learner consent immediately removes scope from partner teacher report
    await revokePersonalShareConsent(
      {
        institutionId: seed.institution.id,
        learnerUserId: 'learner-1',
        scope: 'topic_mastery_summary',
      },
      institutionRepo,
    );
    const postRevokeConsentResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=teacher_report&connectionId=${conn.id}&assignmentId=${seed.assignment.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    const postRevokeConsentBody = await postRevokeConsentResp.json();
    expect(
      postRevokeConsentBody.report.rows.find(
        (r: { learnerUserId: string }) => r.learnerUserId === 'learner-1',
      ).consentedPersonalScopes,
    ).toEqual([]);

    // 3. Create 4 webhook deliveries across pending / delivered / retrying / dead_letter and verify monitoring hygiene
    const dPending = await dispatchPartnerAssignmentOrAssessment({
      connectionId: conn.id,
      actorUserId: 'teacher-alpha',
      kind: 'assignment',
      sourceAssignmentId: seed.assignment.id,
      targetCohortIds: [seed.cohort.id],
      now: seed.now,
    });
    const dDelivered = await dispatchPartnerAssignmentOrAssessment({
      connectionId: conn.id,
      actorUserId: 'teacher-alpha',
      kind: 'assignment',
      sourceAssignmentId: seed.assignment.id,
      targetCohortIds: [seed.cohort.id],
      now: seed.now,
    });
    const dRetrying = await dispatchPartnerAssignmentOrAssessment({
      connectionId: conn.id,
      actorUserId: 'teacher-alpha',
      kind: 'assessment',
      sourceTestId: seed.testDraft.id,
      targetLearnerUserIds: ['learner-1'],
      now: seed.now,
    });
    const dDead = await dispatchPartnerAssignmentOrAssessment({
      connectionId: conn.id,
      actorUserId: 'teacher-alpha',
      kind: 'assessment',
      sourceTestId: seed.testDraft.id,
      targetLearnerUserIds: ['learner-2'],
      now: seed.now,
    });
    expect(dPending.webhookDeliveryId).toBeTruthy();

    await recordWebhookDeliveryAttempt({
      deliveryId: dDelivered.webhookDeliveryId!,
      succeeded: true,
      now: seed.now,
    });
    await recordWebhookDeliveryAttempt({
      deliveryId: dRetrying.webhookDeliveryId!,
      succeeded: false,
      errorMessage: '502 Bad Gateway',
      now: seed.now,
    });
    for (let i = 0; i < 3; i += 1) {
      await recordWebhookDeliveryAttempt({
        deliveryId: dDead.webhookDeliveryId!,
        succeeded: false,
        errorMessage: '500 Partner Down',
        now: seed.now,
      });
    }

    const monitoringResp = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=${conn.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(monitoringResp.status).toBe(200);
    expect(monitoringResp.headers.get('cache-control')).toBe('no-store');
    const monitoringBody = await monitoringResp.json();
    expect(monitoringBody.summary.activeAccountLinksCount).toBe(2);
    expect(monitoringBody.summary.dispatchesCount).toBe(4);
    expect(monitoringBody.summary.webhookDeliveryCounts).toEqual({
      pending: 1,
      delivered: 1,
      retrying: 1,
      deadLetter: 1,
    });
    expect(monitoringBody.summary.recentEvents.length).toBeGreaterThanOrEqual(4);
    const monitoringSerialized = JSON.stringify(monitoringBody);
    expect(monitoringSerialized).not.toContain(
      seed.webhook.signingSecretOnce,
    );
    expect(monitoringSerialized).not.toContain(seed.cred.clientSecretOnce);
    expect(monitoringSerialized).not.toContain('stateHash');
    expect(monitoringSerialized).not.toContain('nonceHash');
    expect(monitoringSerialized).not.toContain(
      'PRIVATE_LEARNER_STUDY_PLAN_TITLE_NEVER_LEAK',
    );
    expect(monitoringSerialized).not.toContain(
      'PRIVATE_NOTE_CONTENT_DO_NOT_OVERWRITE_OR_LEAK',
    );

    // 4. Issue learner-1 OAuth token & app client_credentials token, then verify cascading revocation via API routes
    const pkceVerifier =
      'resilience-pkce-verifier-with-sufficient-entropy-length-012345';
    const authCode = await createOAuthAuthorizationCode({
      appId: seed.app.id,
      userId: 'learner-1',
      redirectUri: 'https://ddoodle.example.edu/sso/callback',
      scopes: ['assignments:read', 'results:read'],
      codeChallenge: computePkceS256Challenge(pkceVerifier),
      now: seed.now,
    });
    const learnerToken = await exchangeOAuthAuthorizationCode({
      appId: seed.app.id,
      credentialId: seed.cred.credential.id,
      clientSecret: seed.cred.clientSecretOnce,
      authorizationCode: authCode.authorizationCodeOnce,
      redirectUri: 'https://ddoodle.example.edu/sso/callback',
      codeVerifier: pkceVerifier,
      now: seed.now,
    });
    const appClientToken = await issueClientCredentialsToken({
      appId: seed.app.id,
      credentialId: seed.cred.credential.id,
      clientSecret: seed.cred.clientSecretOnce,
      scopes: ['assignments:read'],
      now: seed.now,
    });

    // POST /sso revoke_link revokes learner-1's token immediately while preserving personal records & app client token
    const revokeLinkApi = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({ action: 'revoke_link', linkId: link1.id }),
      }),
    );
    expect(revokeLinkApi.status).toBe(200);
    await expect(
      verifyBearerAccessToken({
        rawToken: learnerToken.accessTokenOnce,
        requiredScopes: ['assignments:read'],
        now: seed.now,
      }),
    ).rejects.toMatchObject({ code: 'TOKEN_REVOKED' });
    const appTokenStillValid = await verifyBearerAccessToken({
      rawToken: appClientToken.accessTokenOnce,
      requiredScopes: ['assignments:read'],
      now: seed.now,
    });
    expect(appTokenStillValid.appId).toBe(seed.app.id);

    // POST /connections revoke_connection cascades to learner-2 link & appClientToken and blocks subsequent calls
    const revokeConnApi = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
          body: JSON.stringify({
            action: 'revoke_connection',
            connectionId: conn.id,
            revocationReason: 'Pilot audit finished',
          }),
        },
      ),
    );
    expect(revokeConnApi.status).toBe(200);
    const revokeConnBody = await revokeConnApi.json();
    expect(revokeConnBody.revokedLinkCount).toBe(1);
    expect(revokeConnBody.revokedTokenCount).toBe(1);
    await expect(
      verifyBearerAccessToken({
        rawToken: appClientToken.accessTokenOnce,
        requiredScopes: ['assignments:read'],
        now: seed.now,
      }),
    ).rejects.toMatchObject({ code: 'TOKEN_REVOKED' });

    const postRevokeSso = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: conn.id,
          partnerExternalUserId: 'dd-after-revoke',
          redirectUri: 'https://ddoodle.example.edu/sso/callback',
        }),
      }),
    );
    expect(postRevokeSso.status).toBe(403);
    expect((await postRevokeSso.json()).error.code).toBe('INTEGRATION_REVOKED');

    const postRevokeReport = await reportsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/integrations/reports?mode=teacher_report&connectionId=${conn.id}&assignmentId=${seed.assignment.id}`,
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(postRevokeReport.status).toBe(403);
    expect((await postRevokeReport.json()).error.code).toBe(
      'INTEGRATION_REVOKED',
    );

    // Personal Study Buddy plan remains completely untouched
    const finalPlan = await plannerRepo.getPersonalPlanInstanceById(
      seed.personalPlan.id,
    );
    expect(finalPlan?.title).toBe(
      'PRIVATE_LEARNER_STUDY_PLAN_TITLE_NEVER_LEAK',
    );
    expect(finalPlan?.items).toHaveLength(1);
  });

  it('enforces full 503 persistence-not-configured and strict payload validation across all 4 integration routes', async () => {
    // 503 when unconfigured FirestoreIntegrationRepository is active
    setIntegrationRepositoryForTesting(new FirestoreIntegrationRepository());

    const r1 = await connectionsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(r1.status).toBe(503);
    expect(r1.headers.get('cache-control')).toBe('no-store');

    const r2 = await ssoGet(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', false),
      }),
    );
    expect(r2.status).toBe(503);
    expect(r2.headers.get('cache-control')).toBe('no-store');

    const r3 = await dispatchGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch?connectionId=intconn_1',
        { headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', false) },
      ),
    );
    expect(r3.status).toBe(503);
    expect(r3.headers.get('cache-control')).toBe('no-store');

    const r4 = await reportsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/reports?mode=monitoring&connectionId=intconn_1',
        { headers: makeIntegrationAuthedHeaders('cookie-admin-alpha', false) },
      ),
    );
    expect(r4.status).toBe(503);
    expect(r4.headers.get('cache-control')).toBe('no-store');

    setIntegrationRepositoryForTesting(integrationRepo);

    // .strict() unknown field rejection on /sso & /dispatch POST
    const strictSso = await ssoPost(
      new NextRequest('http://localhost:3000/api/workspace/integrations/sso', {
        method: 'POST',
        headers: makeIntegrationAuthedHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          action: 'revoke_link',
          linkId: 'lnk_1',
          injectedField: true,
        }),
      }),
    );
    expect(strictSso.status).toBe(400);

    const strictDispatch = await dispatchPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/dispatch',
        {
          method: 'POST',
          headers: makeIntegrationAuthedHeaders('cookie-teacher-alpha', true),
          body: JSON.stringify({
            connectionId: 'intconn_1',
            kind: 'assignment',
            sourceAssignmentId: 'asg_1',
            targetCohortIds: ['coh_1'],
            injectedField: 'bad',
          }),
        },
      ),
    );
    expect(strictDispatch.status).toBe(400);

    // Invalid Origin on CSRF-protected POST -> 403
    const badOrigin = await connectionsPost(
      new NextRequest(
        'http://localhost:3000/api/workspace/integrations/connections',
        {
          method: 'POST',
          headers: {
            ...makeIntegrationAuthedHeaders('cookie-admin-alpha', true),
            origin: 'https://evil.example.com',
          },
          body: JSON.stringify({
            action: 'revoke_connection',
            connectionId: 'intconn_1',
          }),
        },
      ),
    );
    expect(badOrigin.status).toBe(403);
  });

  it('renders IntegrationsPortalView SSR across all tabs (Connections active/paused/revoked + filtered-empty, SSO universal identity, Dispatch & Teacher Report boundary, Monitoring dead_letter, and inline retryable error alert) with zero #hex', () => {
    const sampleConnections: ComponentProps<
      typeof IntegrationsPortalView
    >['initialConnections'] = [
      {
        id: 'intconn_active',
        schemaVersion: 1,
        institutionId: 'inst_alpha',
        partnerKind: 'ddoodle',
        partnerDisplayName: 'DD-oodle Active Pilot',
        externalTenantId: 'dd-active',
        developerAppId: 'devapp_1',
        webhookEndpointId: 'whk_1',
        enabledModules: ['assignments', 'assessments'],
        allowedReportingScopes: [
          'assignment_submissions',
          'consented_topic_mastery',
        ],
        pilotMode: true,
        pilotConsentAcceptedByUserId: 'admin-alpha',
        pilotConsentAcceptedAt: '2026-12-02T12:00:00.000Z',
        pilotConsentPolicyVersion: 'v1.0-pilot',
        status: 'active',
        createdByUserId: 'admin-alpha',
        createdAt: '2026-12-02T12:00:00.000Z',
        updatedAt: '2026-12-02T12:00:00.000Z',
        revokedAt: null,
        revokedByUserId: null,
        revocationReason: null,
      },
      {
        id: 'intconn_paused',
        schemaVersion: 1,
        institutionId: 'inst_alpha',
        partnerKind: 'coaching_lms',
        partnerDisplayName: 'Coaching LMS Paused',
        externalTenantId: 'coach-paused',
        developerAppId: 'devapp_2',
        webhookEndpointId: null,
        enabledModules: ['assignments'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: false,
        pilotConsentAcceptedByUserId: 'admin-alpha',
        pilotConsentAcceptedAt: '2026-12-02T12:00:00.000Z',
        pilotConsentPolicyVersion: 'v1.0-pilot',
        status: 'paused',
        createdByUserId: 'admin-alpha',
        createdAt: '2026-12-02T12:00:00.000Z',
        updatedAt: '2026-12-02T12:00:00.000Z',
        revokedAt: null,
        revokedByUserId: null,
        revocationReason: null,
      },
      {
        id: 'intconn_revoked',
        schemaVersion: 1,
        institutionId: 'inst_alpha',
        partnerKind: 'external_institution_portal',
        partnerDisplayName: 'Legacy Portal Revoked',
        externalTenantId: 'legacy-revoked',
        developerAppId: 'devapp_3',
        webhookEndpointId: null,
        enabledModules: ['assignments'],
        allowedReportingScopes: ['assignment_submissions'],
        pilotMode: false,
        pilotConsentAcceptedByUserId: 'admin-alpha',
        pilotConsentAcceptedAt: '2026-12-02T12:00:00.000Z',
        pilotConsentPolicyVersion: 'v1.0-pilot',
        status: 'revoked',
        createdByUserId: 'admin-alpha',
        createdAt: '2026-12-02T12:00:00.000Z',
        updatedAt: '2026-12-02T12:00:00.000Z',
        revokedAt: '2026-12-02T13:00:00.000Z',
        revokedByUserId: 'admin-alpha',
        revocationReason: 'Pilot concluded',
      },
    ];

    // 1. Connections tab: active + paused + revoked + Pilot Mode + inline retryable/dismissible alert
    const connectionsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'admin-alpha',
          initialActiveTab: 'connections',
          initialConnections: sampleConnections,
          initialLinks: [],
          persistenceConfigured: true,
          initialActionError: {
            title: 'Selective dispatch failed',
            message: 'Simulated transient error',
          },
        }),
      ),
    );
    expect(connectionsHtml).toContain('DD-oodle Active Pilot');
    expect(connectionsHtml).toContain('Coaching LMS Paused');
    expect(connectionsHtml).toContain('Legacy Portal Revoked');
    expect(connectionsHtml).toContain('Pilot Mode (v1.0-pilot)');
    expect(connectionsHtml).toContain('Paused');
    expect(connectionsHtml).toContain('Revoked');
    expect(connectionsHtml).toContain('Disconnect &amp; Revoke All Tokens');
    expect(connectionsHtml).toContain('role="alert"');
    expect(connectionsHtml).toContain('Selective dispatch failed');
    expect(connectionsHtml).toContain('Retry');
    expect(connectionsHtml).toContain('Dismiss');
    expect(connectionsHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Filtered-empty Connections state -> renders Reset filters recovery
    const filteredEmptyConnectionsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'admin-alpha',
          initialActiveTab: 'connections',
          initialConnections: sampleConnections,
          initialLinks: [],
          initialConnectionSearch: 'nonexistent-partner-xyz',
          persistenceConfigured: true,
        }),
      ),
    );
    expect(filteredEmptyConnectionsHtml).toContain(
      'No partner connections match your filters',
    );
    expect(filteredEmptyConnectionsHtml).toContain('Reset filters');

    // 3. Zero-connections empty state -> includes quick links to /app/institutions, /app/assignments, /app/developers
    const zeroConnectionsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'learner-1',
          initialActiveTab: 'connections',
          initialConnections: [],
          initialLinks: [],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(zeroConnectionsHtml).toContain('/app/institutions');
    expect(zeroConnectionsHtml).toContain('/app/assignments');
    expect(zeroConnectionsHtml).toContain('/app/developers');

    // 4. SSO tab: One Universal Account — Zero Duplicate Identities + Disconnect Partner Link
    const ssoTabHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'learner-1',
          initialActiveTab: 'sso',
          initialConnections: sampleConnections,
          initialLinks: [
            {
              id: 'lnk_active',
              schemaVersion: 1,
              connectionId: 'intconn_active',
              institutionId: 'inst_alpha',
              userId: 'learner-1',
              partnerKind: 'ddoodle',
              externalTenantId: 'dd-active',
              partnerExternalUserId: 'dd-learner-1',
              linkMethod: 'sso_oauth',
              learnerConsentAccepted: true,
              learnerConsentGrantedAt: '2026-12-02T12:05:00.000Z',
              learnerConsentPolicyVersion: 'v1.0-learner',
              status: 'active',
              linkedAt: '2026-12-02T12:05:00.000Z',
              revokedAt: null,
              revokedByUserId: null,
              updatedAt: '2026-12-02T12:05:00.000Z',
            },
          ],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(ssoTabHtml).toContain(
      'One Universal Account — Zero Duplicate Identities',
    );
    expect(ssoTabHtml).toContain('Active Link');
    expect(ssoTabHtml).toContain('Disconnect Partner Link');
    expect(ssoTabHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 5. Dispatch, Teacher Report & Monitoring tab: personalDataBoundaryNote + dead_letter counts + filtered-empty dispatches
    const dispatchReportsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(IntegrationsPortalView, {
          userId: 'teacher-alpha',
          initialActiveTab: 'dispatch_reports',
          initialConnections: sampleConnections,
          initialLinks: [],
          initialDispatches: [
            {
              id: 'disp_1',
              schemaVersion: 1,
              connectionId: 'intconn_active',
              institutionId: 'inst_alpha',
              kind: 'assignment',
              sourceAssignmentId: 'asg_quantum',
              sourceTestId: null,
              publishedSnapshotId: null,
              targetCohortIds: ['coh_1'],
              targetLearnerUserIds: [],
              targetedLearnerCount: 15,
              webhookDeliveryId: 'wdel_1',
              dispatchedByUserId: 'teacher-alpha',
              dispatchedAt: '2026-12-02T12:10:00.000Z',
              notes: 'Selective quantum dispatch',
            },
          ],
          initialDispatchKindFilter: 'assessment',
          initialTeacherReport: {
            connectionId: 'intconn_active',
            institutionId: 'inst_alpha',
            assignmentId: 'asg_quantum',
            assignmentTitle: 'Quantum Mechanics Selective Sheet',
            allowedReportingScopes: [
              'assignment_submissions',
              'consented_topic_mastery',
            ],
            targetedLearnerCount: 1,
            submittedCount: 1,
            evaluatedCount: 1,
            personalDataBoundaryNote:
              'Private personal study plans, notes, bookmarks, and non-consented personal attempts are strictly excluded.',
            rows: [
              {
                learnerUserId: 'learner-1',
                partnerExternalUserId: 'dd-learner-1',
                submissionId: 'sub_quantum_1',
                completionMethod: 'written_response',
                submissionStatus: 'evaluated',
                submittedAt: '2026-12-02T12:15:00.000Z',
                awardedPoints: 48,
                evaluatedAt: '2026-12-02T12:20:00.000Z',
                consentedPersonalScopes: ['topic_mastery_summary'],
                privatePersonalDataExposed: false,
              },
            ],
          },
          initialMonitoring: {
            connectionId: 'intconn_active',
            institutionId: 'inst_alpha',
            partnerKind: 'ddoodle',
            status: 'active',
            pilotMode: true,
            activeAccountLinksCount: 2,
            revokedAccountLinksCount: 1,
            dispatchesCount: 4,
            webhookDeliveryCounts: {
              pending: 1,
              retrying: 1,
              delivered: 3,
              deadLetter: 2,
            },
            recentEvents: [
              {
                id: 'ime_1',
                schemaVersion: 1,
                connectionId: 'intconn_active',
                institutionId: 'inst_alpha',
                kind: 'distribution_dispatched',
                severity: 'info',
                actorUserId: 'teacher-alpha',
                summary: 'Dispatched assignment selectively',
                metadata: { targetedLearnerCount: 15 },
                occurredAt: '2026-12-02T12:10:00.000Z',
              },
            ],
          },
          persistenceConfigured: true,
        }),
      ),
    );
    expect(dispatchReportsHtml).toContain(
      'No dispatches match your current filters',
    );
    expect(dispatchReportsHtml).toContain('Reset filters');
    expect(dispatchReportsHtml).toContain(
      'Private personal study plans, notes, bookmarks, and non-consented personal attempts are strictly excluded.',
    );
    expect(dispatchReportsHtml).toContain('Webhook Delivered');
    expect(dispatchReportsHtml).toContain('Webhook Pending');
    expect(dispatchReportsHtml).toContain('Webhook Retrying');
    expect(dispatchReportsHtml).toContain('Dead Letter');
    expect(dispatchReportsHtml).toContain('>2<');
    expect(dispatchReportsHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
