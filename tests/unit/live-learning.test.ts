import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GET as attendanceGet,
  POST as attendancePost,
} from '@/app/api/workspace/live/attendance/route';
import { POST as recordingsPost } from '@/app/api/workspace/live/recordings/route';
import {
  GET as sessionsGet,
  POST as sessionsPost,
} from '@/app/api/workspace/live/sessions/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { LiveLearningWorkspaceView } from '@/components/workspace/LiveLearningWorkspaceView';
import {
  setAuditRepositoryForTesting,
  listEvents,
} from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  EntitlementService,
  grantEntitlementIdempotent,
  revokeEntitlementById,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  createInstitutionCohort,
  createInstitutionWorkspace,
  manageInstitutionMembership,
  setInstitutionRepositoryForTesting,
} from '@/server/institutions/institution-service';
import { MemoryInstitutionRepository } from '@/server/institutions/memory-institution-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  adoptStudyPlan,
  createStudyPlanSource,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { FirestoreLiveLearningRepository } from '@/server/live-learning/firestore-live-learning-repository';
import {
  addLiveSessionAttachment,
  createLiveSession,
  getLiveSessionAccessView,
  getLiveSessionAttendanceSummary,
  listLiveSessionsForActor,
  markLiveSessionAttendance,
  publishLiveRecording,
  recordLearnerSessionJoin,
  revokeLiveRecording,
  setLiveLearningRepositoryForTesting,
  setLiveProviderAdapterForTesting,
  transitionLiveSessionStatus,
} from '@/server/live-learning/live-learning-service';
import {
  TestLiveProviderAdapter,
  UnconfiguredLiveProviderAdapter,
} from '@/server/live-learning/live-provider-adapter';
import { MemoryLiveLearningRepository } from '@/server/live-learning/memory-live-learning-repository';
import { LiveLearningError } from '@/server/live-learning/types';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

async function expectLiveErrorCode(
  fn: () => Promise<unknown>,
  expectedCode: LiveLearningError['code'],
): Promise<LiveLearningError> {
  try {
    await fn();
  } catch (err) {
    expect(err).toBeInstanceOf(LiveLearningError);
    const liveErr = err as LiveLearningError;
    expect(liveErr.code).toBe(expectedCode);
    return liveErr;
  }
  throw new Error(
    `Expected LiveLearningError(${expectedCode}) but operation succeeded.`,
  );
}

describe('Phase 18 — Live Learning Rollout Core Contracts (P18-01)', () => {
  let liveRepo: MemoryLiveLearningRepository;
  let liveProvider: TestLiveProviderAdapter;
  let institutionRepo: MemoryInstitutionRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const START_ISO = '2026-12-10T10:00:00.000Z';
  const END_ISO = '2026-12-10T11:30:00.000Z';

  beforeEach(() => {
    liveRepo = new MemoryLiveLearningRepository();
    liveProvider = new TestLiveProviderAdapter();
    institutionRepo = new MemoryInstitutionRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setLiveLearningRepositoryForTesting(liveRepo);
    setLiveProviderAdapterForTesting(liveProvider);
    setInstitutionRepositoryForTesting(institutionRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setLiveLearningRepositoryForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('fails closed on UnconfiguredLiveProviderAdapter and enforces strict HTTPS + SSRF URL validation', async () => {
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());

    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'host_1',
          workspaceScope: 'personal',
          title: 'Provider-Managed Session Without Credentials',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'free_open',
        }),
      'LIVE_PROVIDER_NOT_CONFIGURED',
    );

    // Reject invalid time windows
    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'host_1',
          workspaceScope: 'personal',
          title: 'Invalid Time Window',
          sessionKind: 'workshop',
          provisioningMode: 'external_https_link',
          joinUrl: 'https://meet.example.com/room-valid',
          scheduledStartAt: END_ISO,
          scheduledEndAt: START_ISO,
          timezone: 'UTC',
          accessModel: 'free_open',
        }),
      'VALIDATION_ERROR',
    );

    // Reject http://, javascript:, data:, localhost, loopback, private & metadata SSRF URLs
    const unsafeUrls = [
      'http://meet.example.com/insecure',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://localhost/meeting',
      'https://127.0.0.1/meeting',
      'https://[::1]/meeting',
      'https://169.254.169.254/latest/meta-data',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://10.0.0.5/internal-room',
      'https://192.168.1.10/room',
      'https://user:secret@meet.example.com/room',
    ];

    for (const badUrl of unsafeUrls) {
      await expectLiveErrorCode(
        () =>
          createLiveSession({
            actorUserId: 'host_1',
            workspaceScope: 'personal',
            title: 'Unsafe Link Check',
            sessionKind: 'live_class',
            provisioningMode: 'external_https_link',
            joinUrl: badUrl,
            scheduledStartAt: START_ISO,
            scheduledEndAt: END_ISO,
            timezone: 'UTC',
            accessModel: 'free_open',
          }),
        'VALIDATION_ERROR',
      );
    }

    // Valid external_https_link works even when provider adapter is unconfigured
    const validSession = await createLiveSession({
      actorUserId: 'host_1',
      workspaceScope: 'personal',
      title: 'Open Physics Revision',
      sessionKind: 'revision_live',
      provisioningMode: 'external_https_link',
      providerKind: 'google_meet_adapter',
      joinUrl: 'https://meet.google.com/abc-defg-hij',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'Asia/Kolkata',
      accessModel: 'free_open',
    });

    expect(validSession.providerKind).toBe('google_meet_adapter');
    expect(validSession.joinUrl).toBe('https://meet.google.com/abc-defg-hij');

    // Recording and attachment URLs enforce the same strict HTTPS + SSRF guard
    await expectLiveErrorCode(
      () =>
        publishLiveRecording({
          sessionId: validSession.id,
          actorUserId: 'host_1',
          title: 'Bad Recording URL',
          recordingUrl: 'http://cdn.example.com/rec.mp4',
          visibility: 'session_participants_only',
        }),
      'VALIDATION_ERROR',
    );

    await expectLiveErrorCode(
      () =>
        publishLiveRecording({
          sessionId: validSession.id,
          actorUserId: 'host_1',
          title: 'SSRF Recording URL',
          recordingUrl: 'https://169.254.169.254/rec.mp4',
          visibility: 'session_participants_only',
        }),
      'VALIDATION_ERROR',
    );

    await expectLiveErrorCode(
      () =>
        addLiveSessionAttachment({
          sessionId: validSession.id,
          actorUserId: 'host_1',
          kind: 'resource',
          title: 'Unsafe Attachment',
          externalUrl: 'javascript:void(0)',
        }),
      'VALIDATION_ERROR',
    );
  });

  it('enforces selective institutional targeting, cross-tenant & role isolation, and zero silent mutation of PersonalPlanInstance.items', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Apex Coaching Academy',
      slug: 'apex-coaching',
      createdByUserId: 'admin_a',
    });
    const instB = await createInstitutionWorkspace({
      name: 'Other School',
      slug: 'other-school',
      createdByUserId: 'admin_b',
    });

    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'teacher_a',
      roles: ['teacher'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_a',
      roles: ['student'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_b',
      roles: ['student'],
    });

    const cohort1 = await createInstitutionCohort({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      kind: 'batch',
      name: 'JEE Physics Batch 1',
      code: 'PHY-B1',
      academicTerm: '2026-27',
      teacherUserIds: ['teacher_a'],
      studentUserIds: ['student_a'],
    });
    await createInstitutionCohort({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      kind: 'batch',
      name: 'JEE Physics Batch 2',
      code: 'PHY-B2',
      academicTerm: '2026-27',
      teacherUserIds: ['teacher_a'],
      studentUserIds: ['student_b'],
    });
    const cohortOtherInst = await createInstitutionCohort({
      institutionId: instB.institution.id,
      actorUserId: 'admin_b',
      kind: 'class',
      name: 'Other School Class',
      code: 'OTH-1',
      academicTerm: '2026-27',
    });

    // Student A owns a personal study plan instance — must remain untouched byte-for-byte
    const sourcePlan = await createStudyPlanSource({
      ownerUserId: 'student_a',
      workspaceScope: 'personal',
      tenantId: null,
      title: 'Student A Personal JEE Plan',
      description: 'My independent daily schedule',
      objective: 'Finish mechanics & optics',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 90,
      sourceItems: [
        {
          itemId: 'item_1',
          title: 'Rotational Dynamics Practice',
          scheduledDate: '2026-12-10',
          durationMinutes: 60,
          recurrence: 'none',
        },
      ],
    });
    const personalPlanBefore = await adoptStudyPlan(sourcePlan.id, 'student_a');
    const itemsBeforeJson = JSON.stringify(personalPlanBefore.items);

    // Students cannot create institutional live sessions
    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'student_a',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Unauthorized Student Class',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'institution_targeted',
          targetCohortIds: [cohort1.id],
        }),
      'FORBIDDEN',
    );

    // Cross-tenant admin cannot create session in instA
    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'admin_b',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Cross-Tenant Class',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'institution_targeted',
          targetCohortIds: [cohort1.id],
        }),
      'FORBIDDEN',
    );

    // Broadcast without explicit targets is forbidden
    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'teacher_a',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Broadcast Attempt',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'institution_targeted',
          targetCohortIds: [],
          targetLearnerUserIds: [],
        }),
      'VALIDATION_ERROR',
    );

    // Cross-tenant cohort targeting is rejected
    await expectLiveErrorCode(
      () =>
        createLiveSession({
          actorUserId: 'teacher_a',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Cross-Tenant Cohort Target',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'institution_targeted',
          targetCohortIds: [cohortOtherInst.id],
        }),
      'VALIDATION_ERROR',
    );

    // Teacher A creates selective Cohort 1 live session
    const session = await createLiveSession({
      actorUserId: 'teacher_a',
      workspaceScope: 'institution',
      institutionId: instA.institution.id,
      cohortId: cohort1.id,
      title: 'Electrostatics Doubt Clearing (Batch 1)',
      description: 'Targeted live problem-solving for Batch 1 only',
      sessionKind: 'doubt_clearing',
      provisioningMode: 'provider_managed',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'Asia/Kolkata',
      accessModel: 'institution_targeted',
      targetCohortIds: [cohort1.id],
      linkedStudyPlanId: sourcePlan.id,
    });

    await transitionLiveSessionStatus({
      sessionId: session.id,
      actorUserId: 'teacher_a',
      targetStatus: 'live',
    });

    await publishLiveRecording({
      sessionId: session.id,
      actorUserId: 'teacher_a',
      title: 'Batch 1 Session Recording',
      recordingUrl: 'https://recordings.studybuddy.example/rec-batch1.mp4',
      durationSeconds: 3200,
      visibility: 'institution_targeted',
    });
    await addLiveSessionAttachment({
      sessionId: session.id,
      actorUserId: 'teacher_a',
      kind: 'note',
      title: 'Gauss Law Worksheet',
      externalUrl: 'https://resources.studybuddy.example/gauss-law.pdf',
    });

    // Student A (Cohort 1) sees joinUrl, recordings, and attachments
    const viewStudentA = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'student_a',
    });
    expect(viewStudentA.canJoin).toBe(true);
    expect(viewStudentA.joinUrl).toBe(session.joinUrl);
    expect(viewStudentA.recordings).toHaveLength(1);
    expect(viewStudentA.attachments).toHaveLength(1);
    expect('joinUrl' in viewStudentA.session).toBe(false);

    // Student B (Cohort 2 of SAME institution) sees NO joinUrl, NO recordings, NO attachments
    const viewStudentB = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'student_b',
    });
    expect(viewStudentB.canJoin).toBe(false);
    expect(viewStudentB.accessReason).toBe('DENIED_NOT_TARGETED');
    expect(viewStudentB.joinUrl).toBeNull();
    expect(viewStudentB.recordings).toHaveLength(0);
    expect(viewStudentB.attachments).toHaveLength(0);

    // Cross-tenant user sees NO joinUrl, NO recordings, NO attachments
    const viewCrossTenant = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'admin_b',
    });
    expect(viewCrossTenant.canJoin).toBe(false);
    expect(viewCrossTenant.accessReason).toBe('DENIED_NOT_INSTITUTION_MEMBER');
    expect(viewCrossTenant.joinUrl).toBeNull();
    expect(viewCrossTenant.recordings).toHaveLength(0);

    // listLiveSessionsForActor returns session for Student A & Teacher A, omits it for Student B & cross-tenant user
    const listA = await listLiveSessionsForActor({ actorUserId: 'student_a' });
    const listB = await listLiveSessionsForActor({ actorUserId: 'student_b' });
    const listCross = await listLiveSessionsForActor({
      actorUserId: 'admin_b',
      institutionId: instA.institution.id,
    });
    expect(listA.map((v) => v.session.id)).toContain(session.id);
    expect(listB.map((v) => v.session.id)).not.toContain(session.id);
    expect(listCross).toHaveLength(0);

    // Verify Student A's PersonalPlanInstance.items is byte-for-byte untouched
    const personalPlanAfter = await plannerRepo.getPersonalPlanInstanceById(
      personalPlanBefore.id,
    );
    expect(personalPlanAfter).not.toBeNull();
    expect(JSON.stringify(personalPlanAfter!.items)).toBe(itemsBeforeJson);
  });

  it('enforces ADR-0009 entitlement gating, non-transitivity, and immediate joinUrl & recording revocation', async () => {
    const session = await createLiveSession({
      actorUserId: 'creator_host',
      workspaceScope: 'personal',
      title: 'Paid Organic Chemistry Masterclass',
      sessionKind: 'workshop',
      provisioningMode: 'provider_managed',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'UTC',
      accessModel: 'entitlement_required',
    });

    await publishLiveRecording({
      sessionId: session.id,
      actorUserId: 'creator_host',
      title: 'Masterclass Replay',
      recordingUrl: 'https://recordings.studybuddy.example/organic-replay.mp4',
      durationSeconds: 4500,
      visibility: 'entitlement_required',
    });

    // Before entitlement grant: learner cannot see joinUrl or recordings
    const deniedView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_paid',
    });
    expect(deniedView.canJoin).toBe(false);
    expect(deniedView.accessReason).toBe('DENIED_NO_ENTITLEMENT');
    expect(deniedView.joinUrl).toBeNull();
    expect(deniedView.recordings).toHaveLength(0);

    // Grant active live_session entitlement
    const grant = await grantEntitlementIdempotent({
      principalUserId: 'learner_paid',
      resourceType: 'live_session',
      resourceId: session.id,
      grantSource: 'purchase',
      grantedBy: 'commerce_service',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: `ent_live_${session.id}_learner_paid`,
    });

    // After grant: learner can access joinUrl & recordings
    const grantedView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_paid',
    });
    expect(grantedView.canJoin).toBe(true);
    expect(grantedView.accessReason).toBe('GRANTED_ENTITLEMENT');
    expect(grantedView.joinUrl).toBe(session.joinUrl);
    expect(grantedView.recordings).toHaveLength(1);

    // ADR-0009 non-transitivity: live_session entitlement NEVER unlocks an unrelated paid test
    const unrelatedTestAccess = await EntitlementService.evaluateAccess({
      principalUserId: 'learner_paid',
      resourceType: 'test',
      resourceId: 'paid_test_unrelated',
      action: 'attempt',
      resourceVisibility: 'public_paid',
    });
    expect(unrelatedTestAccess.allowed).toBe(false);
    expect(unrelatedTestAccess.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // Revoking entitlement immediately blocks joinUrl & recordings
    await revokeEntitlementById(grant.id);
    const revokedView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_paid',
    });
    expect(revokedView.canJoin).toBe(false);
    expect(revokedView.accessReason).toBe('DENIED_REVOKED');
    expect(revokedView.joinUrl).toBeNull();
    expect(revokedView.recordings).toHaveLength(0);
  });

  it('enforces session lifecycle transitions, maxParticipants capacity guard, attendance tracking, and host-only zero-PII summary', async () => {
    const session = await createLiveSession({
      actorUserId: 'host_mentor',
      workspaceScope: 'personal',
      coHostUserIds: ['cohost_1'],
      title: 'Small-Group Mentoring (Cap 1)',
      sessionKind: 'mentoring',
      provisioningMode: 'provider_managed',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'UTC',
      maxParticipants: 1,
      accessModel: 'invite_only',
      targetLearnerUserIds: ['learner_1', 'learner_2'],
    });

    expect(liveProvider.provisionedCalls).toHaveLength(1);

    // Learner cannot start session or join before live
    await expectLiveErrorCode(
      () =>
        transitionLiveSessionStatus({
          sessionId: session.id,
          actorUserId: 'learner_1',
          targetStatus: 'live',
        }),
      'FORBIDDEN',
    );
    await expectLiveErrorCode(
      () =>
        recordLearnerSessionJoin({
          sessionId: session.id,
          learnerUserId: 'learner_1',
        }),
      'INVALID_STATE_TRANSITION',
    );
    // Cannot jump directly scheduled -> ended
    await expectLiveErrorCode(
      () =>
        transitionLiveSessionStatus({
          sessionId: session.id,
          actorUserId: 'host_mentor',
          targetStatus: 'ended',
        }),
      'INVALID_STATE_TRANSITION',
    );

    // Co-host starts session -> live
    const liveSession = await transitionLiveSessionStatus({
      sessionId: session.id,
      actorUserId: 'cohost_1',
      targetStatus: 'live',
    });
    expect(liveSession.status).toBe('live');
    expect(liveSession.startedAt).not.toBeNull();

    // Uninvited learner cannot join
    await expectLiveErrorCode(
      () =>
        recordLearnerSessionJoin({
          sessionId: session.id,
          learnerUserId: 'learner_uninvited',
        }),
      'FORBIDDEN',
    );

    // Learner 1 joins (takes seat 1/1)
    const join1 = await recordLearnerSessionJoin({
      sessionId: session.id,
      learnerUserId: 'learner_1',
    });
    expect(join1.status).toBe('joined');
    expect(join1.source).toBe('self_join');

    // Learner 1 re-joining is idempotent and does not violate capacity
    const rejoin1 = await recordLearnerSessionJoin({
      sessionId: session.id,
      learnerUserId: 'learner_1',
    });
    expect(rejoin1.id).toBe(join1.id);

    // Learner 2 hits maxParticipants capacity guard -> SESSION_FULL
    await expectLiveErrorCode(
      () =>
        recordLearnerSessionJoin({
          sessionId: session.id,
          learnerUserId: 'learner_2',
        }),
      'SESSION_FULL',
    );

    // Host marks Learner 1 attended & Learner 2 excused; students cannot mark or view summary
    await expectLiveErrorCode(
      () =>
        markLiveSessionAttendance({
          sessionId: session.id,
          actorUserId: 'learner_1',
          learnerUserId: 'learner_2',
          status: 'absent',
        }),
      'FORBIDDEN',
    );
    await expectLiveErrorCode(
      () =>
        markLiveSessionAttendance({
          sessionId: session.id,
          actorUserId: 'host_mentor',
          learnerUserId: 'learner_1',
          status: 'attended',
          durationSeconds: -10,
        }),
      'VALIDATION_ERROR',
    );

    const marked1 = await markLiveSessionAttendance({
      sessionId: session.id,
      actorUserId: 'host_mentor',
      learnerUserId: 'learner_1',
      status: 'attended',
      durationSeconds: 2700,
    });
    expect(marked1.status).toBe('attended');
    expect(marked1.durationSeconds).toBe(2700);
    expect(marked1.markedByUserId).toBe('host_mentor');

    await markLiveSessionAttendance({
      sessionId: session.id,
      actorUserId: 'cohost_1',
      learnerUserId: 'learner_2',
      status: 'excused',
      durationSeconds: 0,
    });

    // Student denied attendance summary
    await expectLiveErrorCode(
      () =>
        getLiveSessionAttendanceSummary({
          sessionId: session.id,
          actorUserId: 'learner_1',
        }),
      'FORBIDDEN',
    );

    // Host gets accurate summary with zero private personal learner records
    const summary = await getLiveSessionAttendanceSummary({
      sessionId: session.id,
      actorUserId: 'host_mentor',
    });
    expect(summary.targetedOrRegisteredCount).toBe(2);
    expect(summary.attendedCount).toBe(1);
    expect(summary.excusedCount).toBe(1);
    expect(summary.averageDurationSeconds).toBe(2700);
    expect(summary.boundaryNotice).toContain('strictly isolated');
    const summaryJson = JSON.stringify(summary);
    expect(summaryJson).not.toContain('personalPlan');
    expect(summaryJson).not.toContain('personalNotes');

    // Host ends session -> triggers provider endRoom & hides joinUrl + blocks future joins
    const endedSession = await transitionLiveSessionStatus({
      sessionId: session.id,
      actorUserId: 'host_mentor',
      targetStatus: 'ended',
    });
    expect(endedSession.status).toBe('ended');
    expect(endedSession.endedAt).not.toBeNull();
    expect(liveProvider.endedCalls).toHaveLength(1);
    expect(liveProvider.endedCalls[0]?.externalRoomId).toBe(
      session.externalRoomId,
    );

    // Ended session hides joinUrl even for authorised learners & host, and blocks joins
    const endedView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_1',
    });
    expect(endedView.canJoin).toBe(false);
    expect(endedView.joinUrl).toBeNull();
    expect(endedView.accessReason).toBe('SESSION_ENDED');

    await expectLiveErrorCode(
      () =>
        recordLearnerSessionJoin({
          sessionId: session.id,
          learnerUserId: 'learner_1',
        }),
      'INVALID_STATE_TRANSITION',
    );
    await expectLiveErrorCode(
      () =>
        transitionLiveSessionStatus({
          sessionId: session.id,
          actorUserId: 'host_mentor',
          targetStatus: 'live',
        }),
      'INVALID_STATE_TRANSITION',
    );
  });

  it('supports recording lifecycle revocation, attachments, redacted live.* audit events, and fail-closed FirestoreLiveLearningRepository', async () => {
    const session = await createLiveSession({
      actorUserId: 'host_1',
      workspaceScope: 'personal',
      title: 'Calculus Workshop',
      sessionKind: 'workshop',
      provisioningMode: 'provider_managed',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'UTC',
      accessModel: 'free_open',
    });

    await transitionLiveSessionStatus({
      sessionId: session.id,
      actorUserId: 'host_1',
      targetStatus: 'live',
    });
    await recordLearnerSessionJoin({
      sessionId: session.id,
      learnerUserId: 'learner_x',
    });

    const rec = await publishLiveRecording({
      sessionId: session.id,
      actorUserId: 'host_1',
      title: 'Part 1: Integration by Parts',
      recordingUrl: 'https://recordings.studybuddy.example/calc-part1.mp4',
      durationSeconds: 1800,
      visibility: 'session_participants_only',
    });
    const att = await addLiveSessionAttachment({
      sessionId: session.id,
      actorUserId: 'host_1',
      kind: 'practice_ref',
      title: 'Integration Practice Set',
      referenceId: 'practice_set_42',
    });
    expect(att.referenceId).toBe('practice_set_42');

    // Participant sees session_participants_only recording; non-participant does not
    const participantView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_x',
    });
    expect(participantView.recordings).toHaveLength(1);
    expect(participantView.attachments).toHaveLength(1);

    const nonParticipantView = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_never_joined',
    });
    expect(nonParticipantView.recordings).toHaveLength(0);

    // Learner cannot revoke recording
    await expectLiveErrorCode(
      () =>
        revokeLiveRecording({
          sessionId: session.id,
          recordingId: rec.id,
          actorUserId: 'learner_x',
        }),
      'FORBIDDEN',
    );

    // Host revokes recording -> immediately removed from getLiveSessionAccessView (even for host & participants)
    const revoked = await revokeLiveRecording({
      sessionId: session.id,
      recordingId: rec.id,
      actorUserId: 'host_1',
    });
    expect(revoked.visibility).toBe('revoked');
    expect(revoked.revokedAt).not.toBeNull();

    const afterRevokeParticipant = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'learner_x',
    });
    expect(afterRevokeParticipant.recordings).toHaveLength(0);

    const afterRevokeHost = await getLiveSessionAccessView({
      sessionId: session.id,
      actorUserId: 'host_1',
    });
    expect(afterRevokeHost.recordings).toHaveLength(0);

    // Cancel a second session to also exercise live.session.cancelled audit event
    const cancelledSession = await createLiveSession({
      actorUserId: 'host_1',
      workspaceScope: 'personal',
      title: 'Session To Cancel',
      sessionKind: 'live_class',
      provisioningMode: 'provider_managed',
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'UTC',
      accessModel: 'free_open',
    });
    await transitionLiveSessionStatus({
      sessionId: cancelledSession.id,
      actorUserId: 'host_1',
      targetStatus: 'cancelled',
    });
    await transitionLiveSessionStatus({
      sessionId: session.id,
      actorUserId: 'host_1',
      targetStatus: 'ended',
    });

    // Verify all 7 redacted live.* audit events were emitted with zero joinUrl/recordingUrl leakage
    const events = await listEvents(50);
    const eventTypes = new Set(events.map((e) => e.eventType));
    expect(eventTypes.has('live.session.created')).toBe(true);
    expect(eventTypes.has('live.session.started')).toBe(true);
    expect(eventTypes.has('live.session.ended')).toBe(true);
    expect(eventTypes.has('live.session.cancelled')).toBe(true);
    expect(eventTypes.has('live.attendance.recorded')).toBe(true);
    expect(eventTypes.has('live.recording.published')).toBe(true);
    expect(eventTypes.has('live.recording.revoked')).toBe(true);
    const auditBlob = JSON.stringify(events);
    expect(auditBlob).not.toContain('https://live.studybuddy.example');
    expect(auditBlob).not.toContain('https://recordings.studybuddy.example');

    // Lazy-env fail-closed FirestoreLiveLearningRepository throws PERSISTENCE_NOT_CONFIGURED when unconfigured
    const firestoreRepo = new FirestoreLiveLearningRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expectLiveErrorCode(
      () => firestoreRepo.getSessionById(session.id),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectLiveErrorCode(
      () => firestoreRepo.listAllSessions(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectLiveErrorCode(
      () => firestoreRepo.listAttendanceBySession(session.id),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectLiveErrorCode(
      () => firestoreRepo.listRecordingsBySession(session.id),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectLiveErrorCode(
      () => firestoreRepo.listAttachmentsBySession(session.id),
      'PERSISTENCE_NOT_CONFIGURED',
    );
  });
});

function createLiveSessionAuthAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<string, { uid: string; email: string; displayName: string }> = {
    'cookie-admin-a': {
      uid: 'admin_a',
      email: 'admin-a@studybuddy.test',
      displayName: 'Admin A',
    },
    'cookie-teacher-a': {
      uid: 'teacher_a',
      email: 'teacher-a@studybuddy.test',
      displayName: 'Teacher A',
    },
    'cookie-student-a': {
      uid: 'student_a',
      email: 'student-a@studybuddy.test',
      displayName: 'Student A',
    },
    'cookie-student-b': {
      uid: 'student_b',
      email: 'student-b@studybuddy.test',
      displayName: 'Student B',
    },
    'cookie-student-c': {
      uid: 'student_c',
      email: 'student-c@studybuddy.test',
      displayName: 'Student C',
    },
    'cookie-admin-b': {
      uid: 'admin_b',
      email: 'admin-b@studybuddy.test',
      displayName: 'Admin B',
    },
    'cookie-creator': {
      uid: 'creator_host',
      email: 'creator@studybuddy.test',
      displayName: 'Creator Host',
    },
    'cookie-learner-paid': {
      uid: 'learner_paid',
      email: 'paid@studybuddy.test',
      displayName: 'Paid Learner',
    },
  };

  return {
    providerName: 'mock-live-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-teacher-a';
    },
    async verifySessionCookie(sessionCookie) {
      const found = users[sessionCookie];
      if (!found) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: found.uid,
        email: found.email,
        emailVerified: true,
        displayName: found.displayName,
        photoURL: null,
        authTime: nowSeconds - 60,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {
      return;
    },
  };
}

function buildAuthedGet(url: string, cookieValue: string): Request {
  return new Request(url, {
    method: 'GET',
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${cookieValue}`,
    },
  });
}

function buildAuthedPost(
  url: string,
  cookieValue: string,
  body: unknown,
  includeCsrf = true,
): Request {
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${cookieValue}`,
    'content-type': 'application/json',
  };
  if (includeCsrf) {
    headers.origin = 'http://localhost:3000';
    headers.host = 'localhost:3000';
    headers[CSRF_HEADER_NAME] = CSRF_HEADER_VALUE;
  }
  return new Request(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

describe('Phase 18 — Live Learning API Routes & /app/live UI Integration (P18-02)', () => {
  let liveRepo: MemoryLiveLearningRepository;
  let liveProvider: TestLiveProviderAdapter;
  let institutionRepo: MemoryInstitutionRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const START_ISO = '2026-12-15T10:00:00.000Z';
  const END_ISO = '2026-12-15T11:30:00.000Z';

  beforeEach(() => {
    liveRepo = new MemoryLiveLearningRepository();
    liveProvider = new TestLiveProviderAdapter();
    institutionRepo = new MemoryInstitutionRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(createSessionService(createLiveSessionAuthAdapter()));
    setLiveLearningRepositoryForTesting(liveRepo);
    setLiveProviderAdapterForTesting(liveProvider);
    setInstitutionRepositoryForTesting(institutionRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setLiveLearningRepositoryForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('enforces 401 auth, 403 CSRF/RBAC, 400 strict Zod & SSRF URL guards, 404 non-leaking lookup, 503 persistence & LIVE_PROVIDER_NOT_CONFIGURED, and no-store', async () => {
    // 401 unauthenticated across all routes
    const unauthSessionsGet = await sessionsGet(
      new Request('http://localhost:3000/api/workspace/live/sessions'),
    );
    expect(unauthSessionsGet.status).toBe(401);
    expect(unauthSessionsGet.headers.get('cache-control')).toBe('no-store');

    const unauthAttendanceGet = await attendanceGet(
      new Request('http://localhost:3000/api/workspace/live/attendance?sessionId=live_1'),
    );
    expect(unauthAttendanceGet.status).toBe(401);
    expect(unauthAttendanceGet.headers.get('cache-control')).toBe('no-store');

    const unauthRecPost = await recordingsPost(
      new Request('http://localhost:3000/api/workspace/live/recordings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_recording', sessionId: 'live_1', recordingId: 'rec_1' }),
      }),
    );
    expect(unauthRecPost.status).toBe(401);

    // 403 CSRF missing on POST routes
    const noCsrfSessionPost = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        { action: 'transition_status', sessionId: 'live_1', nextStatus: 'live' },
        false,
      ),
    );
    expect(noCsrfSessionPost.status).toBe(403);
    expect(noCsrfSessionPost.headers.get('cache-control')).toBe('no-store');

    const noCsrfAttendancePost = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-student-a',
        { action: 'join', sessionId: 'live_1' },
        false,
      ),
    );
    expect(noCsrfAttendancePost.status).toBe(403);

    const noCsrfRecPost = await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-teacher-a',
        { action: 'revoke_recording', sessionId: 'live_1', recordingId: 'rec_1' },
        false,
      ),
    );
    expect(noCsrfRecPost.status).toBe(403);

    // 400 .strict() rejects unknown fields
    const strictReject = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'create_session',
          workspaceScope: 'personal',
          title: 'Strict Check',
          sessionKind: 'live_class',
          provisioningMode: 'external_https_link',
          externalJoinUrl: 'https://meet.example.com/ok',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'free_open',
          injectedAdminFlag: true,
        },
      ),
    );
    expect(strictReject.status).toBe(400);

    // 400 non-https & SSRF URLs rejected
    for (const badUrl of [
      'http://meet.example.com/plain',
      'https://169.254.169.254/latest/meta-data',
      'javascript:alert(1)',
    ]) {
      const badUrlRes = await sessionsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/sessions',
          'cookie-teacher-a',
          {
            action: 'create_session',
            workspaceScope: 'personal',
            title: 'SSRF Check',
            sessionKind: 'live_class',
            provisioningMode: 'external_https_link',
            externalJoinUrl: badUrl,
            scheduledStartAt: START_ISO,
            scheduledEndAt: END_ISO,
            timezone: 'UTC',
            accessModel: 'free_open',
          },
        ),
      );
      expect(badUrlRes.status).toBe(400);
    }

    // 404 non-leaking lookup on unknown session ID
    const notFoundSession = await sessionsGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/live/sessions?sessionId=live_nonexistent',
        'cookie-student-a',
      ),
    );
    expect(notFoundSession.status).toBe(404);
    expect(notFoundSession.headers.get('cache-control')).toBe('no-store');

    // 503 LIVE_PROVIDER_NOT_CONFIGURED on default UnconfiguredLiveProviderAdapter
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());
    const listUnconfiguredProvider = await sessionsGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
      ),
    );
    expect(listUnconfiguredProvider.status).toBe(200);
    const listUnconfiguredBody = (await listUnconfiguredProvider.json()) as {
      providerConfigured: boolean;
    };
    expect(listUnconfiguredBody.providerConfigured).toBe(false);

    const providerManagedFail = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'create_session',
          workspaceScope: 'personal',
          title: 'Needs Provider',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'free_open',
        },
      ),
    );
    expect(providerManagedFail.status).toBe(503);
    const providerManagedBody = (await providerManagedFail.json()) as {
      error: { code: string };
    };
    expect(providerManagedBody.error.code).toBe('LIVE_PROVIDER_NOT_CONFIGURED');

    // 503 PERSISTENCE_NOT_CONFIGURED when FirestoreLiveLearningRepository is unconfigured
    setLiveLearningRepositoryForTesting(new FirestoreLiveLearningRepository());
    const unconfiguredGet = await sessionsGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
      ),
    );
    expect(unconfiguredGet.status).toBe(503);
    const unconfiguredBody = (await unconfiguredGet.json()) as {
      error: { code: string };
    };
    expect(unconfiguredBody.error.code).toBe('PERSISTENCE_NOT_CONFIGURED');
  });

  it('executes end-to-end selective institutional targeting, capacity guard, zero-PII attendance summary, recording revocation, and zero personal-plan mutation via API routes', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Apex Academy',
      slug: 'apex-live-api',
      createdByUserId: 'admin_a',
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'teacher_a',
      roles: ['teacher'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_a',
      roles: ['student'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_b',
      roles: ['student'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_c',
      roles: ['student'],
    });

    const cohort1 = await createInstitutionCohort({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      kind: 'batch',
      name: 'Cohort 1',
      code: 'C1',
      academicTerm: '2026-27',
      teacherUserIds: ['teacher_a'],
      studentUserIds: ['student_a', 'student_c'],
    });
    await createInstitutionCohort({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      kind: 'batch',
      name: 'Cohort 2',
      code: 'C2',
      academicTerm: '2026-27',
      teacherUserIds: ['teacher_a'],
      studentUserIds: ['student_b'],
    });

    // Student A's personal plan must remain byte-for-byte untouched
    const sourcePlan = await createStudyPlanSource({
      ownerUserId: 'student_a',
      workspaceScope: 'personal',
      tenantId: null,
      title: 'Personal JEE Plan',
      description: 'Independent schedule',
      objective: 'Complete Physics',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 90,
      sourceItems: [
        {
          itemId: 'item_keep_1',
          title: 'Optics Problem Set',
          scheduledDate: '2026-12-15',
          durationMinutes: 60,
          recurrence: 'none',
        },
      ],
    });
    const planBefore = await adoptStudyPlan(sourcePlan.id, 'student_a');
    const itemsBeforeJson = JSON.stringify(planBefore.items);

    // Student A cannot create an institutional session -> 403
    const studentCreateRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-student-a',
        {
          action: 'create_session',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Student Unauth Class',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          accessModel: 'institution_targeted',
          targetCohortIds: [cohort1.id],
        },
      ),
    );
    expect(studentCreateRes.status).toBe(403);

    // Teacher A creates Cohort 1 session with maxParticipants: 1 -> 201
    const createRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'create_session',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          cohortId: cohort1.id,
          title: 'Electrostatics Live Doubt Session',
          description: 'Cohort 1 only',
          sessionKind: 'doubt_clearing',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'Asia/Kolkata',
          maxParticipants: 1,
          accessModel: 'institution_targeted',
          targetCohortIds: [cohort1.id],
          linkedStudyPlanId: sourcePlan.id,
        },
      ),
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('cache-control')).toBe('no-store');
    const createdBody = (await createRes.json()) as {
      session: { id: string; joinUrl: string };
    };
    const sessionId = createdBody.session.id;

    // Directory list strips joinUrl from every item
    const dirStudentA = await sessionsGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-student-a',
      ),
    );
    expect(dirStudentA.status).toBe(200);
    const dirStudentABody = (await dirStudentA.json()) as {
      sessions: Array<Record<string, unknown> & { session: Record<string, unknown> }>;
      providerConfigured: boolean;
    };
    expect(dirStudentABody.providerConfigured).toBe(true);
    expect(dirStudentABody.sessions).toHaveLength(1);
    expect('joinUrl' in dirStudentABody.sessions[0]!).toBe(false);
    expect('joinUrl' in dirStudentABody.sessions[0]!.session).toBe(false);

    // Invalid lifecycle jump scheduled -> ended returns 409 INVALID_STATE_TRANSITION
    const badTransition = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'transition_status',
          sessionId,
          nextStatus: 'ended',
        },
      ),
    );
    expect(badTransition.status).toBe(409);
    const badTransitionBody = (await badTransition.json()) as {
      error: { code: string };
    };
    expect(badTransitionBody.error.code).toBe('INVALID_STATE_TRANSITION');

    // Teacher starts session -> live (200)
    const startRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'transition_status',
          sessionId,
          nextStatus: 'live',
        },
      ),
    );
    expect(startRes.status).toBe(200);

    // Teacher attaches worksheet (201) & publishes recording (201)
    const attRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'add_attachment',
          sessionId,
          kind: 'resource',
          title: 'Gauss Law Notes',
          externalUrl: 'https://resources.studybuddy.example/gauss.pdf',
        },
      ),
    );
    expect(attRes.status).toBe(201);

    const pubRecRes = await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-teacher-a',
        {
          action: 'publish_recording',
          sessionId,
          title: 'Batch 1 Replay',
          recordingUrl: 'https://recordings.studybuddy.example/batch1.mp4',
          durationSeconds: 2400,
          visibility: 'institution_targeted',
        },
      ),
    );
    expect(pubRecRes.status).toBe(201);
    const pubRecBody = (await pubRecRes.json()) as {
      recording: { id: string };
    };

    // Student A (Cohort 1) gets canJoin: true + joinUrl + recordings + attachments
    const viewARes = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-student-a',
      ),
    );
    expect(viewARes.status).toBe(200);
    const viewABody = (await viewARes.json()) as {
      accessView: {
        canJoin: boolean;
        joinUrl: string | null;
        recordings: unknown[];
        attachments: unknown[];
      };
    };
    expect(viewABody.accessView.canJoin).toBe(true);
    expect(viewABody.accessView.joinUrl).toBe(createdBody.session.joinUrl);
    expect(viewABody.accessView.recordings).toHaveLength(1);
    expect(viewABody.accessView.attachments).toHaveLength(1);

    // Student B (Cohort 2 of same institution) gets NO joinUrl, NO recordings, NO attachments
    const viewBRes = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-student-b',
      ),
    );
    expect(viewBRes.status).toBe(200);
    const viewBBody = (await viewBRes.json()) as {
      accessView: {
        canJoin: boolean;
        accessReason: string;
        joinUrl: string | null;
        recordings: unknown[];
        attachments: unknown[];
      };
    };
    expect(viewBBody.accessView.canJoin).toBe(false);
    expect(viewBBody.accessView.accessReason).toBe('DENIED_NOT_TARGETED');
    expect(viewBBody.accessView.joinUrl).toBeNull();
    expect(viewBBody.accessView.recordings).toHaveLength(0);
    expect(viewBBody.accessView.attachments).toHaveLength(0);

    // Cross-tenant admin_b gets non-leaking 404
    const viewCrossRes = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-admin-b',
      ),
    );
    expect(viewCrossRes.status).toBe(404);

    // Student B join attempt -> 403
    const joinBRes = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-student-b',
        { action: 'join', sessionId },
      ),
    );
    expect(joinBRes.status).toBe(403);

    // Student A joins -> 200 { attendance, accessView }
    const joinARes = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-student-a',
        { action: 'join', sessionId },
      ),
    );
    expect(joinARes.status).toBe(200);
    const joinABody = (await joinARes.json()) as {
      attendance: { status: string };
      accessView: { canJoin: boolean; joinUrl: string | null };
    };
    expect(joinABody.attendance.status).toBe('joined');
    expect(joinABody.accessView.joinUrl).toBe(createdBody.session.joinUrl);

    // Student C (also Cohort 1) hits capacity 1 -> 409 SESSION_FULL
    const joinCRes = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-student-c',
        { action: 'join', sessionId },
      ),
    );
    expect(joinCRes.status).toBe(409);
    const joinCBody = (await joinCRes.json()) as { error: { code: string } };
    expect(joinCBody.error.code).toBe('SESSION_FULL');

    // Student A denied attendance summary -> 403
    const studentSummaryRes = await attendanceGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/attendance?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-student-a',
      ),
    );
    expect(studentSummaryRes.status).toBe(403);

    // Teacher marks Student A attended & reads zero-PII attendance summary -> 200
    const markRes = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-teacher-a',
        {
          action: 'mark_attendance',
          sessionId,
          learnerUserId: 'student_a',
          status: 'attended',
          durationSeconds: 3000,
        },
      ),
    );
    expect(markRes.status).toBe(200);

    const hostSummaryRes = await attendanceGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/attendance?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-teacher-a',
      ),
    );
    expect(hostSummaryRes.status).toBe(200);
    const hostSummaryBody = (await hostSummaryRes.json()) as {
      summary: { attendedCount: number; averageDurationSeconds: number; boundaryNotice: string };
    };
    expect(hostSummaryBody.summary.attendedCount).toBe(1);
    expect(hostSummaryBody.summary.averageDurationSeconds).toBe(3000);
    expect(hostSummaryBody.summary.boundaryNotice).toContain('strictly isolated');

    // Revoke recording -> immediately hidden from GET /sessions?sessionId=
    const revokeRes = await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-teacher-a',
        {
          action: 'revoke_recording',
          sessionId,
          recordingId: pubRecBody.recording.id,
        },
      ),
    );
    expect(revokeRes.status).toBe(200);

    const viewAAfterRevoke = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        'cookie-student-a',
      ),
    );
    expect(viewAAfterRevoke.status).toBe(200);
    const viewAAfterRevokeBody = (await viewAAfterRevoke.json()) as {
      accessView: { recordings: unknown[] };
    };
    expect(viewAAfterRevokeBody.accessView.recordings).toHaveLength(0);

    // Verify Student A's PersonalPlanInstance.items remained byte-for-byte untouched
    const planAfter = await plannerRepo.getPersonalPlanInstanceById(planBefore.id);
    expect(JSON.stringify(planAfter!.items)).toBe(itemsBeforeJson);
  });

  it('enforces ADR-0009 entitlement gating and immediate revocation over /api/workspace/live/sessions', async () => {
    const createRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-creator',
        {
          action: 'create_session',
          workspaceScope: 'personal',
          title: 'Paid Organic Chemistry Live',
          sessionKind: 'workshop',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'entitlement_required',
        },
      ),
    );
    expect(createRes.status).toBe(201);
    const { session } = (await createRes.json()) as {
      session: { id: string; joinUrl: string };
    };

    await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-creator',
        {
          action: 'publish_recording',
          sessionId: session.id,
          title: 'Paid Replay',
          recordingUrl: 'https://recordings.studybuddy.example/paid.mp4',
          durationSeconds: 3600,
          visibility: 'entitlement_required',
        },
      ),
    );

    // Denied before entitlement
    const beforeGrant = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session.id)}`,
        'cookie-learner-paid',
      ),
    );
    expect(beforeGrant.status).toBe(200);
    const beforeBody = (await beforeGrant.json()) as {
      accessView: { canJoin: boolean; joinUrl: string | null; recordings: unknown[] };
    };
    expect(beforeBody.accessView.canJoin).toBe(false);
    expect(beforeBody.accessView.joinUrl).toBeNull();
    expect(beforeBody.accessView.recordings).toHaveLength(0);

    // Grant entitlement -> exposes joinUrl and recording
    const grant = await grantEntitlementIdempotent({
      principalUserId: 'learner_paid',
      resourceType: 'live_session',
      resourceId: session.id,
      grantSource: 'purchase',
      grantedBy: 'commerce_service',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: `ent_route_live_${session.id}`,
    });

    const duringGrant = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session.id)}`,
        'cookie-learner-paid',
      ),
    );
    const duringBody = (await duringGrant.json()) as {
      accessView: { canJoin: boolean; joinUrl: string | null; recordings: unknown[] };
    };
    expect(duringBody.accessView.canJoin).toBe(true);
    expect(duringBody.accessView.joinUrl).toBe(session.joinUrl);
    expect(duringBody.accessView.recordings).toHaveLength(1);

    // Revoke entitlement -> immediately hides joinUrl and recordings
    await revokeEntitlementById(grant.id);
    const afterRevoke = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session.id)}`,
        'cookie-learner-paid',
      ),
    );
    const afterBody = (await afterRevoke.json()) as {
      accessView: {
        canJoin: boolean;
        accessReason: string;
        joinUrl: string | null;
        recordings: unknown[];
      };
    };
    expect(afterBody.accessView.canJoin).toBe(false);
    expect(afterBody.accessView.accessReason).toBe('DENIED_REVOKED');
    expect(afterBody.accessView.joinUrl).toBeNull();
    expect(afterBody.accessView.recordings).toHaveLength(0);
  });

  it('renders LiveLearningWorkspaceView SSR cleanly across populated, provider-unconfigured, and empty states with zero @/server/ client imports and AppShell /app/live nav wiring', () => {
    // Verify AppShell learner nav includes /app/live
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/live',
    );
    const liveNav = navItems.find((item) => item.href === '/app/live');
    expect(liveNav).toBeDefined();
    expect(liveNav?.label).toBe('Live Learning');
    expect(liveNav?.shortLabel).toBe('LV');
    expect(liveNav?.active).toBe(true);

    // Verify client boundary: zero @/server/ imports in client components
    const viewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/workspace/LiveLearningWorkspaceView.tsx'),
      'utf8',
    );
    const typesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/workspace/liveLearningClientTypes.ts'),
      'utf8',
    );
    expect(viewSrc).not.toContain('@/server/');
    expect(typesSrc).not.toContain('@/server/');

    const sampleSession = {
      id: 'live_demo_1',
      schemaVersion: 1 as const,
      workspaceScope: 'institution' as const,
      hostUserId: 'teacher_a',
      coHostUserIds: [],
      institutionId: 'inst_1',
      cohortId: 'cohort_1',
      title: 'Electrostatics Doubt Clearing',
      description: 'Targeted live problem-solving for Batch 1.',
      sessionKind: 'doubt_clearing' as const,
      status: 'live' as const,
      provisioningMode: 'external_https_link' as const,
      providerKind: 'google_meet_adapter' as const,
      externalRoomId: null,
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'Asia/Kolkata',
      maxParticipants: 30,
      accessModel: 'institution_targeted' as const,
      linkedResourceType: null,
      linkedResourceId: null,
      targetCohortIds: ['cohort_1'],
      targetLearnerUserIds: [],
      linkedAssignmentId: null,
      linkedStudyPlanId: null,
      linkedTopicIds: [],
      startedAt: START_ISO,
      endedAt: null,
      cancelledAt: null,
      createdAt: START_ISO,
      updatedAt: START_ISO,
    };

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LiveLearningWorkspaceView, {
          userId: 'teacher_a',
          institutions: [{ id: 'inst_1', name: 'Apex Academy', roles: ['teacher'] }],
          initialSessions: [
            {
              session: sampleSession,
              canJoin: true,
              accessReason: 'GRANTED_HOST_OR_STAFF',
              recordingsCount: 1,
              attachmentsCount: 1,
              myAttendance: null,
              personalScheduleBoundaryNote:
                'Live sessions never silently modify personal study plans.',
            },
          ],
          initialAccessView: {
            session: sampleSession,
            canJoin: true,
            accessReason: 'GRANTED_HOST_OR_STAFF',
            joinUrl: 'https://meet.example.com/physics-batch-1',
            recordings: [
              {
                id: 'rec_1',
                schemaVersion: 1,
                sessionId: 'live_demo_1',
                institutionId: 'inst_1',
                title: 'Batch 1 Replay',
                recordingUrl: 'https://recordings.example.com/batch1.mp4',
                durationSeconds: 1800,
                visibility: 'institution_targeted',
                publishedByUserId: 'teacher_a',
                publishedAt: START_ISO,
                revokedAt: null,
                createdAt: START_ISO,
                updatedAt: START_ISO,
              },
            ],
            attachments: [
              {
                id: 'attm_1',
                schemaVersion: 1,
                sessionId: 'live_demo_1',
                institutionId: 'inst_1',
                kind: 'resource',
                title: 'Gauss Law Worksheet',
                referenceId: null,
                externalUrl: 'https://resources.example.com/gauss.pdf',
                createdByUserId: 'teacher_a',
                createdAt: START_ISO,
              },
            ],
            myAttendance: null,
            personalScheduleBoundaryNote:
              'Live sessions never silently modify personal study plans.',
          },
          initialAttendanceSummary: null,
          providerConfigured: false,
          persistenceConfigured: true,
        }),
      ),
    );

    expect(populatedHtml).toContain('Electrostatics Doubt Clearing');
    expect(populatedHtml).toContain('LIVE_PROVIDER_NOT_CONFIGURED');
    expect(populatedHtml).toContain('Personal Study Plans Never Overwritten');
    expect(populatedHtml).toContain('Join Live Session');
    expect(populatedHtml).toContain('Batch 1 Replay');
    expect(populatedHtml).toContain('Gauss Law Worksheet');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LiveLearningWorkspaceView, {
          userId: 'student_a',
          institutions: [],
          initialSessions: [],
          initialAccessView: null,
          initialAttendanceSummary: null,
          providerConfigured: false,
          persistenceConfigured: true,
        }),
      ),
    );
    expect(emptyHtml).toContain('No live learning sessions available yet');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 18 — Live Learning Resilience, Security Matrix & Multi-Tab SSR (P18-03)', () => {
  let liveRepo: MemoryLiveLearningRepository;
  let liveProvider: TestLiveProviderAdapter;
  let institutionRepo: MemoryInstitutionRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const START_ISO = '2026-12-16T09:00:00.000Z';
  const END_ISO = '2026-12-16T10:30:00.000Z';

  beforeEach(() => {
    liveRepo = new MemoryLiveLearningRepository();
    liveProvider = new TestLiveProviderAdapter();
    institutionRepo = new MemoryInstitutionRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(createSessionService(createLiveSessionAuthAdapter()));
    setLiveLearningRepositoryForTesting(liveRepo);
    setLiveProviderAdapterForTesting(liveProvider);
    setInstitutionRepositoryForTesting(institutionRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setLiveLearningRepositoryForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('strips joinUrl from directory lists for both hosts and learners, returns non-leaking 404 on inaccessible sessions, enforces ADR-0012 fail-closed adapter, and rejects SSRF URLs across all URL fields', async () => {
    // 1. Default UnconfiguredLiveProviderAdapter blocks provider_managed (503) while external_https_link works (201)
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());
    const unconfiguredProviderRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'create_session',
          workspaceScope: 'personal',
          title: 'Provider Managed Blocked',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'free_open',
        },
      ),
    );
    expect(unconfiguredProviderRes.status).toBe(503);
    expect(unconfiguredProviderRes.headers.get('cache-control')).toBe('no-store');
    expect(
      ((await unconfiguredProviderRes.json()) as { error: { code: string } }).error.code,
    ).toBe('LIVE_PROVIDER_NOT_CONFIGURED');

    const secretJoinUrl = 'https://meet.studybuddy.example/secret-room-xyz';
    const externalCreatedRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-teacher-a',
        {
          action: 'create_session',
          workspaceScope: 'personal',
          title: 'External HTTPS Room',
          sessionKind: 'mentoring',
          provisioningMode: 'external_https_link',
          externalJoinUrl: secretJoinUrl,
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'invite_only',
          targetLearnerUserIds: ['student_a'],
        },
      ),
    );
    expect(externalCreatedRes.status).toBe(201);
    const { session: createdSession } = (await externalCreatedRes.json()) as {
      session: { id: string };
    };

    // 2. Directory list omits joinUrl for BOTH authorised host AND authorised learner
    for (const cookie of ['cookie-teacher-a', 'cookie-student-a']) {
      const dirRes = await sessionsGet(
        buildAuthedGet('http://localhost:3000/api/workspace/live/sessions', cookie),
      );
      expect(dirRes.status).toBe(200);
      expect(dirRes.headers.get('cache-control')).toBe('no-store');
      const rawText = await dirRes.text();
      expect(rawText).not.toContain(secretJoinUrl);
      const parsed = JSON.parse(rawText) as {
        sessions: Array<Record<string, unknown> & { session: Record<string, unknown> }>;
      };
      expect(parsed.sessions).toHaveLength(1);
      expect('joinUrl' in parsed.sessions[0]!).toBe(false);
      expect('joinUrl' in parsed.sessions[0]!.session).toBe(false);
    }

    // 3. Non-leaking 404 for unknown session AND uninvited learner on invite_only session
    const uninvitedRes = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(createdSession.id)}`,
        'cookie-student-b',
      ),
    );
    expect(uninvitedRes.status).toBe(404);
    expect(uninvitedRes.headers.get('cache-control')).toBe('no-store');

    const unknownRes = await sessionsGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/live/sessions?sessionId=live_does_not_exist',
        'cookie-student-b',
      ),
    );
    expect(unknownRes.status).toBe(404);
    expect(await uninvitedRes.text()).toBe(await unknownRes.text());

    // 4. Full HTTPS/SSRF rejection across externalJoinUrl, attachment externalUrl, and recordingUrl
    const unsafeUrls = [
      'http://meet.example.com/insecure',
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'https://127.0.0.1/internal',
      'https://10.0.0.5/private',
      'https://192.168.1.10/lan',
      'https://169.254.169.254/latest/meta-data',
    ];
    for (const badUrl of unsafeUrls) {
      const badCreate = await sessionsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/sessions',
          'cookie-teacher-a',
          {
            action: 'create_session',
            workspaceScope: 'personal',
            title: 'Bad Join URL',
            sessionKind: 'live_class',
            provisioningMode: 'external_https_link',
            externalJoinUrl: badUrl,
            scheduledStartAt: START_ISO,
            scheduledEndAt: END_ISO,
            timezone: 'UTC',
            accessModel: 'free_open',
          },
        ),
      );
      expect(badCreate.status).toBe(400);

      const badAttachment = await sessionsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/sessions',
          'cookie-teacher-a',
          {
            action: 'add_attachment',
            sessionId: createdSession.id,
            kind: 'resource',
            title: 'Unsafe Attachment',
            externalUrl: badUrl,
          },
        ),
      );
      expect(badAttachment.status).toBe(400);

      const badRecording = await recordingsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/recordings',
          'cookie-teacher-a',
          {
            action: 'publish_recording',
            sessionId: createdSession.id,
            title: 'Unsafe Recording',
            recordingUrl: badUrl,
            durationSeconds: 1200,
            visibility: 'session_participants_only',
          },
        ),
      );
      expect(badRecording.status).toBe(400);
    }
  });

  it('enforces ADR-0009 entitlement non-transitivity across live sessions and paid tests, plus immediate dynamic revocation', async () => {
    // Create two separate paid live sessions
    const createSession = async (title: string) => {
      const res = await sessionsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/sessions',
          'cookie-creator',
          {
            action: 'create_session',
            workspaceScope: 'personal',
            title,
            sessionKind: 'workshop',
            provisioningMode: 'provider_managed',
            scheduledStartAt: START_ISO,
            scheduledEndAt: END_ISO,
            timezone: 'UTC',
            accessModel: 'entitlement_required',
          },
        ),
      );
      expect(res.status).toBe(201);
      return ((await res.json()) as { session: { id: string; joinUrl: string } }).session;
    };

    const session1 = await createSession('Paid Physics Session 1');
    const session2 = await createSession('Paid Chemistry Session 2');

    await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-creator',
        {
          action: 'publish_recording',
          sessionId: session1.id,
          title: 'Physics Replay',
          recordingUrl: 'https://recordings.studybuddy.example/phys1.mp4',
          durationSeconds: 1800,
          visibility: 'entitlement_required',
        },
      ),
    );
    await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-creator',
        {
          action: 'publish_recording',
          sessionId: session2.id,
          title: 'Chemistry Replay',
          recordingUrl: 'https://recordings.studybuddy.example/chem2.mp4',
          durationSeconds: 1800,
          visibility: 'entitlement_required',
        },
      ),
    );

    // Grant entitlement ONLY for session1
    const grant = await grantEntitlementIdempotent({
      principalUserId: 'learner_paid',
      resourceType: 'live_session',
      resourceId: session1.id,
      grantSource: 'purchase',
      grantedBy: 'commerce_service',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: `ent_p18_03_nontrans_${session1.id}`,
    });

    // Session 1 unlocked
    const view1Res = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session1.id)}`,
        'cookie-learner-paid',
      ),
    );
    const view1Body = (await view1Res.json()) as {
      accessView: { canJoin: boolean; joinUrl: string | null; recordings: unknown[] };
    };
    expect(view1Body.accessView.canJoin).toBe(true);
    expect(view1Body.accessView.joinUrl).toBe(session1.joinUrl);
    expect(view1Body.accessView.recordings).toHaveLength(1);

    // Session 2 remains strictly locked (non-transitivity between live sessions)
    const view2Res = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session2.id)}`,
        'cookie-learner-paid',
      ),
    );
    const view2Body = (await view2Res.json()) as {
      accessView: {
        canJoin: boolean;
        accessReason: string;
        joinUrl: string | null;
        recordings: unknown[];
      };
    };
    expect(view2Body.accessView.canJoin).toBe(false);
    expect(view2Body.accessView.accessReason).toBe('DENIED_NO_ENTITLEMENT');
    expect(view2Body.accessView.joinUrl).toBeNull();
    expect(view2Body.accessView.recordings).toHaveLength(0);

    // Unrelated paid test remains strictly locked (ADR-0009 non-transitivity across resource types)
    const testDecision = await EntitlementService.evaluateAccess(
      {
        principalUserId: 'learner_paid',
        resourceType: 'test',
        resourceId: 'paid_test_unrelated',
        action: 'attempt',
        resourceVisibility: 'public_paid',
        resourceOwnerUserId: 'creator_host',
        tenantId: null,
      },
      entitlementRepo,
    );
    expect(testDecision.allowed).toBe(false);
    expect(testDecision.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // Immediate dynamic revocation strips joinUrl and recordings on next GET
    await revokeEntitlementById(grant.id);
    const afterRevokeRes = await sessionsGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(session1.id)}`,
        'cookie-learner-paid',
      ),
    );
    const afterRevokeBody = (await afterRevokeRes.json()) as {
      accessView: {
        canJoin: boolean;
        accessReason: string;
        joinUrl: string | null;
        recordings: unknown[];
      };
    };
    expect(afterRevokeBody.accessView.canJoin).toBe(false);
    expect(afterRevokeBody.accessView.accessReason).toBe('DENIED_REVOKED');
    expect(afterRevokeBody.accessView.joinUrl).toBeNull();
    expect(afterRevokeBody.accessView.recordings).toHaveLength(0);
  });

  it('enforces terminal ended/cancelled join lockout, cross-tenant denial, negative duration rejection, zero private PII in attendance summaries, and full 400/503/no-store matrix across all 3 routes', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Vertex Coaching',
      slug: 'vertex-live-p18-03',
      createdByUserId: 'admin_a',
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'teacher_a',
      roles: ['teacher'],
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      targetUserId: 'student_a',
      roles: ['student'],
    });
    const cohort1 = await createInstitutionCohort({
      institutionId: instA.institution.id,
      actorUserId: 'admin_a',
      kind: 'batch',
      name: 'Batch Alpha',
      code: 'BA1',
      academicTerm: '2026-27',
      teacherUserIds: ['teacher_a'],
      studentUserIds: ['student_a'],
    });

    // Cross-tenant admin_b cannot create session inside instA -> 403
    const crossCreateRes = await sessionsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/sessions',
        'cookie-admin-b',
        {
          action: 'create_session',
          workspaceScope: 'institution',
          institutionId: instA.institution.id,
          title: 'Cross Tenant Attack',
          sessionKind: 'live_class',
          provisioningMode: 'provider_managed',
          scheduledStartAt: START_ISO,
          scheduledEndAt: END_ISO,
          timezone: 'UTC',
          accessModel: 'institution_targeted',
          targetCohortIds: [cohort1.id],
        },
      ),
    );
    expect(crossCreateRes.status).toBe(403);

    // Create two sessions: one to end, one to cancel
    const makeInstSession = async (title: string) => {
      const res = await sessionsPost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/sessions',
          'cookie-teacher-a',
          {
            action: 'create_session',
            workspaceScope: 'institution',
            institutionId: instA.institution.id,
            title,
            sessionKind: 'live_class',
            provisioningMode: 'provider_managed',
            scheduledStartAt: START_ISO,
            scheduledEndAt: END_ISO,
            timezone: 'UTC',
            accessModel: 'institution_targeted',
            targetCohortIds: [cohort1.id],
          },
        ),
      );
      expect(res.status).toBe(201);
      return ((await res.json()) as { session: { id: string } }).session.id;
    };

    const endedSessionId = await makeInstSession('Session To End');
    const cancelledSessionId = await makeInstSession('Session To Cancel');

    // Start then end endedSessionId
    expect(
      (
        await sessionsPost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/live/sessions',
            'cookie-teacher-a',
            { action: 'transition_status', sessionId: endedSessionId, nextStatus: 'live' },
          ),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await sessionsPost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/live/sessions',
            'cookie-teacher-a',
            { action: 'transition_status', sessionId: endedSessionId, nextStatus: 'ended' },
          ),
        )
      ).status,
    ).toBe(200);

    // Terminal ended -> live fails closed (409)
    expect(
      (
        await sessionsPost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/live/sessions',
            'cookie-teacher-a',
            { action: 'transition_status', sessionId: endedSessionId, nextStatus: 'live' },
          ),
        )
      ).status,
    ).toBe(409);

    // Cancel cancelledSessionId
    expect(
      (
        await sessionsPost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/live/sessions',
            'cookie-teacher-a',
            { action: 'transition_status', sessionId: cancelledSessionId, nextStatus: 'cancelled' },
          ),
        )
      ).status,
    ).toBe(200);

    // Previously authorised Student A cannot get joinUrl or join either ended or cancelled session
    for (const terminalId of [endedSessionId, cancelledSessionId]) {
      const viewRes = await sessionsGet(
        buildAuthedGet(
          `http://localhost:3000/api/workspace/live/sessions?sessionId=${encodeURIComponent(terminalId)}`,
          'cookie-student-a',
        ),
      );
      expect(viewRes.status).toBe(200);
      const viewBody = (await viewRes.json()) as {
        accessView: { canJoin: boolean; joinUrl: string | null };
      };
      expect(viewBody.accessView.canJoin).toBe(false);
      expect(viewBody.accessView.joinUrl).toBeNull();

      const joinRes = await attendancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/live/attendance',
          'cookie-student-a',
          { action: 'join', sessionId: terminalId },
        ),
      );
      expect(joinRes.status).toBe(409);
    }

    // Attendance guards: student & cross-tenant denied mark_attendance & summary (403); negative duration -> 400
    for (const unauthCookie of ['cookie-student-a', 'cookie-admin-b']) {
      expect(
        (
          await attendanceGet(
            buildAuthedGet(
              `http://localhost:3000/api/workspace/live/attendance?sessionId=${encodeURIComponent(endedSessionId)}`,
              unauthCookie,
            ),
          )
        ).status,
      ).toBe(403);

      expect(
        (
          await attendancePost(
            buildAuthedPost(
              'http://localhost:3000/api/workspace/live/attendance',
              unauthCookie,
              {
                action: 'mark_attendance',
                sessionId: endedSessionId,
                learnerUserId: 'student_a',
                status: 'attended',
                durationSeconds: 600,
              },
            ),
          )
        ).status,
      ).toBe(403);
    }

    const negDurationRes = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-teacher-a',
        {
          action: 'mark_attendance',
          sessionId: endedSessionId,
          learnerUserId: 'student_a',
          status: 'attended',
          durationSeconds: -10,
        },
      ),
    );
    expect(negDurationRes.status).toBe(400);

    // Host summary exposes zero private personal study plans, notes, or exam attempts
    const summaryRes = await attendanceGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/live/attendance?sessionId=${encodeURIComponent(endedSessionId)}`,
        'cookie-teacher-a',
      ),
    );
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.headers.get('cache-control')).toBe('no-store');
    const summaryText = await summaryRes.text();
    expect(summaryText).not.toContain('personalPlanInstances');
    expect(summaryText).not.toContain('personalNotes');
    expect(summaryText).not.toContain('examAttempts');

    // .strict() unknown-field rejection across /attendance and /recordings
    const strictAttendance = await attendancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/attendance',
        'cookie-teacher-a',
        {
          action: 'mark_attendance',
          sessionId: endedSessionId,
          learnerUserId: 'student_a',
          status: 'attended',
          durationSeconds: 600,
          unexpectedKey: true,
        },
      ),
    );
    expect(strictAttendance.status).toBe(400);

    const strictRecording = await recordingsPost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/live/recordings',
        'cookie-teacher-a',
        {
          action: 'revoke_recording',
          sessionId: endedSessionId,
          recordingId: 'rec_1',
          unexpectedKey: true,
        },
      ),
    );
    expect(strictRecording.status).toBe(400);

    // Unconfigured Firestore persistence returns 503 PERSISTENCE_NOT_CONFIGURED + no-store across ALL 3 routes
    setLiveLearningRepositoryForTesting(new FirestoreLiveLearningRepository());
    const unconfiguredResponses = await Promise.all([
      sessionsGet(
        buildAuthedGet('http://localhost:3000/api/workspace/live/sessions', 'cookie-teacher-a'),
      ),
      sessionsPost(
        buildAuthedPost('http://localhost:3000/api/workspace/live/sessions', 'cookie-teacher-a', {
          action: 'transition_status',
          sessionId: endedSessionId,
          nextStatus: 'live',
        }),
      ),
      attendanceGet(
        buildAuthedGet(
          `http://localhost:3000/api/workspace/live/attendance?sessionId=${encodeURIComponent(endedSessionId)}`,
          'cookie-teacher-a',
        ),
      ),
      attendancePost(
        buildAuthedPost('http://localhost:3000/api/workspace/live/attendance', 'cookie-student-a', {
          action: 'join',
          sessionId: endedSessionId,
        }),
      ),
      recordingsPost(
        buildAuthedPost('http://localhost:3000/api/workspace/live/recordings', 'cookie-teacher-a', {
          action: 'revoke_recording',
          sessionId: endedSessionId,
          recordingId: 'rec_1',
        }),
      ),
    ]);
    for (const res of unconfiguredResponses) {
      expect(res.status).toBe(503);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe('PERSISTENCE_NOT_CONFIGURED');
    }
  });

  it('renders LiveLearningWorkspaceView SSR cleanly across all 3 tabs, filtered-empty, inline error/retry alerts, zero-PII attendance badges, and unconfigured persistence with zero #hex or @/server/ leaks', () => {
    const sampleSession = {
      id: 'live_ssr_1',
      schemaVersion: 1 as const,
      workspaceScope: 'institution' as const,
      hostUserId: 'teacher_a',
      coHostUserIds: [],
      institutionId: 'inst_1',
      cohortId: 'cohort_1',
      title: 'Thermodynamics Live Class',
      description: 'Selective institutional class for Batch 1.',
      sessionKind: 'live_class' as const,
      status: 'live' as const,
      provisioningMode: 'external_https_link' as const,
      providerKind: 'google_meet_adapter' as const,
      externalRoomId: null,
      scheduledStartAt: START_ISO,
      scheduledEndAt: END_ISO,
      timezone: 'UTC',
      maxParticipants: 40,
      accessModel: 'institution_targeted' as const,
      linkedResourceType: null,
      linkedResourceId: null,
      targetCohortIds: ['cohort_1'],
      targetLearnerUserIds: [],
      linkedAssignmentId: null,
      linkedStudyPlanId: null,
      linkedTopicIds: [],
      startedAt: START_ISO,
      endedAt: null,
      cancelledAt: null,
      createdAt: START_ISO,
      updatedAt: START_ISO,
    };

    const baseProps: ComponentProps<typeof LiveLearningWorkspaceView> = {
      userId: 'teacher_a',
      institutions: [{ id: 'inst_1', name: 'Apex Academy', roles: ['teacher'] }],
      initialSessions: [
        {
          session: sampleSession,
          canJoin: true,
          accessReason: 'GRANTED_HOST_OR_STAFF',
          recordingsCount: 0,
          attachmentsCount: 0,
          myAttendance: null,
          personalScheduleBoundaryNote:
            'Live sessions never silently modify personal study plans.',
        },
      ],
      initialAccessView: {
        session: sampleSession,
        canJoin: true,
        accessReason: 'GRANTED_HOST_OR_STAFF',
        joinUrl: 'https://meet.example.com/thermo-1',
        recordings: [],
        attachments: [],
        myAttendance: {
          id: 'att_self_1',
          schemaVersion: 1,
          sessionId: 'live_ssr_1',
          institutionId: 'inst_1',
          learnerUserId: 'teacher_a',
          status: 'joined',
          joinedAt: START_ISO,
          leftAt: null,
          durationSeconds: 900,
          markedByUserId: null,
          source: 'self_join',
          createdAt: START_ISO,
          updatedAt: START_ISO,
        },
        personalScheduleBoundaryNote:
          'Live sessions never silently modify personal study plans.',
      },
      initialAttendanceSummary: {
        sessionId: 'live_ssr_1',
        institutionId: 'inst_1',
        sessionTitle: 'Thermodynamics Live Class',
        status: 'live',
        targetedOrRegisteredCount: 5,
        joinedCount: 1,
        attendedCount: 1,
        absentCount: 1,
        excusedCount: 1,
        averageDurationSeconds: 1800,
        records: [
          {
            id: 'att_1',
            schemaVersion: 1,
            sessionId: 'live_ssr_1',
            institutionId: 'inst_1',
            learnerUserId: 'student_1',
            status: 'registered',
            joinedAt: null,
            leftAt: null,
            durationSeconds: 0,
            markedByUserId: 'teacher_a',
            source: 'host_marked',
            createdAt: START_ISO,
            updatedAt: START_ISO,
          },
          {
            id: 'att_2',
            schemaVersion: 1,
            sessionId: 'live_ssr_1',
            institutionId: 'inst_1',
            learnerUserId: 'student_2',
            status: 'joined',
            joinedAt: START_ISO,
            leftAt: null,
            durationSeconds: 600,
            markedByUserId: null,
            source: 'self_join',
            createdAt: START_ISO,
            updatedAt: START_ISO,
          },
          {
            id: 'att_3',
            schemaVersion: 1,
            sessionId: 'live_ssr_1',
            institutionId: 'inst_1',
            learnerUserId: 'student_3',
            status: 'attended',
            joinedAt: START_ISO,
            leftAt: END_ISO,
            durationSeconds: 3600,
            markedByUserId: 'teacher_a',
            source: 'host_marked',
            createdAt: START_ISO,
            updatedAt: START_ISO,
          },
          {
            id: 'att_4',
            schemaVersion: 1,
            sessionId: 'live_ssr_1',
            institutionId: 'inst_1',
            learnerUserId: 'student_4',
            status: 'absent',
            joinedAt: null,
            leftAt: null,
            durationSeconds: 0,
            markedByUserId: 'teacher_a',
            source: 'host_marked',
            createdAt: START_ISO,
            updatedAt: START_ISO,
          },
          {
            id: 'att_5',
            schemaVersion: 1,
            sessionId: 'live_ssr_1',
            institutionId: 'inst_1',
            learnerUserId: 'student_5',
            status: 'excused',
            joinedAt: null,
            leftAt: null,
            durationSeconds: 0,
            markedByUserId: 'teacher_a',
            source: 'host_marked',
            createdAt: START_ISO,
            updatedAt: START_ISO,
          },
        ],
        boundaryNotice:
          'Session attendance summary is strictly isolated from private personal study plans, notes, and independent practice attempts.',
      },
      providerConfigured: false,
      persistenceConfigured: true,
    };

    const renderView = (overrides: Partial<ComponentProps<typeof LiveLearningWorkspaceView>>) =>
      renderToStaticMarkup(
        createElement(
          ToastProvider,
          { includeViewport: false } as ComponentProps<typeof ToastProvider>,
          createElement(LiveLearningWorkspaceView, { ...baseProps, ...overrides }),
        ),
      );

    // 1. Sessions tab: provider readiness, empty attachments/recordings StateSurfaces, inline error recovery
    const sessionsErrorHtml = renderView({
      initialActiveTab: 'sessions',
      initialError: 'Temporary network outage while refreshing sessions.',
      initialActionError: 'Recording publish rejected by server validation.',
    });
    expect(sessionsErrorHtml).toContain('LIVE_PROVIDER_NOT_CONFIGURED');
    expect(sessionsErrorHtml).toContain('No study attachments linked to this session yet');
    expect(sessionsErrorHtml).toContain('No authorised recordings available for this session');
    expect(sessionsErrorHtml).toContain('Temporary network outage while refreshing sessions.');
    expect(sessionsErrorHtml).toContain('Recording publish rejected by server validation.');
    expect(sessionsErrorHtml).toContain('role="alert"');
    expect(sessionsErrorHtml).toContain('Retry');
    expect(sessionsErrorHtml).toContain('Dismiss');
    expect(sessionsErrorHtml).toContain('/app/institutions');
    expect(sessionsErrorHtml).toContain('/app/assignments');
    expect(sessionsErrorHtml).toContain('/app/discover');
    expect(sessionsErrorHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Filtered-empty state with Reset filters recovery
    const filteredEmptyHtml = renderView({
      initialActiveTab: 'sessions',
      initialSearchQuery: 'no-such-session-query',
    });
    expect(filteredEmptyHtml).toContain('No live sessions match your current filters');
    expect(filteredEmptyHtml).toContain('Reset filters');
    expect(filteredEmptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Host tab
    const hostHtml = renderView({ initialActiveTab: 'host' });
    expect(hostHtml).toContain('Schedule New Live Session');
    expect(hostHtml).toContain('Lifecycle Controls: Thermodynamics Live Class');
    expect(hostHtml).toContain('Publish Session Recording');
    expect(hostHtml).toContain('Cancel Session');
    expect(hostHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 4. Attendance tab: zero-PII boundaryNotice + all 5 attendance statuses
    const attendanceHtml = renderView({ initialActiveTab: 'attendance' });
    expect(attendanceHtml).toContain('Attendance &amp; Host Zero-PII Summary');
    expect(attendanceHtml).toContain('strictly isolated from private personal study plans');
    for (const label of ['Registered', 'Joined', 'Attended', 'Absent', 'Excused']) {
      expect(attendanceHtml).toContain(label);
    }
    expect(attendanceHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 5. Attendance tab with zero logged records -> StateSurface empty state
    const emptyAttendanceHtml = renderView({
      initialActiveTab: 'attendance',
      initialAttendanceSummary: {
        ...baseProps.initialAttendanceSummary!,
        records: [],
      },
    });
    expect(emptyAttendanceHtml).toContain('No individual attendance records logged yet');
    expect(emptyAttendanceHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 6. Unconfigured persistence fallback StateSurface
    const unconfiguredHtml = renderView({ persistenceConfigured: false });
    expect(unconfiguredHtml).toContain('Live Learning persistence is not configured');
    expect(unconfiguredHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
