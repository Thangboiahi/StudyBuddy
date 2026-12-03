import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as governancePost } from '@/app/api/workspace/platform-ops/governance/route';
import {
  GET as lifecycleGet,
  POST as lifecyclePost,
} from '@/app/api/workspace/platform-ops/lifecycle/route';
import { GET as overviewGet } from '@/app/api/workspace/platform-ops/overview/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { PlatformOpsWorkspaceView } from '@/components/workspace/PlatformOpsWorkspaceView';
import {
  listEvents,
  setAuditRepositoryForTesting,
} from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  AuthServiceError,
  type SessionAuthAdapter,
} from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  setCommerceRepositoryForTesting,
  setPaymentGatewayAdapterForTesting,
} from '@/server/commerce/commerce-service';
import { MemoryCommerceRepository } from '@/server/commerce/memory-commerce-repository';
import {
  TestPaymentGatewayAdapter,
  UnconfiguredPaymentGatewayAdapter,
} from '@/server/commerce/payment-gateway-adapter';
import {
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
import { setLiveProviderAdapterForTesting } from '@/server/live-learning/live-learning-service';
import {
  TestLiveProviderAdapter,
  UnconfiguredLiveProviderAdapter,
} from '@/server/live-learning/live-provider-adapter';
import { FirestorePlatformOpsRepository } from '@/server/platform-ops/firestore-platform-ops-repository';
import { MemoryPlatformOpsRepository } from '@/server/platform-ops/memory-platform-ops-repository';
import {
  completeDataLifecycleJob,
  computeDeterministicFlagBucket,
  evaluateFeatureFlag,
  evaluateReleaseReadiness,
  evaluateSloSamples,
  getEffectiveDataResidencyPolicy,
  getPlatformAggregateAnalytics,
  getPlatformHealthProbe,
  isPlatformOperator,
  listDataLifecycleJobsForActor,
  openPlatformIncident,
  recordDisasterRecoveryDrill,
  requestDataLifecycleJob,
  setPlatformOperatorUserIdsForTesting,
  setPlatformOpsRepositoryForTesting,
  transitionPlatformIncident,
  upsertDataResidencyPolicy,
  upsertFeatureFlag,
  upsertSloDefinition,
} from '@/server/platform-ops/platform-ops-service';
import { PlatformOpsError } from '@/server/platform-ops/types';

async function expectPlatformOpsError(
  fn: () => Promise<unknown>,
  expectedCode: PlatformOpsError['code'],
): Promise<PlatformOpsError> {
  try {
    await fn();
  } catch (err) {
    expect(err).toBeInstanceOf(PlatformOpsError);
    const opsErr = err as PlatformOpsError;
    expect(opsErr.code).toBe(expectedCode);
    return opsErr;
  }
  throw new Error(
    `Expected PlatformOpsError(${expectedCode}) but operation succeeded.`,
  );
}

describe('Phase 19 — Advanced Platform, Analytics, Scale & Release Readiness Core Contracts (P19-01)', () => {
  let platformRepo: MemoryPlatformOpsRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let commerceRepo: MemoryCommerceRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const OPERATOR_ID = 'platform_op_1';
  const INST_A_ADMIN = 'inst_a_admin';
  const INST_B_ADMIN = 'inst_b_admin';
  const STUDENT_A = 'learner_alpha';

  beforeEach(() => {
    platformRepo = new MemoryPlatformOpsRepository();
    institutionRepo = new MemoryInstitutionRepository();
    commerceRepo = new MemoryCommerceRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setPlatformOpsRepositoryForTesting(platformRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setCommerceRepositoryForTesting(commerceRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
    setPaymentGatewayAdapterForTesting(new UnconfiguredPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());
    setPlatformOperatorUserIdsForTesting([OPERATOR_ID]);
  });

  afterEach(() => {
    setPlatformOpsRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setCommerceRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setPaymentGatewayAdapterForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setPlatformOperatorUserIdsForTesting(null);
  });

  it('enforces strict fail-closed privilege separation between platform operators, tenant admins, and learners', async () => {
    // Default env (when test override is cleared and PLATFORM_OPERATOR_USER_IDS unset) fails closed
    setPlatformOperatorUserIdsForTesting(null);
    const prevEnv = process.env.PLATFORM_OPERATOR_USER_IDS;
    delete process.env.PLATFORM_OPERATOR_USER_IDS;
    try {
      expect(isPlatformOperator(OPERATOR_ID)).toBe(false);
      expect(isPlatformOperator(INST_A_ADMIN)).toBe(false);
      expect(isPlatformOperator(STUDENT_A)).toBe(false);
    } finally {
      if (prevEnv !== undefined) {
        process.env.PLATFORM_OPERATOR_USER_IDS = prevEnv;
      }
      setPlatformOperatorUserIdsForTesting([OPERATOR_ID]);
    }

    expect(isPlatformOperator(OPERATOR_ID)).toBe(true);
    expect(isPlatformOperator(INST_A_ADMIN)).toBe(false);
    expect(isPlatformOperator(STUDENT_A)).toBe(false);

    // Seed two distinct institutions with separate admins and a student
    const instA = await createInstitutionWorkspace({
      name: 'Apex Coaching',
      slug: 'apex-p19-ops',
      createdByUserId: INST_A_ADMIN,
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: INST_A_ADMIN,
      targetUserId: STUDENT_A,
      roles: ['student'],
    });
    const instB = await createInstitutionWorkspace({
      name: 'Zenith Academy',
      slug: 'zenith-p19-ops',
      createdByUserId: INST_B_ADMIN,
    });

    // Learners and institution_admins are strictly FORBIDDEN from platform-operator endpoints
    for (const nonOperator of [STUDENT_A, INST_A_ADMIN]) {
      await expectPlatformOpsError(
        () =>
          upsertFeatureFlag({
            actorUserId: nonOperator,
            key: 'adaptive.planner.v2',
            description: 'Unauthorized attempt',
            enabled: true,
            killSwitchActive: false,
            rolloutPercentage: 50,
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          upsertSloDefinition({
            actorUserId: nonOperator,
            subsystem: 'exam_delivery',
            targetAvailabilityPct: 99.9,
            targetP95LatencyMs: 400,
            windowDays: 30,
            maxErrorBudgetBurnRate: 2.0,
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          upsertDataResidencyPolicy({
            actorUserId: nonOperator,
            scope: 'platform_default',
            primaryRegion: 'asia-south1',
            backupRegion: 'europe-west1',
            crossRegionExportAllowed: false,
            auditRetentionDays: 365,
            webhookLogRetentionDays: 30,
            softDeleteGraceDays: 30,
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          openPlatformIncident({
            actorUserId: nonOperator,
            title: 'Fake SEV1',
            subsystem: 'auth_session',
            severity: 'sev1',
            note: 'Should fail closed',
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          recordDisasterRecoveryDrill({
            actorUserId: nonOperator,
            region: 'asia-south1',
            targetRpoSeconds: 300,
            targetRtoSeconds: 900,
            observedRpoSeconds: 120,
            observedRtoSeconds: 450,
            backupChecksum: 'sha256:abc123',
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          getPlatformAggregateAnalytics({
            actorUserId: nonOperator,
            scope: 'platform',
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () => evaluateReleaseReadiness({ actorUserId: nonOperator }),
        'FORBIDDEN',
      );
    }

    // Active institution_admin for Inst A can set and view Inst A residency & analytics
    const instAPolicy = await upsertDataResidencyPolicy({
      actorUserId: INST_A_ADMIN,
      scope: 'institution',
      institutionId: instA.institution.id,
      primaryRegion: 'europe-west1',
      backupRegion: 'asia-south1',
      crossRegionExportAllowed: false,
      auditRetentionDays: 365,
      webhookLogRetentionDays: 60,
      softDeleteGraceDays: 30,
    });
    expect(instAPolicy.primaryRegion).toBe('europe-west1');

    const instAAnalytics = await getPlatformAggregateAnalytics({
      actorUserId: INST_A_ADMIN,
      scope: 'institution',
      institutionId: instA.institution.id,
    });
    expect(instAAnalytics.scope).toBe('institution');
    expect(instAAnalytics.institutionId).toBe(instA.institution.id);

    // Cross-tenant admin (Inst B) and student (Inst A) are strictly FORBIDDEN on Inst A
    for (const unauthorized of [INST_B_ADMIN, STUDENT_A]) {
      await expectPlatformOpsError(
        () =>
          getEffectiveDataResidencyPolicy({
            actorUserId: unauthorized,
            institutionId: instA.institution.id,
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          upsertDataResidencyPolicy({
            actorUserId: unauthorized,
            scope: 'institution',
            institutionId: instA.institution.id,
            primaryRegion: 'us-central1',
            backupRegion: 'asia-south1',
            crossRegionExportAllowed: true,
            auditRetentionDays: 90,
            webhookLogRetentionDays: 30,
            softDeleteGraceDays: 14,
          }),
        'FORBIDDEN',
      );
      await expectPlatformOpsError(
        () =>
          getPlatformAggregateAnalytics({
            actorUserId: unauthorized,
            scope: 'institution',
            institutionId: instA.institution.id,
          }),
        'FORBIDDEN',
      );
    }

    // Platform operator can inspect both Inst A and Inst B policies
    const opPlatformDefault = await upsertDataResidencyPolicy({
      actorUserId: OPERATOR_ID,
      scope: 'platform_default',
      primaryRegion: 'asia-south1',
      backupRegion: 'europe-west1',
      crossRegionExportAllowed: false,
      auditRetentionDays: 365,
      webhookLogRetentionDays: 30,
      softDeleteGraceDays: 30,
    });
    expect(opPlatformDefault.scope).toBe('platform_default');

    // Inst B falls back to platform_default when no institution override exists
    const instBEffective = await getEffectiveDataResidencyPolicy({
      actorUserId: INST_B_ADMIN,
      institutionId: instB.institution.id,
    });
    expect(instBEffective?.scope).toBe('platform_default');
    expect(instBEffective?.primaryRegion).toBe('asia-south1');
  });

  it('evaluates feature flags deterministically with SHA-256 bucketing, allowlists, and fail-closed kill switches', async () => {
    // Missing flag fails closed
    const missing = await evaluateFeatureFlag({
      key: 'nonexistent.feature',
      userId: STUDENT_A,
    });
    expect(missing).toEqual({
      key: 'nonexistent.feature',
      enabled: false,
      reason: 'not_found',
      bucket: null,
    });

    // Disabled flag fails closed
    await upsertFeatureFlag({
      actorUserId: OPERATOR_ID,
      key: 'live.captions.beta',
      description: 'Live session captioning beta rollout',
      enabled: false,
      killSwitchActive: false,
      rolloutPercentage: 100,
      allowedUserIds: [STUDENT_A],
    });
    const disabledEval = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      userId: STUDENT_A,
    });
    expect(disabledEval).toEqual({
      key: 'live.captions.beta',
      enabled: false,
      reason: 'flag_disabled',
      bucket: null,
    });

    // Deterministic SHA-256 percentage bucketing + allowlist match
    const targetBucket = computeDeterministicFlagBucket(
      'live.captions.beta',
      'subject_deterministic_1',
    );
    expect(targetBucket).toBeGreaterThanOrEqual(0);
    expect(targetBucket).toBeLessThan(100);

    // Rollout set right above targetBucket includes subject_deterministic_1 consistently
    await upsertFeatureFlag({
      actorUserId: OPERATOR_ID,
      key: 'live.captions.beta',
      description: 'Live session captioning beta rollout',
      enabled: true,
      killSwitchActive: false,
      rolloutPercentage: Math.min(100, targetBucket + 1),
      allowedTenantIds: ['tenant_vip'],
      allowedUserIds: ['user_vip'],
    });

    const eval1 = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      subjectKey: 'subject_deterministic_1',
    });
    const eval2 = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      subjectKey: 'subject_deterministic_1',
    });
    expect(eval1).toEqual(eval2);
    expect(eval1.enabled).toBe(true);
    expect(eval1.reason).toBe('percentage_bucket_in');
    expect(eval1.bucket).toBe(targetBucket);

    // Lower rollout percentage to targetBucket -> bucket is now strictly out
    await upsertFeatureFlag({
      actorUserId: OPERATOR_ID,
      key: 'live.captions.beta',
      description: 'Live session captioning beta rollout',
      enabled: true,
      killSwitchActive: false,
      rolloutPercentage: targetBucket,
      allowedTenantIds: ['tenant_vip'],
      allowedUserIds: ['user_vip'],
    });
    const evalOut = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      subjectKey: 'subject_deterministic_1',
    });
    expect(evalOut.enabled).toBe(false);
    expect(evalOut.reason).toBe('percentage_bucket_out');
    expect(evalOut.bucket).toBe(targetBucket);

    // Allowlisted user and tenant still match even at 0% rollout
    const allowUser = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      userId: 'user_vip',
    });
    expect(allowUser).toEqual({
      key: 'live.captions.beta',
      enabled: true,
      reason: 'allowlist_match',
      bucket: null,
    });
    const allowTenant = await evaluateFeatureFlag({
      key: 'live.captions.beta',
      tenantId: 'tenant_vip',
    });
    expect(allowTenant).toEqual({
      key: 'live.captions.beta',
      enabled: true,
      reason: 'allowlist_match',
      bucket: null,
    });

    // Kill switch ALWAYS overrides enabled=true, 100% rollout, and allowlists
    await upsertFeatureFlag({
      actorUserId: OPERATOR_ID,
      key: 'live.captions.beta',
      description: 'Emergency kill switch enabled',
      enabled: true,
      killSwitchActive: true,
      rolloutPercentage: 100,
      allowedTenantIds: ['tenant_vip'],
      allowedUserIds: ['user_vip'],
    });
    for (const evalInput of [
      { key: 'live.captions.beta', userId: 'user_vip' },
      { key: 'live.captions.beta', tenantId: 'tenant_vip' },
      { key: 'live.captions.beta', subjectKey: 'subject_deterministic_1' },
    ]) {
      const killed = await evaluateFeatureFlag(evalInput);
      expect(killed).toEqual({
        key: 'live.captions.beta',
        enabled: false,
        reason: 'kill_switch_active',
        bucket: null,
      });
    }
  });

  it('enforces self-service privacy lifecycle jobs, idempotency, and personal-account preservation on institutional archives', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Nova Institute',
      slug: 'nova-p19-lifecycle',
      createdByUserId: INST_A_ADMIN,
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: INST_A_ADMIN,
      targetUserId: STUDENT_A,
      roles: ['student'],
    });

    // Learner owns a personal derived study plan that must NEVER be touched by institutional archives
    const planSource = await createStudyPlanSource({
      ownerUserId: STUDENT_A,
      workspaceScope: 'personal',
      title: 'Personal JEE Physics Plan',
      description: 'Independent learner schedule',
      objective: 'Master rotational mechanics before mock exams',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 90,
      sourceItems: [
        {
          itemId: 'item_phys_1',
          title: 'Rotational Mechanics Revision',
          scheduledDate: '2026-12-15',
          durationMinutes: 60,
          recurrence: 'none',
          topicId: 'topic_rot',
          notes: 'Keep untouched',
        },
      ],
    });
    const adoptedBefore = await adoptStudyPlan(planSource.id, STUDENT_A);
    const itemsBeforeSnapshot = JSON.stringify(adoptedBefore.items);

    // Self-service export succeeds & is idempotent on (actorUserId, idempotencyKey)
    const exportJob1 = await requestDataLifecycleJob({
      actorUserId: STUDENT_A,
      idempotencyKey: 'export_req_001',
      kind: 'learner_personal_export',
    });
    const exportJobReplay = await requestDataLifecycleJob({
      actorUserId: STUDENT_A,
      idempotencyKey: 'export_req_001',
      kind: 'learner_personal_export',
    });
    expect(exportJobReplay.id).toBe(exportJob1.id);
    expect(exportJob1.subjectUserId).toBe(STUDENT_A);
    expect(exportJob1.preserveUniversalPersonalAccount).toBe(true);
    expect(exportJob1.status).toBe('queued');

    // Reusing same idempotencyKey with a conflicting job kind throws CONFLICT
    await expectPlatformOpsError(
      () =>
        requestDataLifecycleJob({
          actorUserId: STUDENT_A,
          idempotencyKey: 'export_req_001',
          kind: 'learner_personal_erasure',
        }),
      'CONFLICT',
    );

    // Self-service erasure succeeds for self, but institution_admin CANNOT erase learner personal data
    const erasureJob = await requestDataLifecycleJob({
      actorUserId: STUDENT_A,
      idempotencyKey: 'erasure_req_001',
      kind: 'learner_personal_erasure',
    });
    expect(erasureJob.preserveUniversalPersonalAccount).toBe(false);

    await expectPlatformOpsError(
      () =>
        requestDataLifecycleJob({
          actorUserId: INST_A_ADMIN,
          idempotencyKey: 'illegal_erasure_001',
          kind: 'learner_personal_erasure',
          subjectUserId: STUDENT_A,
        }),
      'FORBIDDEN',
    );

    // Student cannot archive institution records
    await expectPlatformOpsError(
      () =>
        requestDataLifecycleJob({
          actorUserId: STUDENT_A,
          idempotencyKey: 'student_archive_001',
          kind: 'institution_records_archive',
          institutionId: instA.institution.id,
        }),
      'FORBIDDEN',
    );

    // Active institution_admin archives institution records; preserveUniversalPersonalAccount is ALWAYS forced true
    const archiveJob = await requestDataLifecycleJob({
      actorUserId: INST_A_ADMIN,
      idempotencyKey: 'inst_archive_001',
      kind: 'institution_records_archive',
      institutionId: instA.institution.id,
      preserveUniversalPersonalAccount: false, // must be overridden to true!
    });
    expect(archiveJob.preserveUniversalPersonalAccount).toBe(true);
    expect(archiveJob.institutionId).toBe(instA.institution.id);

    // Non-operator cannot mark lifecycle job completed
    await expectPlatformOpsError(
      () =>
        completeDataLifecycleJob({
          actorUserId: INST_A_ADMIN,
          jobId: archiveJob.id,
          status: 'completed',
        }),
      'FORBIDDEN',
    );

    // Operator completes archive job with checksum; terminal re-transition fails
    const completedArchive = await completeDataLifecycleJob({
      actorUserId: OPERATOR_ID,
      jobId: archiveJob.id,
      status: 'completed',
    });
    expect(completedArchive.status).toBe('completed');
    expect(completedArchive.artifactChecksum).toMatch(/^[a-f0-9]{64}$/);
    expect(completedArchive.completedAt).not.toBeNull();

    await expectPlatformOpsError(
      () =>
        completeDataLifecycleJob({
          actorUserId: OPERATOR_ID,
          jobId: archiveJob.id,
          status: 'cancelled',
        }),
      'INVALID_STATE_TRANSITION',
    );

    // Learner's personal study plan items remain byte-for-byte untouched
    const adoptedAfter = await plannerRepo.getPersonalPlanInstanceById(
      adoptedBefore.id,
    );
    expect(JSON.stringify(adoptedAfter?.items)).toBe(itemsBeforeSnapshot);

    // Scoped job listing isolation
    const learnerJobs = await listDataLifecycleJobsForActor({
      actorUserId: STUDENT_A,
    });
    expect(learnerJobs.map((j) => j.id).sort()).toEqual(
      [exportJob1.id, erasureJob.id].sort(),
    );
    const instJobs = await listDataLifecycleJobsForActor({
      actorUserId: INST_A_ADMIN,
      institutionId: instA.institution.id,
    });
    expect(instJobs.map((j) => j.id)).toEqual([archiveJob.id]);
    await expectPlatformOpsError(
      () =>
        listDataLifecycleJobsForActor({
          actorUserId: INST_B_ADMIN,
          institutionId: instA.institution.id,
        }),
      'FORBIDDEN',
    );
  });

  it('evaluates SLO error budgets & burn rates, enforces immutable incident timelines, and validates DR drill RPO/RTO targets', async () => {
    await upsertSloDefinition({
      actorUserId: OPERATOR_ID,
      subsystem: 'exam_delivery',
      targetAvailabilityPct: 99.9,
      targetP95LatencyMs: 500,
      windowDays: 30,
      maxErrorBudgetBurnRate: 1.5,
    });
    await upsertSloDefinition({
      actorUserId: OPERATOR_ID,
      subsystem: 'developer_api',
      targetAvailabilityPct: 99.5,
      targetP95LatencyMs: 300,
      windowDays: 30,
      maxErrorBudgetBurnRate: 0.5, // tight burn-rate cap
    });

    const evals = await evaluateSloSamples({
      actorUserId: OPERATOR_ID,
      samples: [
        // Healthy: 1 failure in 10,000 = 99.99% (10% of 0.1% error budget), 200ms p95
        {
          subsystem: 'exam_delivery',
          totalRequests: 10000,
          failedRequests: 1,
          observedP95LatencyMs: 200,
          windowHours: 24,
        },
        // Warning: 8 failures in 10,000 = 99.92% (80% of budget >= 75%), 300ms p95
        {
          subsystem: 'exam_delivery',
          totalRequests: 10000,
          failedRequests: 8,
          observedP95LatencyMs: 300,
          windowHours: 24,
        },
        // Warning via p95 latency >= 90% of target (460ms / 500ms)
        {
          subsystem: 'exam_delivery',
          totalRequests: 10000,
          failedRequests: 0,
          observedP95LatencyMs: 460,
          windowHours: 24,
        },
        // Breached via availability < target (99.8% < 99.9%)
        {
          subsystem: 'exam_delivery',
          totalRequests: 10000,
          failedRequests: 20,
          observedP95LatencyMs: 250,
          windowHours: 24,
        },
        // Breached via p95 latency > target (550ms > 500ms)
        {
          subsystem: 'exam_delivery',
          totalRequests: 10000,
          failedRequests: 0,
          observedP95LatencyMs: 550,
          windowHours: 24,
        },
        // Breached via burnRate (0.6 > maxErrorBudgetBurnRate 0.5) despite availability 99.7% >= 99.5%
        {
          subsystem: 'developer_api',
          totalRequests: 1000,
          failedRequests: 3,
          observedP95LatencyMs: 120,
          windowHours: 12,
        },
      ],
    });

    expect(evals[0]?.status).toBe('healthy');
    expect(evals[0]?.observedAvailabilityPct).toBe(99.99);
    expect(evals[1]?.status).toBe('warning');
    expect(evals[1]?.errorBudgetConsumedPct).toBe(80);
    expect(evals[2]?.status).toBe('warning');
    expect(evals[3]?.status).toBe('breached');
    expect(evals[4]?.status).toBe('breached');
    expect(evals[5]?.status).toBe('breached');
    expect(evals[5]?.burnRate).toBe(0.6);

    // Invalid SLO sample rejected
    await expectPlatformOpsError(
      () =>
        evaluateSloSamples({
          actorUserId: OPERATOR_ID,
          samples: [
            {
              subsystem: 'exam_delivery',
              totalRequests: 100,
              failedRequests: 101,
              observedP95LatencyMs: 200,
              windowHours: 1,
            },
          ],
        }),
      'VALIDATION_ERROR',
    );

    // Incident lifecycle with immutable append-only timeline
    const inc = await openPlatformIncident({
      actorUserId: OPERATOR_ID,
      title: 'Exam timer latency spike',
      subsystem: 'exam_delivery',
      severity: 'sev1',
      note: 'Investigating p95 jump in asia-south1',
      now: new Date('2026-12-02T10:00:00.000Z'),
    });
    expect(inc.status).toBe('open');
    expect(inc.timeline).toHaveLength(1);
    expect(inc.resolvedAt).toBeNull();

    // Illegal skip open -> postmortem_published rejected
    await expectPlatformOpsError(
      () =>
        transitionPlatformIncident({
          actorUserId: OPERATOR_ID,
          incidentId: inc.id,
          nextStatus: 'postmortem_published',
          note: 'Skipping resolution',
        }),
      'INVALID_STATE_TRANSITION',
    );

    const mitigated = await transitionPlatformIncident({
      actorUserId: OPERATOR_ID,
      incidentId: inc.id,
      nextStatus: 'mitigated',
      note: 'Scaled Cloud Run min instances',
      now: new Date('2026-12-02T10:15:00.000Z'),
    });
    const resolved = await transitionPlatformIncident({
      actorUserId: OPERATOR_ID,
      incidentId: inc.id,
      nextStatus: 'resolved',
      note: 'Latency back below 250ms',
      now: new Date('2026-12-02T10:30:00.000Z'),
    });
    const postmortem = await transitionPlatformIncident({
      actorUserId: OPERATOR_ID,
      incidentId: inc.id,
      nextStatus: 'postmortem_published',
      note: 'Blameless postmortem published with action items',
      now: new Date('2026-12-02T12:00:00.000Z'),
    });
    expect(mitigated.timeline).toHaveLength(2);
    expect(resolved.resolvedAt).toBe('2026-12-02T10:30:00.000Z');
    expect(postmortem.timeline.map((t) => t.status)).toEqual([
      'open',
      'mitigated',
      'resolved',
      'postmortem_published',
    ]);
    expect(postmortem.timeline[0]?.note).toBe(
      'Investigating p95 jump in asia-south1',
    );

    // Terminal postmortem_published cannot transition further
    await expectPlatformOpsError(
      () =>
        transitionPlatformIncident({
          actorUserId: OPERATOR_ID,
          incidentId: inc.id,
          nextStatus: 'open',
          note: 'Reopen attempt',
        }),
      'INVALID_STATE_TRANSITION',
    );

    // DR drill RPO/RTO evaluation
    const failedDrill = await recordDisasterRecoveryDrill({
      actorUserId: OPERATOR_ID,
      region: 'asia-south1',
      targetRpoSeconds: 300,
      targetRtoSeconds: 900,
      observedRpoSeconds: 420,
      observedRtoSeconds: 800,
      backupChecksum: 'sha256:faildrill01',
      notes: 'RPO exceeded target',
    });
    expect(failedDrill.passed).toBe(false);

    const passedDrill = await recordDisasterRecoveryDrill({
      actorUserId: OPERATOR_ID,
      region: 'asia-south1',
      targetRpoSeconds: 300,
      targetRtoSeconds: 900,
      observedRpoSeconds: 180,
      observedRtoSeconds: 600,
      backupChecksum: 'sha256:passdrill02',
      notes: 'Restore verified in staging',
    });
    expect(passedDrill.passed).toBe(true);
  });

  it('produces non-leaking health probes, fail-closed NO_GO / CONDITIONAL_GO / GO release readiness, redacted audits, and lazy-env fail-closed Firestore persistence', async () => {
    // Health probe leaks zero raw secrets or env values
    const probeBefore = await getPlatformHealthProbe();
    expect(probeBefore.persistenceConfigured).toBe(true);
    expect(probeBefore.paymentGatewayConfigured).toBe(false);
    expect(probeBefore.liveProviderConfigured).toBe(false);
    expect(probeBefore.overallStatus).toBe('ready');
    const serializedProbe = JSON.stringify(probeBefore);
    expect(serializedProbe).not.toContain('FIREBASE_PRIVATE_KEY');
    expect(serializedProbe).not.toContain('GEMINI_API_KEY');
    expect(serializedProbe).not.toContain('PLATFORM_OPERATOR_USER_IDS');

    // Initial release readiness fails closed with NO_GO (missing DR drill, SLOs, residency, adapters)
    const initialGate = await evaluateReleaseReadiness({
      actorUserId: OPERATOR_ID,
    });
    expect(initialGate.verdict).toBe('NO_GO');
    expect(initialGate.blockingGateIds).toEqual(
      expect.arrayContaining([
        'payment_gateway_readiness',
        'live_provider_readiness',
        'dr_drill_passed',
        'slo_targets_healthy',
        'platform_residency_policy',
      ]),
    );

    // Satisfy SLOs, platform default residency, and passed DR drill, while opening a SEV1 incident
    await upsertSloDefinition({
      actorUserId: OPERATOR_ID,
      subsystem: 'auth_session',
      targetAvailabilityPct: 99.95,
      targetP95LatencyMs: 250,
      windowDays: 30,
      maxErrorBudgetBurnRate: 2.0,
    });
    await upsertDataResidencyPolicy({
      actorUserId: OPERATOR_ID,
      scope: 'platform_default',
      primaryRegion: 'asia-south1',
      backupRegion: 'europe-west1',
      crossRegionExportAllowed: false,
      auditRetentionDays: 365,
      webhookLogRetentionDays: 30,
      softDeleteGraceDays: 30,
    });
    await recordDisasterRecoveryDrill({
      actorUserId: OPERATOR_ID,
      region: 'asia-south1',
      targetRpoSeconds: 300,
      targetRtoSeconds: 900,
      observedRpoSeconds: 100,
      observedRtoSeconds: 400,
      backupChecksum: 'sha256:verified_backup_checksum',
      now: new Date('2026-12-02T11:00:00.000Z'),
    });
    const sev1 = await openPlatformIncident({
      actorUserId: OPERATOR_ID,
      title: 'Critical auth outage',
      subsystem: 'auth_session',
      severity: 'sev1',
      note: 'Active incident blocking release',
      now: new Date('2026-12-02T11:05:00.000Z'),
    });

    // Health probe reflects degraded state with open SEV1
    const degradedProbe = await getPlatformHealthProbe();
    expect(degradedProbe.overallStatus).toBe('degraded');
    expect(degradedProbe.openCriticalIncidentsCount).toBe(1);

    // Release gate stays NO_GO while SEV1 is open even if stagedRolloutOptionalAdapters is true
    const blockedBySev1 = await evaluateReleaseReadiness({
      actorUserId: OPERATOR_ID,
      stagedRolloutOptionalAdapters: true,
    });
    expect(blockedBySev1.verdict).toBe('NO_GO');
    expect(blockedBySev1.blockingGateIds).toContain('no_open_sev1_incidents');

    // Resolve SEV1 -> CONDITIONAL_GO when staged optional adapters warn
    await transitionPlatformIncident({
      actorUserId: OPERATOR_ID,
      incidentId: sev1.id,
      nextStatus: 'resolved',
      note: 'Mitigated and verified stable',
      now: new Date('2026-12-02T11:20:00.000Z'),
    });
    const conditionalGo = await evaluateReleaseReadiness({
      actorUserId: OPERATOR_ID,
      stagedRolloutOptionalAdapters: true,
      sloSamples: [
        {
          subsystem: 'auth_session',
          totalRequests: 10000,
          failedRequests: 1,
          observedP95LatencyMs: 140,
          windowHours: 24,
        },
      ],
    });
    expect(conditionalGo.verdict).toBe('CONDITIONAL_GO');
    expect(conditionalGo.blockingGateIds).toHaveLength(0);

    // Configure payment & live adapters -> full GO verdict
    setPaymentGatewayAdapterForTesting(new TestPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new TestLiveProviderAdapter());
    const fullGo = await evaluateReleaseReadiness({
      actorUserId: OPERATOR_ID,
      sloSamples: [
        {
          subsystem: 'auth_session',
          totalRequests: 10000,
          failedRequests: 1,
          observedP95LatencyMs: 140,
          windowHours: 24,
        },
      ],
    });
    expect(fullGo.verdict).toBe('GO');
    expect(fullGo.blockingGateIds).toHaveLength(0);
    expect(fullGo.gates.every((g) => g.status === 'pass')).toBe(true);

    // Breached SLO sample immediately flips back to NO_GO
    const sloBreachedGate = await evaluateReleaseReadiness({
      actorUserId: OPERATOR_ID,
      sloSamples: [
        {
          subsystem: 'auth_session',
          totalRequests: 1000,
          failedRequests: 50,
          observedP95LatencyMs: 140,
          windowHours: 1,
        },
      ],
    });
    expect(sloBreachedGate.verdict).toBe('NO_GO');
    expect(sloBreachedGate.blockingGateIds).toContain('slo_targets_healthy');

    // Emit remaining audit types (flag + lifecycle) and verify all 8 platform.* audit events logged
    await upsertFeatureFlag({
      actorUserId: OPERATOR_ID,
      key: 'ops.audit.check',
      description: 'Audit verification flag',
      enabled: true,
      killSwitchActive: false,
      rolloutPercentage: 25,
    });
    const selfJob = await requestDataLifecycleJob({
      actorUserId: STUDENT_A,
      idempotencyKey: 'audit_job_01',
      kind: 'learner_personal_export',
    });
    await completeDataLifecycleJob({
      actorUserId: OPERATOR_ID,
      jobId: selfJob.id,
      status: 'completed',
    });

    const events = await listEvents(50);
    const eventTypes = new Set(events.map((e) => e.eventType));
    expect(eventTypes).toEqual(
      expect.objectContaining({}),
    );
    for (const expectedType of [
      'platform.slo.updated',
      'platform.flag.updated',
      'platform.residency.updated',
      'platform.lifecycle_job.requested',
      'platform.lifecycle_job.completed',
      'platform.incident.updated',
      'platform.dr_drill.recorded',
      'platform.release_gate.evaluated',
    ] as const) {
      expect(eventTypes.has(expectedType)).toBe(true);
    }

    // Platform aggregate analytics return zero-PII operational counts
    const analytics = await getPlatformAggregateAnalytics({
      actorUserId: OPERATOR_ID,
      scope: 'platform',
    });
    expect(analytics.totalActiveFlags).toBe(1);
    expect(analytics.completedDrDrillsCount).toBe(1);
    expect(analytics.commerceReconciliationBalanced).toBe(true);
    expect(analytics.zeroPiiBoundaryNote).toContain('zero-PII');

    // Lazy-env fail-closed FirestorePlatformOpsRepository checks
    const firestoreRepo = new FirestorePlatformOpsRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expectPlatformOpsError(
      () => firestoreRepo.listSloDefinitions(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listFeatureFlags(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listDataResidencyPolicies(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listDataLifecycleJobs(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listIncidents(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listDrDrills(),
      'PERSISTENCE_NOT_CONFIGURED',
    );
    await expectPlatformOpsError(
      () => firestoreRepo.listReleaseReadinessEvaluations(),
      'PERSISTENCE_NOT_CONFIGURED',
    );

    // Release readiness against unconfigured Firestore repo fails closed with NO_GO
    const unconfiguredGate = await evaluateReleaseReadiness(
      { actorUserId: OPERATOR_ID },
      { repository: firestoreRepo },
    );
    expect(unconfiguredGate.verdict).toBe('NO_GO');
    expect(unconfiguredGate.blockingGateIds).toContain('firestore_persistence');
  });
});

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

function createPlatformOpsSessionAuthAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-operator': {
      uid: 'platform_op_1',
      email: 'ops@studybuddy.test',
      displayName: 'Platform Operator',
    },
    'cookie-admin-a': {
      uid: 'inst_a_admin',
      email: 'admin-a@studybuddy.test',
      displayName: 'Institution A Admin',
    },
    'cookie-admin-b': {
      uid: 'inst_b_admin',
      email: 'admin-b@studybuddy.test',
      displayName: 'Institution B Admin',
    },
    'cookie-learner-a': {
      uid: 'learner_alpha',
      email: 'learner-a@studybuddy.test',
      displayName: 'Learner Alpha',
    },
    'cookie-learner-b': {
      uid: 'learner_beta',
      email: 'learner-b@studybuddy.test',
      displayName: 'Learner Beta',
    },
  };

  return {
    providerName: 'mock-platform-ops-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-operator';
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
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('Phase 19 — Platform Ops API Routes & /app/platform-ops UI Integration (P19-02)', () => {
  let platformRepo: MemoryPlatformOpsRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let commerceRepo: MemoryCommerceRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const OPERATOR_ID = 'platform_op_1';
  const INST_A_ADMIN = 'inst_a_admin';
  const INST_B_ADMIN = 'inst_b_admin';
  const LEARNER_A = 'learner_alpha';

  beforeEach(() => {
    platformRepo = new MemoryPlatformOpsRepository();
    institutionRepo = new MemoryInstitutionRepository();
    commerceRepo = new MemoryCommerceRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(
      createSessionService(createPlatformOpsSessionAuthAdapter()),
    );
    setPlatformOpsRepositoryForTesting(platformRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setCommerceRepositoryForTesting(commerceRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
    setPaymentGatewayAdapterForTesting(new UnconfiguredPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());
    setPlatformOperatorUserIdsForTesting([OPERATOR_ID]);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setPlatformOpsRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setCommerceRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setPaymentGatewayAdapterForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setPlatformOperatorUserIdsForTesting(null);
  });

  it('enforces 401 auth, 403 CSRF, 400 strict Zod/malformed JSON, 503 unconfigured persistence, and Cache-Control: no-store across all routes', async () => {
    // 401 unauthenticated
    const unauthOverview = await overviewGet(
      new Request('http://localhost:3000/api/workspace/platform-ops/overview'),
    );
    expect(unauthOverview.status).toBe(401);
    expect(unauthOverview.headers.get('cache-control')).toBe('no-store');

    const unauthGov = await governancePost(
      new Request(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'evaluate_release_readiness' }),
        },
      ),
    );
    expect(unauthGov.status).toBe(401);
    expect(unauthGov.headers.get('cache-control')).toBe('no-store');

    const unauthLifecycleGet = await lifecycleGet(
      new Request('http://localhost:3000/api/workspace/platform-ops/lifecycle'),
    );
    expect(unauthLifecycleGet.status).toBe(401);
    expect(unauthLifecycleGet.headers.get('cache-control')).toBe('no-store');

    const unauthLifecyclePost = await lifecyclePost(
      new Request('http://localhost:3000/api/workspace/platform-ops/lifecycle', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'request_job',
          idempotencyKey: 'k1',
          kind: 'learner_personal_export',
        }),
      }),
    );
    expect(unauthLifecyclePost.status).toBe(401);
    expect(unauthLifecyclePost.headers.get('cache-control')).toBe('no-store');

    // 403 CSRF missing
    const noCsrfGov = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_release_readiness' },
        false,
      ),
    );
    expect(noCsrfGov.status).toBe(403);
    expect(noCsrfGov.headers.get('cache-control')).toBe('no-store');

    const noCsrfLifecycle = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'k-no-csrf',
          kind: 'learner_personal_export',
        },
        false,
      ),
    );
    expect(noCsrfLifecycle.status).toBe(403);

    // 400 malformed JSON & .strict() unknown fields
    const badJsonGov = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        '{invalid-json',
      ),
    );
    expect(badJsonGov.status).toBe(400);
    expect((await badJsonGov.json()).error.code).toBe('INVALID_JSON');

    const strictExtraGov = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'evaluate_release_readiness',
          injectedExtra: true,
        },
      ),
    );
    expect(strictExtraGov.status).toBe(400);
    expect((await strictExtraGov.json()).error.code).toBe('VALIDATION_ERROR');

    const strictExtraLifecycle = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'k-extra',
          kind: 'learner_personal_export',
          unexpectedField: 'nope',
        },
      ),
    );
    expect(strictExtraLifecycle.status).toBe(400);

    // 400 invalid path-traversal institutionId query param
    const badInstQuery = await overviewGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/platform-ops/overview?institutionId=../secret',
        'cookie-operator',
      ),
    );
    expect(badInstQuery.status).toBe(400);

    // 503 fail-closed persistence unconfigured
    setPlatformOpsRepositoryForTesting(new FirestorePlatformOpsRepository());
    const unconfOverview = await overviewGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/platform-ops/overview',
        'cookie-operator',
      ),
    );
    expect(unconfOverview.status).toBe(503);
    expect((await unconfOverview.json()).error.code).toBe(
      'PERSISTENCE_NOT_CONFIGURED',
    );
    expect(unconfOverview.headers.get('cache-control')).toBe('no-store');

    const unconfGov = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_release_readiness' },
      ),
    );
    expect(unconfGov.status).toBe(503);

    const unconfLifeGet = await lifecycleGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
      ),
    );
    expect(unconfLifeGet.status).toBe(503);

    const unconfLifePost = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'k-unconf',
          kind: 'learner_personal_export',
        },
      ),
    );
    expect(unconfLifePost.status).toBe(503);
  });

  it('enforces ADR-0013 privilege separation, zero-leakage non-operator overview, cross-tenant isolation, idempotent lifecycle jobs, and zero personal-plan mutation', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Delta Institute',
      slug: 'delta-p19-api',
      createdByUserId: INST_A_ADMIN,
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: INST_A_ADMIN,
      targetUserId: LEARNER_A,
      roles: ['student'],
    });
    await createInstitutionWorkspace({
      name: 'Omega College',
      slug: 'omega-p19-api',
      createdByUserId: INST_B_ADMIN,
    });

    // Seed learner personal plan to assert zero mutation during institution archive
    const planSource = await createStudyPlanSource({
      workspaceScope: 'personal',
      ownerUserId: LEARNER_A,
      title: 'Personal JEE Plan',
      description: 'Independent learner schedule',
      objective: 'Complete core physics modules',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 90,
      sourceItems: [
        {
          itemId: 'item_phys_api_1',
          title: 'Rotational Dynamics',
          scheduledDate: '2026-12-15',
          durationMinutes: 60,
          recurrence: 'none',
          topicId: 'topic_rot_api',
          notes: 'Must remain untouched',
        },
      ],
    });
    const adoptedPlan = await adoptStudyPlan(planSource.id, LEARNER_A);
    const itemsBefore = JSON.stringify(adoptedPlan.items);

    // Operator seeds SLO, flag, incident, DR drill, and readiness evaluation
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_slo',
          subsystem: 'exam_delivery',
          targetAvailabilityPct: 99.9,
          targetP95LatencyMs: 400,
          windowDays: 30,
          maxErrorBudgetBurnRate: 2,
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'exam.autosave.v2',
          description: 'Autosave v2 flag',
          enabled: true,
          killSwitchActive: false,
          rolloutPercentage: 50,
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'open_incident',
          title: 'Operator-only incident',
          subsystem: 'exam_delivery',
          severity: 'sev3',
          note: 'Internal latency watch',
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'record_dr_drill',
          region: 'asia-south1',
          targetRpoSeconds: 300,
          targetRtoSeconds: 900,
          observedRpoSeconds: 110,
          observedRtoSeconds: 400,
          backupChecksum: 'sha256:api-drill-ok',
        },
      ),
    );

    // Non-operator learner GET /overview receives zero operator governance data & zero secrets
    const learnerOverviewRes = await overviewGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/platform-ops/overview',
        'cookie-learner-a',
      ),
    );
    expect(learnerOverviewRes.status).toBe(200);
    expect(learnerOverviewRes.headers.get('cache-control')).toBe('no-store');
    const learnerOverview = await learnerOverviewRes.json();
    expect(learnerOverview.isOperator).toBe(false);
    expect(learnerOverview.healthProbe.persistenceConfigured).toBe(true);
    expect(learnerOverview.slos).toEqual([]);
    expect(learnerOverview.flags).toEqual([]);
    expect(learnerOverview.incidents).toEqual([]);
    expect(learnerOverview.drDrills).toEqual([]);
    expect(learnerOverview.latestReadinessEvaluation).toBeNull();
    expect(learnerOverview.analytics).toBeNull();
    expect(JSON.stringify(learnerOverview)).not.toContain('Operator-only incident');
    expect(JSON.stringify(learnerOverview)).not.toContain('exam.autosave.v2');

    // Non-operators are 403 FORBIDDEN from evaluate_flag and all operator mutations
    for (const cookie of ['cookie-learner-a', 'cookie-admin-a']) {
      const forbiddenEvalFlag = await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          cookie,
          { action: 'evaluate_flag', key: 'exam.autosave.v2', userId: LEARNER_A },
        ),
      );
      expect(forbiddenEvalFlag.status).toBe(403);

      const forbiddenReadiness = await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          cookie,
          { action: 'evaluate_release_readiness' },
        ),
      );
      expect(forbiddenReadiness.status).toBe(403);

      const forbiddenDefaultResidency = await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          cookie,
          {
            action: 'upsert_residency_policy',
            scope: 'platform_default',
            primaryRegion: 'asia-south1',
            backupRegion: 'europe-west1',
            crossRegionExportAllowed: false,
            auditRetentionDays: 365,
            webhookLogRetentionDays: 30,
            softDeleteGraceDays: 30,
          },
        ),
      );
      expect(forbiddenDefaultResidency.status).toBe(403);
    }

    // Inst A admin manages Inst A residency policy and views Inst A overview
    const instAResidencyRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-admin-a',
        {
          action: 'upsert_residency_policy',
          scope: 'institution',
          institutionId: instA.institution.id,
          primaryRegion: 'europe-west1',
          backupRegion: 'asia-south1',
          crossRegionExportAllowed: false,
          auditRetentionDays: 365,
          webhookLogRetentionDays: 45,
          softDeleteGraceDays: 30,
        },
      ),
    );
    expect(instAResidencyRes.status).toBe(200);
    expect((await instAResidencyRes.json()).policy.primaryRegion).toBe(
      'europe-west1',
    );

    const instAOverviewRes = await overviewGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/platform-ops/overview?institutionId=${encodeURIComponent(instA.institution.id)}`,
        'cookie-admin-a',
      ),
    );
    expect(instAOverviewRes.status).toBe(200);
    const instAOverview = await instAOverviewRes.json();
    expect(instAOverview.isOperator).toBe(false);
    expect(instAOverview.effectiveResidencyPolicy.primaryRegion).toBe(
      'europe-west1',
    );
    expect(instAOverview.analytics.scope).toBe('institution');
    expect(instAOverview.slos).toEqual([]);

    // Cross-tenant admin (Inst B) and student (Learner A) get 403 on Inst A overview & policy
    for (const cookie of ['cookie-admin-b', 'cookie-learner-a']) {
      const deniedOverview = await overviewGet(
        buildAuthedGet(
          `http://localhost:3000/api/workspace/platform-ops/overview?institutionId=${encodeURIComponent(instA.institution.id)}`,
          cookie,
        ),
      );
      expect(deniedOverview.status).toBe(403);

      const deniedResidency = await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          cookie,
          {
            action: 'upsert_residency_policy',
            scope: 'institution',
            institutionId: instA.institution.id,
            primaryRegion: 'us-central1',
            backupRegion: 'asia-south1',
            crossRegionExportAllowed: true,
            auditRetentionDays: 90,
            webhookLogRetentionDays: 30,
            softDeleteGraceDays: 14,
          },
        ),
      );
      expect(deniedResidency.status).toBe(403);
    }

    // Learner self-service export: 201 create -> 200 idempotent replay -> 409 mismatch
    const exportCreate = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'api_export_1',
          kind: 'learner_personal_export',
          subjectUserId: LEARNER_A,
          region: 'asia-south1',
        },
      ),
    );
    expect(exportCreate.status).toBe(201);
    const exportCreateBody = await exportCreate.json();
    expect(exportCreateBody.alreadyProcessed).toBe(false);

    const exportReplay = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'api_export_1',
          kind: 'learner_personal_export',
          subjectUserId: LEARNER_A,
          region: 'asia-south1',
        },
      ),
    );
    expect(exportReplay.status).toBe(200);
    const exportReplayBody = await exportReplay.json();
    expect(exportReplayBody.alreadyProcessed).toBe(true);
    expect(exportReplayBody.job.id).toBe(exportCreateBody.job.id);

    const exportConflict = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'api_export_1',
          kind: 'learner_personal_erasure',
          subjectUserId: LEARNER_A,
        },
      ),
    );
    expect(exportConflict.status).toBe(409);

    // Cross-user erasure attempt by Learner A against Learner B returns 403
    const crossUserErasure = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'api_cross_erasure',
          kind: 'learner_personal_erasure',
          subjectUserId: 'learner_beta',
        },
      ),
    );
    expect(crossUserErasure.status).toBe(403);

    // Non-operator cannot complete jobs
    const nonOpComplete = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'complete_job',
          jobId: exportCreateBody.job.id,
          status: 'completed',
        },
      ),
    );
    expect(nonOpComplete.status).toBe(403);

    // Institution archive preserves universal personal account and never mutates personal study plan
    const archiveRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-admin-a',
        {
          action: 'request_job',
          idempotencyKey: 'api_archive_inst_a',
          kind: 'institution_records_archive',
          institutionId: instA.institution.id,
          preserveUniversalPersonalAccount: true,
        },
      ),
    );
    expect(archiveRes.status).toBe(201);
    expect((await archiveRes.json()).job.preserveUniversalPersonalAccount).toBe(
      true,
    );

    const planAfter = await plannerRepo.getPersonalPlanInstanceById(
      adoptedPlan.id,
    );
    expect(JSON.stringify(planAfter?.items)).toBe(itemsBefore);
  });

  it('executes full operator governance lifecycle (SLO burn-rate, kill switch, incidents, DR drills, job completion, and release readiness NO_GO -> CONDITIONAL_GO -> GO)', async () => {
    // Upsert SLO and evaluate sample
    const sloRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_slo',
          subsystem: 'exam_delivery',
          targetAvailabilityPct: 99.9,
          targetP95LatencyMs: 400,
          windowDays: 30,
          maxErrorBudgetBurnRate: 2.0,
        },
      ),
    );
    expect(sloRes.status).toBe(200);

    const sloEvalRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'evaluate_slos',
          samples: [
            {
              subsystem: 'exam_delivery',
              totalRequests: 10_000,
              failedRequests: 1,
              observedP95LatencyMs: 210,
              windowHours: 24,
            },
          ],
        },
      ),
    );
    expect(sloEvalRes.status).toBe(200);
    expect((await sloEvalRes.json()).evaluations[0].status).toBe('healthy');

    // Flag upsert + deterministic evaluation + kill switch
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'live.captions.v1',
          description: 'Live captions beta',
          enabled: true,
          killSwitchActive: false,
          rolloutPercentage: 100,
        },
      ),
    );
    const evalEnabled = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_flag', key: 'live.captions.v1', userId: LEARNER_A },
      ),
    );
    expect(evalEnabled.status).toBe(200);
    expect((await evalEnabled.json()).evaluation.enabled).toBe(true);

    // Engage kill switch -> forces OFF
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'live.captions.v1',
          description: 'Live captions beta',
          enabled: true,
          killSwitchActive: true,
          rolloutPercentage: 100,
        },
      ),
    );
    const evalKilled = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_flag', key: 'live.captions.v1', userId: LEARNER_A },
      ),
    );
    const killedBody = await evalKilled.json();
    expect(killedBody.evaluation.enabled).toBe(false);
    expect(killedBody.evaluation.reason).toBe('kill_switch_active');

    // Clear kill switch before readiness check
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'live.captions.v1',
          description: 'Live captions beta',
          enabled: true,
          killSwitchActive: false,
          rolloutPercentage: 100,
        },
      ),
    );

    // Incident lifecycle + 404 unknown + 409 invalid transition
    const incOpenRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'open_incident',
          title: 'SEV-1 API spike',
          subsystem: 'exam_delivery',
          severity: 'sev1',
          note: 'Triggered automated alert',
        },
      ),
    );
    expect(incOpenRes.status).toBe(201);
    const incId = (await incOpenRes.json()).incident.id as string;

    const unknownIncRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'transition_incident',
          incidentId: 'inc_does_not_exist',
          nextStatus: 'resolved',
          note: 'Missing incident',
        },
      ),
    );
    expect(unknownIncRes.status).toBe(404);

    // Readiness fails closed with NO_GO while SEV-1 open & residency/DR missing
    const noGoRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_release_readiness' },
      ),
    );
    expect(noGoRes.status).toBe(201);
    const noGoEval = (await noGoRes.json()).evaluation;
    expect(noGoEval.verdict).toBe('NO_GO');
    expect(noGoEval.blockingGateIds).toContain('no_open_sev1_incidents');

    // Resolve incident, try invalid backward transition (409), configure residency & DR drill
    const incResolveRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'transition_incident',
          incidentId: incId,
          nextStatus: 'resolved',
          note: 'Traffic stabilized',
        },
      ),
    );
    expect(incResolveRes.status).toBe(200);

    const invalidBackward = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'transition_incident',
          incidentId: incId,
          nextStatus: 'open',
          note: 'Invalid rewind',
        },
      ),
    );
    expect(invalidBackward.status).toBe(409);

    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_residency_policy',
          scope: 'platform_default',
          primaryRegion: 'asia-south1',
          backupRegion: 'europe-west1',
          crossRegionExportAllowed: false,
          auditRetentionDays: 365,
          webhookLogRetentionDays: 30,
          softDeleteGraceDays: 30,
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'record_dr_drill',
          region: 'asia-south1',
          targetRpoSeconds: 300,
          targetRtoSeconds: 900,
          observedRpoSeconds: 90,
          observedRtoSeconds: 360,
          backupChecksum: 'sha256:dr-pass-99',
        },
      ),
    );

    // Staged rollout mode -> CONDITIONAL_GO when optional payment/live adapters unconfigured
    const condGoRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'evaluate_release_readiness',
          stagedRolloutOptionalAdapters: true,
        },
      ),
    );
    expect((await condGoRes.json()).evaluation.verdict).toBe('CONDITIONAL_GO');

    // Configure payment + live adapters -> full GO
    setPaymentGatewayAdapterForTesting(new TestPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new TestLiveProviderAdapter());
    const goRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_release_readiness' },
      ),
    );
    const goBody = await goRes.json();
    expect(goBody.evaluation.verdict).toBe('GO');
    expect(goBody.evaluation.blockingGateIds).toEqual([]);

    // Operator completes a learner export job
    const learnerJobRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'op_complete_job_1',
          kind: 'learner_personal_export',
        },
      ),
    );
    const learnerJobId = (await learnerJobRes.json()).job.id as string;

    const completeRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-operator',
        {
          action: 'complete_job',
          jobId: learnerJobId,
          status: 'completed',
          artifactChecksum: 'sha256:export-bundle-verified',
        },
      ),
    );
    expect(completeRes.status).toBe(200);
    expect((await completeRes.json()).job.status).toBe('completed');

    // Operator GET /overview returns full governance collections
    const opOverviewRes = await overviewGet(
      buildAuthedGet(
        'http://localhost:3000/api/workspace/platform-ops/overview',
        'cookie-operator',
      ),
    );
    expect(opOverviewRes.status).toBe(200);
    const opOverview = await opOverviewRes.json();
    expect(opOverview.isOperator).toBe(true);
    expect(opOverview.slos.length).toBeGreaterThanOrEqual(1);
    expect(opOverview.flags.length).toBeGreaterThanOrEqual(1);
    expect(opOverview.incidents.length).toBeGreaterThanOrEqual(1);
    expect(opOverview.drDrills.length).toBeGreaterThanOrEqual(1);
    expect(opOverview.latestReadinessEvaluation?.verdict).toBe('GO');
  });

  it('renders PlatformOpsWorkspaceView SSR cleanly for operator and non-operator states with zero hex literals and zero @/server/ client imports', () => {
    // Source-level client boundary verification
    const clientFiles = [
      'src/components/workspace/PlatformOpsWorkspaceView.tsx',
      'src/components/workspace/platformOpsClientTypes.ts',
    ];
    for (const relPath of clientFiles) {
      const source = fs.readFileSync(
        path.resolve(process.cwd(), relPath),
        'utf8',
      );
      expect(source).not.toContain('@/server/');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }

    // Navigation wiring check
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/platform-ops',
    );
    const opsNav = navItems.find((item) => item.href === '/app/platform-ops');
    expect(opsNav?.label).toBe('Platform Ops');
    expect(opsNav?.shortLabel).toBe('PO');
    expect(opsNav?.active).toBe(true);

    const sampleProbe = {
      checkedAt: '2026-12-02T12:00:00.000Z',
      overallStatus: 'ready' as const,
      persistenceConfigured: true,
      paymentGatewayConfigured: false,
      liveProviderConfigured: false,
      openCriticalIncidentsCount: 0,
      activeKillSwitchesCount: 0,
      boundaryNote:
        'Boolean readiness and aggregate counters only; zero secrets or PII exposed.',
    };

    // Non-operator lifecycle tab + institutional archive preservation badge
    const nonOpLifecycleHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: LEARNER_A,
          isOperator: false,
          institutions: [
            {
              id: 'inst_1',
              name: 'Delta Institute',
              roles: ['institution_admin'],
            },
          ],
          initialHealthProbe: sampleProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'lifecycle',
        }),
      ),
    );
    expect(nonOpLifecycleHtml).toContain('Request Personal Data Export');
    expect(nonOpLifecycleHtml).toContain('Request Personal Data Erasure');
    expect(nonOpLifecycleHtml).toContain(
      'Universal Personal Account Preserved — Personal Study Data Never Deleted',
    );
    expect(nonOpLifecycleHtml).toContain('No privacy or archive requests yet');
    expect(nonOpLifecycleHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Non-operator governance tab displays ADR-0013 boundary and zero operator controls
    const nonOpGovHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: LEARNER_A,
          isOperator: false,
          institutions: [],
          initialHealthProbe: sampleProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'governance',
        }),
      ),
    );
    expect(nonOpGovHtml).toContain('ADR-0013 Privilege Separation');
    expect(nonOpGovHtml).toContain(
      'Platform operator governance requires an operator grant',
    );
    expect(nonOpGovHtml).not.toContain('Open Platform Incident');

    // Operator readiness tab + unconfigured persistence alert
    const opReadinessHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [],
          initialHealthProbe: sampleProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: {
            id: 'rel_1',
            schemaVersion: 1,
            evaluatedByUserId: OPERATOR_ID,
            verdict: 'CONDITIONAL_GO',
            gates: [
              {
                gateId: 'firestore_persistence',
                label: 'Firestore persistence configured',
                requiredForProduction: true,
                status: 'pass',
                detail: 'Persistence ready',
              },
            ],
            blockingGateIds: [],
            evaluatedAt: '2026-12-02T12:00:00.000Z',
          },
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: false,
          initialActiveTab: 'readiness',
          initialActionError: 'Temporary network interruption.',
        }),
      ),
    );
    expect(opReadinessHtml).toContain('Fail-Closed 503 Boundary');
    expect(opReadinessHtml).toContain('Temporary network interruption.');
    expect(opReadinessHtml).toContain('CONDITIONAL GO — Staged Rollout Only');
    expect(opReadinessHtml).toContain('Run Release Readiness Evaluation');
    expect(opReadinessHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Operator governance tab renders SLO, kill-switch, incident, and DR forms
    const opGovHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [],
          initialHealthProbe: sampleProbe,
          initialResidencyPolicy: null,
          initialAnalytics: {
            generatedAt: '2026-12-02T12:00:00.000Z',
            scope: 'platform',
            institutionId: null,
            totalActiveFlags: 2,
            activeKillSwitches: 0,
            openIncidentsBySeverity: { sev1: 0, sev2: 0, sev3: 0, sev4: 0 },
            completedDrDrillsCount: 1,
            queuedLifecycleJobsCount: 0,
            commerceReconciliationBalanced: true,
            zeroPiiBoundaryNote: 'Aggregate zero-PII operational telemetry.',
          },
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'governance',
        }),
      ),
    );
    expect(opGovHtml).toContain('SLO Definitions');
    expect(opGovHtml).toContain('Feature Flags');
    expect(opGovHtml).toContain('Incident Response');
    expect(opGovHtml).toContain('Disaster Recovery (DR) Drill Ledger');
    expect(opGovHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 19 — Resilience, Security Matrix & Multi-Tab SSR Coverage (P19-03)', () => {
  let platformRepo: MemoryPlatformOpsRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let commerceRepo: MemoryCommerceRepository;
  let plannerRepo: MemoryPlannerRepository;
  let auditRepo: MemoryAuditRepository;

  const OPERATOR_ID = 'platform_op_1';
  const INST_A_ADMIN = 'inst_a_admin';
  const INST_B_ADMIN = 'inst_b_admin';
  const LEARNER_A = 'learner_alpha';

  beforeEach(() => {
    platformRepo = new MemoryPlatformOpsRepository();
    institutionRepo = new MemoryInstitutionRepository();
    commerceRepo = new MemoryCommerceRepository();
    plannerRepo = new MemoryPlannerRepository();
    auditRepo = new MemoryAuditRepository();

    setSessionServiceForTesting(
      createSessionService(createPlatformOpsSessionAuthAdapter()),
    );
    setPlatformOpsRepositoryForTesting(platformRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setCommerceRepositoryForTesting(commerceRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAuditRepositoryForTesting(auditRepo);
    setPaymentGatewayAdapterForTesting(new UnconfiguredPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new UnconfiguredLiveProviderAdapter());
    setPlatformOperatorUserIdsForTesting([OPERATOR_ID]);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setPlatformOpsRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setCommerceRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setPaymentGatewayAdapterForTesting(null);
    setLiveProviderAdapterForTesting(null);
    setPlatformOperatorUserIdsForTesting(null);
  });

  it('denies learners and institution_admins (403) across ALL 9 operator actions, strips operator data/secrets on overview, and blocks cross-tenant and cross-user operations', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Meridian Prep',
      slug: 'meridian-p19-resilience',
      createdByUserId: INST_A_ADMIN,
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: INST_A_ADMIN,
      targetUserId: LEARNER_A,
      roles: ['student'],
    });
    await createInstitutionWorkspace({
      name: 'Horizon Institute',
      slug: 'horizon-p19-resilience',
      createdByUserId: INST_B_ADMIN,
    });

    // Seed operator records so we verify zero leakage on non-operator overview
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_slo',
          subsystem: 'exam_delivery',
          targetAvailabilityPct: 99.95,
          targetP95LatencyMs: 300,
          windowDays: 30,
          maxErrorBudgetBurnRate: 1.5,
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'secret.internal.flag',
          description: 'Internal rollout flag',
          enabled: true,
          killSwitchActive: false,
          rolloutPercentage: 100,
        },
      ),
    );
    const incRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'open_incident',
          title: 'Internal SEV2 DB contention',
          subsystem: 'exam_delivery',
          severity: 'sev2',
          note: 'Operator eyes only',
        },
      ),
    );
    const seededIncidentId = (await incRes.json()).incident.id as string;
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'record_dr_drill',
          region: 'asia-south1',
          targetRpoSeconds: 300,
          targetRtoSeconds: 900,
          observedRpoSeconds: 120,
          observedRtoSeconds: 360,
          backupChecksum: 'sha256:p1903-drill-seed',
        },
      ),
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        { action: 'evaluate_release_readiness' },
      ),
    );

    const jobCreateRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'p1903_seed_export',
          kind: 'learner_personal_export',
        },
      ),
    );
    const seededJobId = (await jobCreateRes.json()).job.id as string;

    const operatorOnlyGovernancePayloads: readonly Record<string, unknown>[] = [
      {
        action: 'upsert_slo',
        subsystem: 'auth_session',
        targetAvailabilityPct: 99.9,
        targetP95LatencyMs: 250,
        windowDays: 30,
        maxErrorBudgetBurnRate: 2,
      },
      {
        action: 'evaluate_slos',
        samples: [
          {
            subsystem: 'exam_delivery',
            totalRequests: 1000,
            failedRequests: 1,
            observedP95LatencyMs: 120,
            windowHours: 24,
          },
        ],
      },
      {
        action: 'upsert_flag',
        key: 'unauthorized.flag',
        description: 'Should fail 403',
        enabled: true,
        killSwitchActive: false,
        rolloutPercentage: 10,
      },
      {
        action: 'evaluate_flag',
        key: 'secret.internal.flag',
        userId: LEARNER_A,
      },
      {
        action: 'open_incident',
        title: 'Unauthorized incident',
        subsystem: 'auth_session',
        severity: 'sev1',
        note: 'Must be blocked',
      },
      {
        action: 'transition_incident',
        incidentId: seededIncidentId,
        nextStatus: 'resolved',
        note: 'Unauthorized resolve',
      },
      {
        action: 'record_dr_drill',
        region: 'asia-south1',
        targetRpoSeconds: 300,
        targetRtoSeconds: 900,
        observedRpoSeconds: 60,
        observedRtoSeconds: 180,
        backupChecksum: 'sha256:unauthorized',
      },
      { action: 'evaluate_release_readiness' },
    ];

    for (const nonOpCookie of ['cookie-learner-a', 'cookie-admin-a']) {
      for (const payload of operatorOnlyGovernancePayloads) {
        const res = await governancePost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/platform-ops/governance',
            nonOpCookie,
            payload,
          ),
        );
        expect(res.status).toBe(403);
        expect(res.headers.get('cache-control')).toBe('no-store');
      }

      const forbiddenComplete = await lifecyclePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/lifecycle',
          nonOpCookie,
          {
            action: 'complete_job',
            jobId: seededJobId,
            status: 'completed',
          },
        ),
      );
      expect(forbiddenComplete.status).toBe(403);
      expect(forbiddenComplete.headers.get('cache-control')).toBe('no-store');

      // Non-operator overview returns non-leaking health probe and empty operator arrays
      const ovRes = await overviewGet(
        buildAuthedGet(
          'http://localhost:3000/api/workspace/platform-ops/overview',
          nonOpCookie,
        ),
      );
      expect(ovRes.status).toBe(200);
      expect(ovRes.headers.get('cache-control')).toBe('no-store');
      const ov = await ovRes.json();
      expect(ov.isOperator).toBe(false);
      expect(ov.slos).toEqual([]);
      expect(ov.flags).toEqual([]);
      expect(ov.incidents).toEqual([]);
      expect(ov.drDrills).toEqual([]);
      expect(ov.latestReadinessEvaluation).toBeNull();
      expect(ov.analytics).toBeNull();
      expect(typeof ov.healthProbe.persistenceConfigured).toBe('boolean');
      expect(typeof ov.healthProbe.paymentGatewayConfigured).toBe('boolean');
      expect(typeof ov.healthProbe.liveProviderConfigured).toBe('boolean');
      const serialized = JSON.stringify(ov);
      expect(serialized).not.toContain('secret.internal.flag');
      expect(serialized).not.toContain('Internal SEV2 DB contention');
      expect(serialized).not.toContain('FIREBASE_PRIVATE_KEY');
      expect(serialized).not.toContain('GEMINI_API_KEY');
      expect(serialized).not.toContain('PLATFORM_OPERATOR_USER_IDS');
    }

    // Cross-tenant admin (Inst B) blocked from Inst A overview, residency, lifecycle list & archive
    const crossOverview = await overviewGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/platform-ops/overview?institutionId=${encodeURIComponent(instA.institution.id)}`,
        'cookie-admin-b',
      ),
    );
    expect(crossOverview.status).toBe(403);

    const crossResidency = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-admin-b',
        {
          action: 'upsert_residency_policy',
          scope: 'institution',
          institutionId: instA.institution.id,
          primaryRegion: 'europe-west1',
          backupRegion: 'asia-south1',
          crossRegionExportAllowed: false,
          auditRetentionDays: 365,
          webhookLogRetentionDays: 30,
          softDeleteGraceDays: 30,
        },
      ),
    );
    expect(crossResidency.status).toBe(403);

    const crossLifecycleGet = await lifecycleGet(
      buildAuthedGet(
        `http://localhost:3000/api/workspace/platform-ops/lifecycle?institutionId=${encodeURIComponent(instA.institution.id)}`,
        'cookie-admin-b',
      ),
    );
    expect(crossLifecycleGet.status).toBe(403);

    const crossArchive = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-admin-b',
        {
          action: 'request_job',
          idempotencyKey: 'cross_archive_1',
          kind: 'institution_records_archive',
          institutionId: instA.institution.id,
        },
      ),
    );
    expect(crossArchive.status).toBe(403);

    // Inst A admin CANNOT request personal erasure for Learner A
    const adminErasingLearner = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-admin-a',
        {
          action: 'request_job',
          idempotencyKey: 'admin_erasing_learner_1',
          kind: 'learner_personal_erasure',
          subjectUserId: LEARNER_A,
        },
      ),
    );
    expect(adminErasingLearner.status).toBe(403);
  });

  it('enforces self-service erasure idempotency & conflict (409), institutional archive personal-plan immutability, and deterministic flag bucketing with kill-switch allowlist override', async () => {
    const instA = await createInstitutionWorkspace({
      name: 'Vertex Academy',
      slug: 'vertex-p19-resilience',
      createdByUserId: INST_A_ADMIN,
    });
    await manageInstitutionMembership({
      institutionId: instA.institution.id,
      actorUserId: INST_A_ADMIN,
      targetUserId: LEARNER_A,
      roles: ['student'],
    });

    const planSource = await createStudyPlanSource({
      workspaceScope: 'personal',
      ownerUserId: LEARNER_A,
      title: 'Personal Chemistry Sprint',
      description: 'Organic reaction mechanisms',
      objective: 'Complete organic chemistry revision',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 75,
      sourceItems: [
        {
          itemId: 'item_chem_1',
          title: 'Aldol Condensation Drill',
          scheduledDate: '2026-12-18',
          durationMinutes: 45,
          recurrence: 'none',
          topicId: 'topic_chem_aldol',
          notes: 'Personal learner schedule item',
        },
      ],
    });
    const adopted = await adoptStudyPlan(planSource.id, LEARNER_A);
    const itemsBefore = JSON.stringify(adopted.items);

    // Self-service erasure deduplicates on (requestedByUserId, idempotencyKey) and rejects mismatch
    const erasure1 = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'erasure_idem_key_1',
          kind: 'learner_personal_erasure',
          subjectUserId: LEARNER_A,
          region: 'asia-south1',
        },
      ),
    );
    expect(erasure1.status).toBe(201);
    const erasure1Body = await erasure1.json();
    expect(erasure1Body.alreadyProcessed).toBe(false);

    const erasureReplay = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'erasure_idem_key_1',
          kind: 'learner_personal_erasure',
          subjectUserId: LEARNER_A,
          region: 'asia-south1',
        },
      ),
    );
    expect(erasureReplay.status).toBe(200);
    const erasureReplayBody = await erasureReplay.json();
    expect(erasureReplayBody.alreadyProcessed).toBe(true);
    expect(erasureReplayBody.job.id).toBe(erasure1Body.job.id);

    const erasureConflict = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-learner-a',
        {
          action: 'request_job',
          idempotencyKey: 'erasure_idem_key_1',
          kind: 'learner_personal_export',
          subjectUserId: LEARNER_A,
        },
      ),
    );
    expect(erasureConflict.status).toBe(409);

    // Institutional archive coerces preserveUniversalPersonalAccount=true even if caller passes false
    const archiveRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-admin-a',
        {
          action: 'request_job',
          idempotencyKey: 'archive_preserve_coerce_1',
          kind: 'institution_records_archive',
          institutionId: instA.institution.id,
          preserveUniversalPersonalAccount: false,
        },
      ),
    );
    expect(archiveRes.status).toBe(201);
    expect((await archiveRes.json()).job.preserveUniversalPersonalAccount).toBe(
      true,
    );

    const adoptedAfter = await plannerRepo.getPersonalPlanInstanceById(
      adopted.id,
    );
    expect(JSON.stringify(adoptedAfter?.items)).toBe(itemsBefore);

    // Deterministic SHA-256 flag bucketing + allowlist + kill switch override over HTTP
    const targetBucket = computeDeterministicFlagBucket(
      'adaptive.hints.v3',
      'subject_stable_99',
    );
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'adaptive.hints.v3',
          description: 'Adaptive hints controlled rollout',
          enabled: true,
          killSwitchActive: false,
          rolloutPercentage: Math.min(100, targetBucket + 1),
          allowedTenantIds: [instA.institution.id],
          allowedUserIds: [LEARNER_A],
        },
      ),
    );

    const evalA = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          {
            action: 'evaluate_flag',
            key: 'adaptive.hints.v3',
            subjectKey: 'subject_stable_99',
          },
        ),
      )
    ).json();
    const evalB = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          {
            action: 'evaluate_flag',
            key: 'adaptive.hints.v3',
            subjectKey: 'subject_stable_99',
          },
        ),
      )
    ).json();
    expect(evalA.evaluation).toEqual(evalB.evaluation);
    expect(evalA.evaluation.enabled).toBe(true);
    expect(evalA.evaluation.bucket).toBe(targetBucket);

    const allowlistTenantEval = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          {
            action: 'evaluate_flag',
            key: 'adaptive.hints.v3',
            tenantId: instA.institution.id,
          },
        ),
      )
    ).json();
    expect(allowlistTenantEval.evaluation.enabled).toBe(true);
    expect(allowlistTenantEval.evaluation.reason).toBe('allowlist_match');

    // Engaging kill switch immediately overrides BOTH allowlisted user and allowlisted tenant
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_flag',
          key: 'adaptive.hints.v3',
          description: 'Adaptive hints emergency kill switch',
          enabled: true,
          killSwitchActive: true,
          rolloutPercentage: 100,
          allowedTenantIds: [instA.institution.id],
          allowedUserIds: [LEARNER_A],
        },
      ),
    );
    for (const target of [
      { userId: LEARNER_A },
      { tenantId: instA.institution.id },
      { subjectKey: 'subject_stable_99' },
    ]) {
      const killed = await (
        await governancePost(
          buildAuthedPost(
            'http://localhost:3000/api/workspace/platform-ops/governance',
            'cookie-operator',
            { action: 'evaluate_flag', key: 'adaptive.hints.v3', ...target },
          ),
        )
      ).json();
      expect(killed.evaluation.enabled).toBe(false);
      expect(killed.evaluation.reason).toBe('kill_switch_active');
    }
  });

  it('verifies SLO healthy/warning/breached HTTP classifications, 4-stage immutable incident timeline, DR failure blocking, unbalanced commerce ledger NO_GO, and 404/409 handling', async () => {
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_slo',
          subsystem: 'exam_delivery',
          targetAvailabilityPct: 99.9,
          targetP95LatencyMs: 500,
          windowDays: 30,
          maxErrorBudgetBurnRate: 1.5,
        },
      ),
    );

    const sloEvalRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'evaluate_slos',
          samples: [
            {
              subsystem: 'exam_delivery',
              totalRequests: 10_000,
              failedRequests: 1,
              observedP95LatencyMs: 200,
              windowHours: 24,
            },
            {
              subsystem: 'exam_delivery',
              totalRequests: 10_000,
              failedRequests: 8,
              observedP95LatencyMs: 250,
              windowHours: 24,
            },
            {
              subsystem: 'exam_delivery',
              totalRequests: 10_000,
              failedRequests: 25,
              observedP95LatencyMs: 650,
              windowHours: 24,
            },
          ],
        },
      ),
    );
    expect(sloEvalRes.status).toBe(200);
    const sloEvalBody = await sloEvalRes.json();
    expect(sloEvalBody.evaluations.map((e: { status: string }) => e.status)).toEqual([
      'healthy',
      'warning',
      'breached',
    ]);

    // 4-stage immutable incident timeline: open -> mitigated -> resolved -> postmortem_published
    const incOpen = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          {
            action: 'open_incident',
            title: 'Regional queue backlog',
            subsystem: 'evaluation_engine',
            severity: 'sev1',
            note: 'Step 1 initial alert',
          },
        ),
      )
    ).json();
    const incId = incOpen.incident.id as string;

    const skipToPostmortem = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'transition_incident',
          incidentId: incId,
          nextStatus: 'postmortem_published',
          note: 'Invalid jump',
        },
      ),
    );
    expect(skipToPostmortem.status).toBe(409);

    for (const [nextStatus, note] of [
      ['mitigated', 'Step 2 autoscaled workers'],
      ['resolved', 'Step 3 queue drained'],
      ['postmortem_published', 'Step 4 postmortem published'],
    ] as const) {
      const trRes = await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          {
            action: 'transition_incident',
            incidentId: incId,
            nextStatus,
            note,
          },
        ),
      );
      expect(trRes.status).toBe(200);
    }

    // Reopening postmortem_published fails with 409
    const terminalAttempt = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'transition_incident',
          incidentId: incId,
          nextStatus: 'open',
          note: 'Cannot reopen terminal incident',
        },
      ),
    );
    expect(terminalAttempt.status).toBe(409);

    // Unknown lifecycle job completion returns 404
    const missingJobRes = await lifecyclePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/lifecycle',
        'cookie-operator',
        {
          action: 'complete_job',
          jobId: 'job_nonexistent_999',
          status: 'completed',
        },
      ),
    );
    expect(missingJobRes.status).toBe(404);

    // Set platform default residency + failed DR drill -> NO_GO blocked by dr_drill_passed
    await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'upsert_residency_policy',
          scope: 'platform_default',
          primaryRegion: 'asia-south1',
          backupRegion: 'europe-west1',
          crossRegionExportAllowed: false,
          auditRetentionDays: 365,
          webhookLogRetentionDays: 30,
          softDeleteGraceDays: 30,
        },
      ),
    );
    const failedDrRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'record_dr_drill',
          region: 'asia-south1',
          targetRpoSeconds: 300,
          targetRtoSeconds: 900,
          observedRpoSeconds: 600,
          observedRtoSeconds: 1200,
          backupChecksum: 'sha256:failed-dr-drill',
        },
      ),
    );
    expect((await failedDrRes.json()).drDrill.passed).toBe(false);

    setPaymentGatewayAdapterForTesting(new TestPaymentGatewayAdapter());
    setLiveProviderAdapterForTesting(new TestLiveProviderAdapter());

    const drBlockedEval = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          { action: 'evaluate_release_readiness' },
        ),
      )
    ).json();
    expect(drBlockedEval.evaluation.verdict).toBe('NO_GO');
    expect(drBlockedEval.evaluation.blockingGateIds).toContain('dr_drill_passed');

    // Record passing DR drill + inject unbalanced commerce ledger entry -> blocked by commerce_ledger_balanced
    const passedDrRes = await governancePost(
      buildAuthedPost(
        'http://localhost:3000/api/workspace/platform-ops/governance',
        'cookie-operator',
        {
          action: 'record_dr_drill',
          region: 'asia-south1',
          targetRpoSeconds: 300,
          targetRtoSeconds: 900,
          observedRpoSeconds: 90,
          observedRtoSeconds: 300,
          backupChecksum: 'sha256:passed-dr-drill',
        },
      ),
    );
    expect((await passedDrRes.json()).drDrill.passed).toBe(true);

    await commerceRepo.appendLedgerEntry({
      id: 'ledger_unbalanced_1',
      schemaVersion: 1,
      entryType: 'purchase_settled',
      orderId: 'order_unbalanced_1',
      payoutId: null,
      actorUserId: OPERATOR_ID,
      counterpartyUserId: LEARNER_A,
      currencyCode: 'INR',
      amountMinorUnits: 5000,
      idempotencyKey: 'unbalanced_idem_1',
      note: 'Injected unbalanced entry to verify fail-closed release gate',
      recordedAt: '2026-12-02T12:00:00.000Z',
    });

    const ledgerBlockedEval = await (
      await governancePost(
        buildAuthedPost(
          'http://localhost:3000/api/workspace/platform-ops/governance',
          'cookie-operator',
          { action: 'evaluate_release_readiness', currencyCode: 'INR' },
        ),
      )
    ).json();
    expect(ledgerBlockedEval.evaluation.verdict).toBe('NO_GO');
    expect(ledgerBlockedEval.evaluation.blockingGateIds).toContain(
      'commerce_ledger_balanced',
    );
  });

  it('renders multi-tab PlatformOpsWorkspaceView SSR resilience states (populated badges, non-operator locks, inline load/action errors, and filtered-empty Reset filters recovery)', () => {
    const degradedProbe = {
      checkedAt: '2026-12-02T12:00:00.000Z',
      overallStatus: 'degraded' as const,
      persistenceConfigured: true,
      paymentGatewayConfigured: false,
      liveProviderConfigured: false,
      openCriticalIncidentsCount: 1,
      activeKillSwitchesCount: 1,
      boundaryNote:
        'Boolean readiness and aggregate counters only; zero secrets or PII exposed.',
    };

    const sampleJobs = [
      {
        id: 'job_q',
        schemaVersion: 1 as const,
        idempotencyKey: 'idem_q',
        kind: 'learner_personal_export' as const,
        requestedByUserId: LEARNER_A,
        subjectUserId: LEARNER_A,
        institutionId: null,
        status: 'queued' as const,
        region: 'asia-south1' as const,
        preserveUniversalPersonalAccount: true,
        artifactChecksum: null,
        summaryNote: 'Queued export',
        createdAt: '2026-12-02T10:00:00.000Z',
        updatedAt: '2026-12-02T10:00:00.000Z',
        completedAt: null,
      },
      {
        id: 'job_p',
        schemaVersion: 1 as const,
        idempotencyKey: 'idem_p',
        kind: 'learner_personal_erasure' as const,
        requestedByUserId: LEARNER_A,
        subjectUserId: LEARNER_A,
        institutionId: null,
        status: 'processing' as const,
        region: 'europe-west1' as const,
        preserveUniversalPersonalAccount: false,
        artifactChecksum: null,
        summaryNote: 'Processing erasure',
        createdAt: '2026-12-02T10:05:00.000Z',
        updatedAt: '2026-12-02T10:05:00.000Z',
        completedAt: null,
      },
      {
        id: 'job_c',
        schemaVersion: 1 as const,
        idempotencyKey: 'idem_c',
        kind: 'institution_records_archive' as const,
        requestedByUserId: INST_A_ADMIN,
        subjectUserId: null,
        institutionId: 'inst_1',
        status: 'completed' as const,
        region: 'us-central1' as const,
        preserveUniversalPersonalAccount: true,
        artifactChecksum: 'sha256:archive_ok',
        summaryNote: 'Completed institution archive',
        createdAt: '2026-12-02T10:10:00.000Z',
        updatedAt: '2026-12-02T10:15:00.000Z',
        completedAt: '2026-12-02T10:15:00.000Z',
      },
      {
        id: 'job_f',
        schemaVersion: 1 as const,
        idempotencyKey: 'idem_f',
        kind: 'learner_personal_export' as const,
        requestedByUserId: LEARNER_A,
        subjectUserId: LEARNER_A,
        institutionId: null,
        status: 'failed' as const,
        region: 'asia-south1' as const,
        preserveUniversalPersonalAccount: true,
        artifactChecksum: null,
        summaryNote: 'Failed export',
        createdAt: '2026-12-02T10:20:00.000Z',
        updatedAt: '2026-12-02T10:20:00.000Z',
        completedAt: null,
      },
      {
        id: 'job_x',
        schemaVersion: 1 as const,
        idempotencyKey: 'idem_x',
        kind: 'learner_personal_export' as const,
        requestedByUserId: LEARNER_A,
        subjectUserId: LEARNER_A,
        institutionId: null,
        status: 'cancelled' as const,
        region: 'asia-south1' as const,
        preserveUniversalPersonalAccount: true,
        artifactChecksum: null,
        summaryNote: 'Cancelled export',
        createdAt: '2026-12-02T10:25:00.000Z',
        updatedAt: '2026-12-02T10:25:00.000Z',
        completedAt: null,
      },
    ];

    // 1) Operator Lifecycle tab with all 5 job statuses, quick links & both load + action error alerts
    const populatedLifecycleHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [
            { id: 'inst_1', name: 'Vertex Academy', roles: ['institution_admin'] },
          ],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: sampleJobs,
          persistenceConfigured: true,
          initialActiveTab: 'lifecycle',
          initialError: 'Telemetry refresh timed out.',
          initialActionError: 'Archive request rejected by server.',
        }),
      ),
    );
    for (const expectedText of [
      'Queued',
      'Processing',
      'Completed',
      'Failed',
      'Cancelled',
      'Telemetry refresh timed out.',
      'Archive request rejected by server.',
      'Retry',
      'Dismiss',
      '/app/institutions',
      '/app/integrations',
      '/app/live',
      'Universal Personal Account Preserved — Personal Study Data Never Deleted',
    ]) {
      expect(populatedLifecycleHtml).toContain(expectedText);
    }
    expect(populatedLifecycleHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2) Filtered-empty lifecycle jobs renders "Reset filters"
    const filteredEmptyJobsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: LEARNER_A,
          isOperator: false,
          institutions: [],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [sampleJobs[0]!],
          persistenceConfigured: true,
          initialActiveTab: 'lifecycle',
          initialJobKindFilter: 'learner_personal_erasure',
        }),
      ),
    );
    expect(filteredEmptyJobsHtml).toContain('No lifecycle jobs match this filter');
    expect(filteredEmptyJobsHtml).toContain('Reset filters');

    // 3) Readiness tab: non-operator denied vs operator DEGRADED + NO_GO with PASS/WARN/FAIL gates
    const nonOpReadinessHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: LEARNER_A,
          isOperator: false,
          institutions: [],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'readiness',
        }),
      ),
    );
    expect(nonOpReadinessHtml).toContain('DEGRADED');
    expect(nonOpReadinessHtml).toContain('ADR-0013 Operator Boundary');
    expect(nonOpReadinessHtml).not.toContain('Run Release Readiness Evaluation');

    const opNoGoReadinessHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: {
            id: 'rel_nogo_1',
            schemaVersion: 1,
            evaluatedByUserId: OPERATOR_ID,
            verdict: 'NO_GO',
            gates: [
              {
                gateId: 'firestore_persistence',
                label: 'Runtime Persistence Configured',
                requiredForProduction: true,
                status: 'pass',
                detail: 'Configured',
              },
              {
                gateId: 'payment_gateway_readiness',
                label: 'Payment Gateway Readiness',
                requiredForProduction: false,
                status: 'warn',
                detail: 'Staged rollout warning',
              },
              {
                gateId: 'no_open_sev1_incidents',
                label: 'Zero Open SEV1 Incidents',
                requiredForProduction: true,
                status: 'fail',
                detail: '1 active SEV1 incident',
              },
            ],
            blockingGateIds: ['no_open_sev1_incidents'],
            evaluatedAt: '2026-12-02T12:00:00.000Z',
          },
          initialSlos: [],
          initialFlags: [],
          initialIncidents: [],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'readiness',
        }),
      ),
    );
    for (const text of [
      'NO-GO — Blocked by Required Gates',
      'PASS',
      'WARN',
      'FAIL',
      'no_open_sev1_incidents',
    ]) {
      expect(opNoGoReadinessHtml).toContain(text);
    }

    // 4) Operator Governance tab populated with SLO healthy/warning/breached, kill switch, sev1-4 incidents, DR pass/fail
    const opPopulatedGovHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialSloEvaluations: [
            {
              subsystem: 'auth_session',
              targetAvailabilityPct: 99.9,
              observedAvailabilityPct: 99.99,
              targetP95LatencyMs: 300,
              observedP95LatencyMs: 120,
              errorBudgetConsumedPct: 10,
              burnRate: 0.1,
              status: 'healthy',
            },
            {
              subsystem: 'exam_delivery',
              targetAvailabilityPct: 99.9,
              observedAvailabilityPct: 99.92,
              targetP95LatencyMs: 400,
              observedP95LatencyMs: 350,
              errorBudgetConsumedPct: 80,
              burnRate: 0.9,
              status: 'warning',
            },
            {
              subsystem: 'developer_api',
              targetAvailabilityPct: 99.9,
              observedAvailabilityPct: 99.5,
              targetP95LatencyMs: 300,
              observedP95LatencyMs: 620,
              errorBudgetConsumedPct: 100,
              burnRate: 4.5,
              status: 'breached',
            },
          ],
          initialFlags: [
            {
              id: 'flag_ks',
              schemaVersion: 1,
              key: 'live.captions.ks',
              description: 'Kill switched flag',
              enabled: true,
              killSwitchActive: true,
              rolloutPercentage: 100,
              allowedTenantIds: [],
              allowedUserIds: [],
              updatedByUserId: OPERATOR_ID,
              createdAt: '2026-12-02T10:00:00.000Z',
              updatedAt: '2026-12-02T11:00:00.000Z',
            },
          ],
          initialIncidents: [
            {
              id: 'inc_s1',
              schemaVersion: 1,
              title: 'Critical outage',
              subsystem: 'auth_session',
              severity: 'sev1',
              status: 'open',
              openedByUserId: OPERATOR_ID,
              timeline: [
                {
                  status: 'open',
                  actorUserId: OPERATOR_ID,
                  note: 'Investigating',
                  recordedAt: '2026-12-02T10:00:00.000Z',
                },
              ],
              openedAt: '2026-12-02T10:00:00.000Z',
              resolvedAt: null,
              updatedAt: '2026-12-02T10:00:00.000Z',
            },
            {
              id: 'inc_s4',
              schemaVersion: 1,
              title: 'Minor cache lag',
              subsystem: 'study_planner',
              severity: 'sev4',
              status: 'postmortem_published',
              openedByUserId: OPERATOR_ID,
              timeline: [
                {
                  status: 'postmortem_published',
                  actorUserId: OPERATOR_ID,
                  note: 'Closed cleanly',
                  recordedAt: '2026-12-02T11:00:00.000Z',
                },
              ],
              openedAt: '2026-12-02T10:00:00.000Z',
              resolvedAt: '2026-12-02T10:30:00.000Z',
              updatedAt: '2026-12-02T11:00:00.000Z',
            },
          ],
          initialDrDrills: [
            {
              id: 'dr_pass',
              schemaVersion: 1,
              region: 'asia-south1',
              targetRpoSeconds: 300,
              targetRtoSeconds: 900,
              observedRpoSeconds: 100,
              observedRtoSeconds: 400,
              backupChecksum: 'sha256:ok',
              passed: true,
              conductedByUserId: OPERATOR_ID,
              notes: 'Passed',
              conductedAt: '2026-12-02T10:00:00.000Z',
            },
            {
              id: 'dr_fail',
              schemaVersion: 1,
              region: 'europe-west1',
              targetRpoSeconds: 300,
              targetRtoSeconds: 900,
              observedRpoSeconds: 600,
              observedRtoSeconds: 1100,
              backupChecksum: 'sha256:fail',
              passed: false,
              conductedByUserId: OPERATOR_ID,
              notes: 'Failed',
              conductedAt: '2026-12-02T11:00:00.000Z',
            },
          ],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'governance',
        }),
      ),
    );
    for (const badge of [
      'HEALTHY',
      'WARNING',
      'BREACHED',
      'KILL SWITCH ACTIVE',
      'SEV-1 Critical',
      'SEV-4 Low',
      'Postmortem Published',
      'RPO/RTO PASSED',
      'RPO/RTO FAILED',
    ]) {
      expect(opPopulatedGovHtml).toContain(badge);
    }
    expect(opPopulatedGovHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 5) Filtered-empty flags/incidents & zero DR drills on operator governance tab
    const opFilteredEmptyGovHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PlatformOpsWorkspaceView, {
          userId: OPERATOR_ID,
          isOperator: true,
          institutions: [],
          initialHealthProbe: degradedProbe,
          initialResidencyPolicy: null,
          initialAnalytics: null,
          initialReadinessEvaluation: null,
          initialSlos: [],
          initialFlags: [
            {
              id: 'flag_en',
              schemaVersion: 1,
              key: 'planner.enabled',
              description: 'Enabled only',
              enabled: true,
              killSwitchActive: false,
              rolloutPercentage: 50,
              allowedTenantIds: [],
              allowedUserIds: [],
              updatedByUserId: OPERATOR_ID,
              createdAt: '2026-12-02T10:00:00.000Z',
              updatedAt: '2026-12-02T10:00:00.000Z',
            },
          ],
          initialIncidents: [
            {
              id: 'inc_open_only',
              schemaVersion: 1,
              title: 'Open watch',
              subsystem: 'exam_delivery',
              severity: 'sev3',
              status: 'open',
              openedByUserId: OPERATOR_ID,
              timeline: [],
              openedAt: '2026-12-02T10:00:00.000Z',
              resolvedAt: null,
              updatedAt: '2026-12-02T10:00:00.000Z',
            },
          ],
          initialDrDrills: [],
          initialLifecycleJobs: [],
          persistenceConfigured: true,
          initialActiveTab: 'governance',
          initialFlagFilter: 'kill_switch',
          initialIncidentStatusFilter: 'resolved',
        }),
      ),
    );
    expect(opFilteredEmptyGovHtml).toContain('No feature flags match this filter');
    expect(opFilteredEmptyGovHtml).toContain(
      'No incidents match this status filter',
    );
    expect(opFilteredEmptyGovHtml).toContain(
      'No disaster recovery drills recorded yet',
    );
    expect(opFilteredEmptyGovHtml).toContain('Reset filters');
  });
});


