import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GET as linksGet,
  POST as linksPost,
} from '@/app/api/workspace/learning-loop/links/route';
import { GET as summaryGet } from '@/app/api/workspace/learning-loop/summary/route';
import { POST as syncPost } from '@/app/api/workspace/learning-loop/sync/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { LearningProgressView } from '@/components/workspace/LearningProgressView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import {
  listAdaptivePlanningProposals,
  listErrorNotebookEntries,
  reviewPlanningProposal,
  setAdaptivePlanningRepositoryForTesting,
} from '@/server/adaptive-planning/adaptive-planning-service';
import { MemoryAdaptivePlanningRepository } from '@/server/adaptive-planning/memory-adaptive-repository';
import {
  createTestDraft,
  publishTestVersion,
  setAssessmentRepositoryForTesting,
} from '@/server/assessments/assessment-service';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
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
  grantEntitlementIdempotent,
  revokeEntitlementById,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  evaluateSubmittedAttempt,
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
import { FirestoreLearningLoopRepository } from '@/server/learning-loop/firestore-learning-loop-repository';
import {
  LearningLoopService,
  buildLearnerLearningLoopSummary,
  linkScheduleItemToAssessment,
  listLinksForPlanInstance,
  listTopicMasteryForUser,
  setLearningLoopRepositoryForTesting,
  syncReleasedEvaluationToLearningLoop,
} from '@/server/learning-loop/learning-loop-service';
import { MemoryLearningLoopRepository } from '@/server/learning-loop/memory-learning-loop-repository';
import { LearningLoopRepositoryError } from '@/server/learning-loop/types';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  adoptStudyPlan,
  createStudyPlanSource,
  getPersonalPlanInstance,
  recordScheduleProgress,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function requireDefined<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`Expected ${label} to be defined.`);
  }
  return value;
}

describe('Phase 12 (P12-01): Planner–Assessment Loop, Topic Mastery & Error Notebook Core Contracts', () => {
  let plannerRepo: MemoryPlannerRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let learningLoopRepo: MemoryLearningLoopRepository;

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    learningLoopRepo = new MemoryLearningLoopRepository();

    setPlannerRepositoryForTesting(plannerRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setLearningLoopRepositoryForTesting(learningLoopRepo);
  });

  afterEach(() => {
    setPlannerRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setLearningLoopRepositoryForTesting(null);
  });

  async function seedLearnerPlanAndPaidTest() {
    const sourcePlan = await createStudyPlanSource({
      id: 'plan-src-p12',
      ownerUserId: 'creator-1',
      title: 'Physics Mastery Track',
      objective: 'Master mechanics and optics with linked assessments',
      visibility: 'public_free',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 90,
      sourceItems: [
        {
          itemId: 'item-kinematics',
          title: 'Kinematics Equations Review',
          syllabusId: 'syl-physics',
          subjectId: 'sub-physics',
          topicId: 'topic-kinematics',
          scheduledDate: '2026-12-02',
          durationMinutes: 60,
        },
        {
          itemId: 'item-optics',
          title: 'Ray Optics Practice',
          syllabusId: 'syl-physics',
          subjectId: 'sub-physics',
          topicId: 'topic-optics',
          scheduledDate: '2026-12-03',
          durationMinutes: 45,
        },
      ],
    });

    const learnerPlan = await adoptStudyPlan(sourcePlan.id, 'learner-1');
    const kinematicsItem = requireDefined(
      learnerPlan.items[0],
      'kinematicsItem',
    );
    const opticsItem = requireDefined(learnerPlan.items[1], 'opticsItem');

    const bank = await createQuestionBank({
      id: 'bank-p12',
      scope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Physics P12 Bank',
      syllabusId: 'syl-physics',
      subjectId: 'sub-physics',
    });

    const qKinematics = await createQuestionEntry({
      id: 'q-p12-kinematics',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the acceleration of an object in free fall near Earth?',
      options: [
        { id: 'opt-g', label: 'A', text: '9.8 m/s^2', isCorrect: true },
        { id: 'opt-0', label: 'B', text: '0 m/s^2', isCorrect: false },
      ],
      explanationRichText: 'Near Earth surface, gravitational acceleration g is ~9.8 m/s^2.',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
      syllabusId: 'syl-physics',
      subjectId: 'sub-physics',
      topicId: 'topic-kinematics',
      sourceAttribution: 'Mechanics',
    });

    const qOptics = await createQuestionEntry({
      id: 'q-p12-optics',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'numerical',
      stemRichText: 'Compute the focal length (cm) when radius of curvature R = 20 cm.',
      answerKeySummary: '10',
      explanationRichText: 'For a spherical mirror, f = R / 2 = 10 cm.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
      syllabusId: 'syl-physics',
      subjectId: 'sub-physics',
      topicId: 'topic-optics',
      sourceAttribution: 'Optics',
    });

    const paidTest = await createTestDraft({
      id: 'test-p12-paid',
      workspaceScope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Paid Physics Checkpoint',
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      timingMode: 'overall',
      overallDurationMinutes: 30,
      resultReleasePolicy: 'manual_after_review',
      sections: [
        {
          id: 'sec-1',
          title: 'Core Physics',
          order: 1,
          questionRefs: [
            { questionId: qKinematics.id, bankId: bank.id, mandatory: true },
            { questionId: qOptics.id, bankId: bank.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(paidTest.id, 'creator-1');

    return {
      sourcePlan,
      learnerPlan,
      kinematicsItem,
      opticsItem,
      qKinematics,
      qOptics,
      paidTest,
      published,
    };
  }

  function grantAccess(
    principalUserId: string,
    resourceType: 'study_plan' | 'test',
    resourceId: string,
    idempotencyKey: string,
  ) {
    return grantEntitlementIdempotent({
      principalUserId,
      resourceType,
      resourceId,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey,
    });
  }

  it('enforces ADR-0009 entitlement non-transitivity when linking paid/private tests and dynamically reflects revoked entitlements in the learner summary', async () => {
    const { sourcePlan, learnerPlan, kinematicsItem, paidTest, published } =
      await seedLearnerPlanAndPaidTest();

    // Granting a study_plan entitlement MUST NEVER transitively authorize linking a paid test.
    await grantAccess('learner-1', 'study_plan', sourcePlan.id, 'order-plan-only');

    await expect(
      linkScheduleItemToAssessment('learner-1', {
        instanceId: learnerPlan.id,
        scheduleItemId: kinematicsItem.id,
        kind: 'examination',
        testId: paidTest.id,
        publishedSnapshotId: published.id,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError && err.code === 'FORBIDDEN',
    );

    // Explicit grant on resourceType: "test" allows linking.
    const testGrant = await grantAccess(
      'learner-1',
      'test',
      paidTest.id,
      'order-test-explicit',
    );

    const link = await linkScheduleItemToAssessment('learner-1', {
      instanceId: learnerPlan.id,
      scheduleItemId: kinematicsItem.id,
      kind: 'examination',
      testId: paidTest.id,
      publishedSnapshotId: published.id,
    });

    expect(link.ownerUserId).toBe('learner-1');
    expect(link.instanceId).toBe(learnerPlan.id);
    expect(link.testId).toBe(paidTest.id);
    expect(link.publishedSnapshotId).toBe(published.id);

    const listed = await listLinksForPlanInstance('learner-1', learnerPlan.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(link.id);

    const summaryBeforeRevoke =
      await buildLearnerLearningLoopSummary('learner-1');
    expect(summaryBeforeRevoke.linkedActivities).toHaveLength(1);
    expect(summaryBeforeRevoke.linkedActivities[0]?.entitlementAllowed).toBe(
      true,
    );
    expect(summaryBeforeRevoke.linkedActivities[0]?.entitlementReason).toBe(
      'GRANTED_ENTITLEMENT',
    );

    // Revoking the explicit test grant immediately flips entitlementAllowed to false.
    await revokeEntitlementById(testGrant.id);

    const summaryAfterRevoke =
      await buildLearnerLearningLoopSummary('learner-1');
    expect(summaryAfterRevoke.linkedActivities[0]?.entitlementAllowed).toBe(
      false,
    );
    expect(summaryAfterRevoke.linkedActivities[0]?.entitlementReason).toBe(
      'DENIED_REVOKED',
    );

    // Audit event recorded for activity linking.
    const auditEvents = await auditRepo.listRecent(100);
    expect(
      auditEvents.some(
        (ev) =>
          ev.eventType === 'learning_loop.activity_linked' &&
          ev.targetResourceId === link.id,
      ),
    ).toBe(true);
  });

  it('prevents pre-release leakage by rejecting sync on unreleased evaluations and omitting unreleased scores from the unified summary', async () => {
    const { learnerPlan, kinematicsItem, paidTest, published } =
      await seedLearnerPlanAndPaidTest();

    await grantAccess(
      'learner-1',
      'test',
      paidTest.id,
      'order-test-prerelease',
    );

    await linkScheduleItemToAssessment('learner-1', {
      instanceId: learnerPlan.id,
      scheduleItemId: kinematicsItem.id,
      kind: 'examination',
      testId: paidTest.id,
      publishedSnapshotId: published.id,
    });

    const t0 = new Date('2026-12-02T10:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 15_000),
    });

    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;

    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-0'] }, // wrong
      now: new Date(t0.getTime() + 30_000),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 99 }, // wrong
      now: new Date(t0.getTime() + 45_000),
    });

    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 60_000),
    });

    // Test has resultReleasePolicy: "manual_after_review", so evaluation is UNRELEASED.
    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'creator-1',
      now: new Date(t0.getTime() + 70_000),
    });
    expect(evaluation.releaseStatus).toBe('unreleased');

    await expect(
      syncReleasedEvaluationToLearningLoop('learner-1', {
        evaluationId: evaluation.id,
        instanceId: learnerPlan.id,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError &&
        err.code === 'EVALUATION_NOT_RELEASED',
    );

    // Zero side-effects leaked into topic mastery, error notebook, or adaptive proposals.
    expect(await listTopicMasteryForUser('learner-1')).toHaveLength(0);
    expect(await listErrorNotebookEntries('learner-1')).toHaveLength(0);
    expect(await listAdaptivePlanningProposals('learner-1')).toHaveLength(0);

    // Summary shows attempt status but NEVER leaks unreleased score percent or count.
    const summary = await buildLearnerLearningLoopSummary('learner-1');
    expect(summary.releasedEvaluationCount).toBe(0);
    expect(summary.linkedActivities[0]?.latestAttemptId).toBe(lobby.id);
    expect(summary.linkedActivities[0]?.latestAttemptStatus).toBe('submitted');
    expect(summary.linkedActivities[0]?.latestReleasedScorePercent).toBeNull();
  });

  it('tracks self-reported schedule coverage strictly separately from measured mastery, idempotently creates Error Notebook entries, and stages approval-gated proposals without mutating the schedule', async () => {
    const { learnerPlan, kinematicsItem, opticsItem, paidTest, published } =
      await seedLearnerPlanAndPaidTest();

    // Learner self-reports 100% completion on both schedule items.
    await recordScheduleProgress(learnerPlan.id, 'learner-1', kinematicsItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 60,
    });
    await recordScheduleProgress(learnerPlan.id, 'learner-1', opticsItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 45,
    });

    const planBeforeSync = await getPersonalPlanInstance(
      learnerPlan.id,
      'learner-1',
    );
    expect(planBeforeSync.items).toHaveLength(2);

    await grantAccess(
      'learner-1',
      'test',
      paidTest.id,
      'order-test-released',
    );

    await linkScheduleItemToAssessment('learner-1', {
      instanceId: learnerPlan.id,
      scheduleItemId: kinematicsItem.id,
      kind: 'examination',
      testId: paidTest.id,
      publishedSnapshotId: published.id,
    });

    const t0 = new Date('2026-12-02T12:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 15_000),
    });

    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;

    // Kinematics CORRECT, Optics INCORRECT (0% mastery despite 100% self-reported coverage!).
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-g'] },
      now: new Date(t0.getTime() + 30_000),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 42 },
      now: new Date(t0.getTime() + 45_000),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 60_000),
    });

    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'creator-1',
      now: new Date(t0.getTime() + 70_000),
    });
    await releaseEvaluationResult({
      evaluationId: evaluation.id,
      actor: 'creator-1',
      now: new Date(t0.getTime() + 80_000),
    });

    const syncResult = await syncReleasedEvaluationToLearningLoop('learner-1', {
      evaluationId: evaluation.id,
      instanceId: learnerPlan.id,
      now: new Date('2026-12-02T12:05:00.000Z'),
    });

    expect(syncResult.alreadySynced).toBe(false);
    expect(syncResult.updatedTopics).toHaveLength(2);
    expect(syncResult.createdErrorEntriesCount).toBe(1);
    expect(syncResult.createdErrorEntryIds).toHaveLength(1);
    expect(syncResult.stagedProposalIds).toHaveLength(1);

    const opticsMastery = syncResult.updatedTopics.find(
      (t) => t.topicKey === 'topic-optics',
    );
    const kinematicsMastery = syncResult.updatedTopics.find(
      (t) => t.topicKey === 'topic-kinematics',
    );
    expect(opticsMastery?.selfReportedCoveragePercent).toBe(100);
    expect(opticsMastery?.measuredAssessmentMasteryPercent).toBe(0);
    expect(opticsMastery?.examinationAccuracyPercent).toBe(0);
    expect(opticsMastery?.practiceAccuracyPercent).toBeNull();

    expect(kinematicsMastery?.selfReportedCoveragePercent).toBe(100);
    expect(kinematicsMastery?.measuredAssessmentMasteryPercent).toBe(100);
    expect(kinematicsMastery?.examinationAccuracyPercent).toBe(100);

    // Completing schedule items NEVER mutates measured mastery, AND staging proposals
    // NEVER silently mutates the learner's schedule until explicitly accepted!
    const planAfterSync = await getPersonalPlanInstance(
      learnerPlan.id,
      'learner-1',
    );
    expect(planAfterSync.items).toHaveLength(2);

    const proposals = await listAdaptivePlanningProposals(
      'learner-1',
      learnerPlan.id,
    );
    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.status).toBe('pending');
    expect(proposals[0]?.kind).toBe('weak_topic_recovery');
    expect(proposals[0]?.suggestedItem.topicId).toBe('topic-optics');

    const errorEntries = await listErrorNotebookEntries('learner-1');
    expect(errorEntries).toHaveLength(1);
    expect(errorEntries[0]?.category).toBe('calculation');
    expect(errorEntries[0]?.topicTag).toBe('topic-optics');

    // Idempotent replay produces zero duplicate errors, mastery increments, or proposals.
    const replay = await LearningLoopService.syncReleasedEvaluationToLearningLoop(
      'learner-1',
      {
        evaluationId: evaluation.id,
        instanceId: learnerPlan.id,
        now: new Date('2026-12-02T12:06:00.000Z'),
      },
    );
    expect(replay.alreadySynced).toBe(true);
    expect(replay.createdErrorEntriesCount).toBe(0);
    expect(replay.createdErrorEntryIds).toHaveLength(0);
    expect(replay.stagedProposalIds).toHaveLength(0);
    expect(await listErrorNotebookEntries('learner-1')).toHaveLength(1);
    expect(await listAdaptivePlanningProposals('learner-1')).toHaveLength(1);

    // Unified summary shows separate coverage (100%) vs measured mastery (50%) and gap (50%).
    const summary = await buildLearnerLearningLoopSummary('learner-1');
    expect(summary.activePlanCount).toBe(1);
    expect(summary.averageScheduleCoveragePercent).toBe(100);
    expect(summary.averageMeasuredMasteryPercent).toBe(50);
    expect(summary.masteryCoverageGapPercent).toBe(50);
    expect(summary.weakTopics.map((t) => t.topicKey)).toEqual(['topic-optics']);
    expect(summary.unresolvedErrorCount).toBe(1);
    expect(summary.errorCountsByCategory.calculation).toBe(1);
    expect(summary.pendingProposalCount).toBe(1);
    expect(summary.releasedEvaluationCount).toBe(1);
    expect(summary.linkedActivities[0]?.latestReleasedScorePercent).toBe(50);

    // Explicit acceptance of the pending proposal applies it to the personal schedule.
    const stagedProposalId = requireDefined(
      syncResult.stagedProposalIds[0],
      'stagedProposalId',
    );
    const review = await reviewPlanningProposal(
      stagedProposalId,
      'learner-1',
      'accept',
    );
    expect(review.proposal.status).toBe('accepted');
    expect(review.updatedInstance?.items).toHaveLength(3);

    const auditEvents = await auditRepo.listRecent(100);
    expect(
      auditEvents.some(
        (ev) =>
          ev.eventType === 'learning_loop.evaluation_synced' &&
          ev.targetResourceId === evaluation.id,
      ),
    ).toBe(true);
  });

  it('enforces cross-user ownerUserId isolation and fails closed on unconfigured FirestoreLearningLoopRepository', async () => {
    const { learnerPlan, kinematicsItem, paidTest, published } =
      await seedLearnerPlanAndPaidTest();

    await grantAccess('learner-2', 'test', paidTest.id, 'order-learner2');

    // learner-2 cannot link items in learner-1's personal plan instance.
    await expect(
      linkScheduleItemToAssessment('learner-2', {
        instanceId: learnerPlan.id,
        scheduleItemId: kinematicsItem.id,
        kind: 'practice',
        testId: paidTest.id,
        publishedSnapshotId: published.id,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError && err.code === 'NOT_FOUND',
    );

    // learner-2 cannot list links for learner-1's personal plan instance.
    await expect(
      listLinksForPlanInstance('learner-2', learnerPlan.id),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError && err.code === 'NOT_FOUND',
    );

    // Create and release an evaluation for learner-1; learner-2 must get NOT_FOUND when syncing.
    await grantAccess('learner-1', 'test', paidTest.id, 'order-learner1');
    const t0 = new Date('2026-12-02T14:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'practice',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 15_000),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 20_000),
    });
    const eval1 = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'creator-1',
      now: new Date(t0.getTime() + 30_000),
    });
    expect(eval1.releaseStatus).toBe('released');

    await expect(
      syncReleasedEvaluationToLearningLoop('learner-2', {
        evaluationId: eval1.id,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError && err.code === 'NOT_FOUND',
    );

    // Fail-closed Firestore repository when unconfigured.
    const firestoreRepo = new FirestoreLearningLoopRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.listLinksByOwner('learner-1'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError &&
        err.code === 'PERSISTENCE_NOT_CONFIGURED',
    );
    await expect(
      firestoreRepo.listTopicMasteryByOwner('learner-1'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LearningLoopRepositoryError &&
        err.code === 'PERSISTENCE_NOT_CONFIGURED',
    );
  });

  it('tracks practiceAccuracyPercent separately from examinationAccuracyPercent across multiple evaluations, supports assignment_ref links, and skips proposal staging when instanceId is omitted', async () => {
    const { learnerPlan, opticsItem, paidTest, published } =
      await seedLearnerPlanAndPaidTest();

    await grantAccess('learner-1', 'test', paidTest.id, 'order-multi-mode');

    // Assignment reference link without testId stays accessible without test entitlement check.
    const assignmentLink = await linkScheduleItemToAssessment('learner-1', {
      instanceId: learnerPlan.id,
      scheduleItemId: opticsItem.id,
      kind: 'assignment_ref',
      externalAssignmentRef: 'assign-physics-week1',
      titleSnapshot: 'Week 1 Optics Assignment',
    });
    expect(assignmentLink.testId).toBeNull();
    expect(assignmentLink.externalAssignmentRef).toBe('assign-physics-week1');

    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;

    // 1. Practice mode attempt: Optics CORRECT (100% practice), Kinematics WRONG (0% practice).
    const tPractice = new Date('2026-12-03T09:00:00.000Z');
    const practiceLobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'practice',
      now: tPractice,
    });
    await startAttemptFromLobby({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tPractice.getTime() + 15_000),
    });
    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-0'] }, // wrong
      now: new Date(tPractice.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 10 }, // correct
      now: new Date(tPractice.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tPractice.getTime() + 45_000),
    });
    const practiceEval = await evaluateSubmittedAttempt({
      attemptId: practiceLobby.id,
      actorUserId: 'creator-1',
      now: new Date(tPractice.getTime() + 55_000),
    });
    expect(practiceEval.releaseStatus).toBe('released');

    // Sync WITHOUT instanceId -> updates mastery & Error Notebook, stages 0 proposals.
    const practiceSync = await syncReleasedEvaluationToLearningLoop(
      'learner-1',
      {
        evaluationId: practiceEval.id,
        now: new Date(tPractice.getTime() + 60_000),
      },
    );
    expect(practiceSync.stagedProposalIds).toHaveLength(0);
    expect(practiceSync.createdErrorEntriesCount).toBe(1);

    // 2. Examination mode attempt: Optics WRONG (0% exam), Kinematics CORRECT (100% exam).
    const tExam = new Date('2026-12-03T11:00:00.000Z');
    const examLobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: tExam,
    });
    await startAttemptFromLobby({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tExam.getTime() + 15_000),
    });
    await saveAttemptAnswer({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-g'] }, // correct
      now: new Date(tExam.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 5 }, // wrong
      now: new Date(tExam.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tExam.getTime() + 45_000),
    });
    const examEval = await evaluateSubmittedAttempt({
      attemptId: examLobby.id,
      actorUserId: 'creator-1',
      now: new Date(tExam.getTime() + 55_000),
    });
    await releaseEvaluationResult({
      evaluationId: examEval.id,
      actor: 'creator-1',
      now: new Date(tExam.getTime() + 65_000),
    });

    await syncReleasedEvaluationToLearningLoop('learner-1', {
      evaluationId: examEval.id,
      now: new Date(tExam.getTime() + 70_000),
    });

    const summary = await buildLearnerLearningLoopSummary('learner-1');
    const optics = summary.topicMastery.find(
      (t) => t.topicKey === 'topic-optics',
    );
    const kinematics = summary.topicMastery.find(
      (t) => t.topicKey === 'topic-kinematics',
    );

    expect(optics?.assessedQuestionCount).toBe(2);
    expect(optics?.correctQuestionCount).toBe(1);
    expect(optics?.measuredAssessmentMasteryPercent).toBe(50);
    expect(optics?.practiceAccuracyPercent).toBe(100);
    expect(optics?.examinationAccuracyPercent).toBe(0);

    expect(kinematics?.assessedQuestionCount).toBe(2);
    expect(kinematics?.correctQuestionCount).toBe(1);
    expect(kinematics?.measuredAssessmentMasteryPercent).toBe(50);
    expect(kinematics?.practiceAccuracyPercent).toBe(0);
    expect(kinematics?.examinationAccuracyPercent).toBe(100);

    const linkedAssignment = summary.linkedActivities.find(
      (item) => item.link.id === assignmentLink.id,
    );
    expect(linkedAssignment?.entitlementAllowed).toBe(true);
    expect(linkedAssignment?.entitlementReason).toBe('ASSIGNMENT_REF_ALLOWED');
    expect(summary.pendingProposalCount).toBe(0);
  });
});

function createLearningLoopSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-learning-loop-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-learner-1';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-learner-1') {
        return {
          uid: 'learner-1',
          email: 'learner1@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (sessionCookie === 'cookie-learner-2') {
        return {
          uid: 'learner-2',
          email: 'learner2@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner Two',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
    },
    async revokeUserSessions() {},
  };
}

function buildAuthHeaders(cookie: string, withCsrf = false): HeadersInit {
  return {
    cookie: `${SESSION_COOKIE_NAME}=${cookie}`,
    ...(withCsrf
      ? {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        }
      : {}),
  };
}

describe('Phase 12 (P12-02): Learning Loop API Routes (/api/workspace/learning-loop/*) & /app/progress UI', () => {
  let accessRepo: MemoryAccessRepository;
  let plannerRepo: MemoryPlannerRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let learningLoopRepo: MemoryLearningLoopRepository;

  beforeEach(() => {
    accessRepo = new MemoryAccessRepository();
    plannerRepo = new MemoryPlannerRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    learningLoopRepo = new MemoryLearningLoopRepository();

    setSessionServiceForTesting(
      createSessionService(createLearningLoopSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setLearningLoopRepositoryForTesting(learningLoopRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setLearningLoopRepositoryForTesting(null);
  });

  async function seedApiFixture() {
    const sourcePlan = await createStudyPlanSource({
      id: 'plan-api-p12',
      ownerUserId: 'creator-1',
      title: 'Calculus & Mechanics Track',
      objective: 'Integrate schedules with released assessments',
      visibility: 'public_free',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 60,
      sourceItems: [
        {
          itemId: 'item-calc',
          title: 'Calculus Limits Drill',
          syllabusId: 'syl-math',
          subjectId: 'sub-calc',
          topicId: 'topic-limits',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
        },
        {
          itemId: 'item-deriv',
          title: 'Derivatives Checkpoint',
          syllabusId: 'syl-math',
          subjectId: 'sub-calc',
          topicId: 'topic-derivatives',
          scheduledDate: '2026-12-03',
          durationMinutes: 45,
        },
      ],
    });

    const learnerPlan = await adoptStudyPlan(sourcePlan.id, 'learner-1');
    const limitsItem = requireDefined(learnerPlan.items[0], 'limitsItem');
    const derivItem = requireDefined(learnerPlan.items[1], 'derivItem');

    await recordScheduleProgress(learnerPlan.id, 'learner-1', limitsItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 45,
    });
    await recordScheduleProgress(learnerPlan.id, 'learner-1', derivItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 45,
    });

    const bank = await createQuestionBank({
      id: 'bank-api-p12',
      scope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Calculus API Bank',
      syllabusId: 'syl-math',
      subjectId: 'sub-calc',
    });

    const qLimits = await createQuestionEntry({
      id: 'q-api-limits',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is lim_{x->0} sin(x)/x?',
      options: [
        { id: 'opt-1', label: 'A', text: '1', isCorrect: true },
        { id: 'opt-0', label: 'B', text: '0', isCorrect: false },
      ],
      explanationRichText: 'Standard trigonometric limit equals 1.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'easy',
      syllabusId: 'syl-math',
      subjectId: 'sub-calc',
      topicId: 'topic-limits',
      sourceAttribution: 'Calculus',
    });

    const qDeriv = await createQuestionEntry({
      id: 'q-api-deriv',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'numerical',
      stemRichText: 'Evaluate d/dx (x^3) at x = 2.',
      answerKeySummary: '12',
      explanationRichText: '3x^2 at x=2 equals 12.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
      syllabusId: 'syl-math',
      subjectId: 'sub-calc',
      topicId: 'topic-derivatives',
      sourceAttribution: 'Calculus',
    });

    const paidTest = await createTestDraft({
      id: 'test-api-paid',
      workspaceScope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Paid Calculus Benchmark',
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      timingMode: 'overall',
      overallDurationMinutes: 30,
      resultReleasePolicy: 'manual_after_review',
      sections: [
        {
          id: 'sec-calc',
          title: 'Calculus Core',
          order: 1,
          questionRefs: [
            { questionId: qLimits.id, bankId: bank.id, mandatory: true },
            { questionId: qDeriv.id, bankId: bank.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(paidTest.id, 'creator-1');

    return {
      sourcePlan,
      learnerPlan,
      limitsItem,
      derivItem,
      paidTest,
      published,
    };
  }

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 Zod validation, and 503 unconfigured persistence with Cache-Control: no-store', async () => {
    const unauthSummary = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary'),
    );
    expect(unauthSummary.status).toBe(401);
    expect(unauthSummary.headers.get('cache-control')).toBe('no-store');

    const unauthLinksGet = await linksGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links'),
    );
    expect(unauthLinksGet.status).toBe(401);
    expect(unauthLinksGet.headers.get('cache-control')).toBe('no-store');

    const unauthLinksPost = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({}),
      }),
    );
    expect(unauthLinksPost.status).toBe(401);

    const unauthSyncPost = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ evaluationId: 'ev-1' }),
      }),
    );
    expect(unauthSyncPost.status).toBe(401);

    // 403 CSRF missing header / bad origin
    const noCsrfLink = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-learner-1`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          instanceId: 'inst-1',
          scheduleItemId: 'item-1',
          kind: 'examination',
          testId: 'test-1',
        }),
      }),
    );
    expect(noCsrfLink.status).toBe(403);
    expect(noCsrfLink.headers.get('cache-control')).toBe('no-store');

    const badOriginSync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: {
          origin: 'https://malicious.example',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-learner-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ evaluationId: 'ev-1' }),
      }),
    );
    expect(badOriginSync.status).toBe(403);
    expect(badOriginSync.headers.get('cache-control')).toBe('no-store');

    // 400 Zod validation & invalid JSON
    const badJsonLink = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: '{invalid-json',
      }),
    );
    expect(badJsonLink.status).toBe(400);
    expect(badJsonLink.headers.get('cache-control')).toBe('no-store');

    const badZodLink = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: 'inst-1',
          scheduleItemId: 'item-1',
          kind: 'examination',
          // Missing required testId / publishedSnapshotId
        }),
      }),
    );
    expect(badZodLink.status).toBe(400);

    const badZodSync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({ evaluationId: '' }),
      }),
    );
    expect(badZodSync.status).toBe(400);

    // 503 unconfigured Firestore persistence
    setLearningLoopRepositoryForTesting(null);
    const unconfiguredLinks = await linksGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(unconfiguredLinks.status).toBe(503);
    expect(unconfiguredLinks.headers.get('cache-control')).toBe('no-store');

    const unconfiguredSummary = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(unconfiguredSummary.status).toBe(503);
    expect(unconfiguredSummary.headers.get('cache-control')).toBe('no-store');
  });

  it('enforces ADR-0009 non-transitivity (403), cross-user 404, 409 EVALUATION_NOT_RELEASED, idempotent replay, and dynamic entitlement revocation across API routes', async () => {
    const { sourcePlan, learnerPlan, limitsItem, paidTest, published } =
      await seedApiFixture();

    // Granting a study_plan entitlement MUST NOT authorize linking the paid test.
    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'study_plan',
      resourceId: sourcePlan.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'api-plan-only',
    });

    const unentitledLinkRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: limitsItem.id,
          kind: 'examination',
          testId: paidTest.id,
          publishedSnapshotId: published.id,
        }),
      }),
    );
    expect(unentitledLinkRes.status).toBe(403);
    expect(unentitledLinkRes.headers.get('cache-control')).toBe('no-store');

    // Cross-user GET /links?instanceId= returns non-leaking 404
    const foreignLinksRes = await linksGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/learning-loop/links?instanceId=${encodeURIComponent(learnerPlan.id)}`,
        { headers: buildAuthHeaders('cookie-learner-2') },
      ),
    );
    expect(foreignLinksRes.status).toBe(404);
    expect(foreignLinksRes.headers.get('cache-control')).toBe('no-store');

    // Grant explicit resourceType: "test" entitlement -> POST /links returns 201
    const testGrant = await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'api-test-explicit',
    });

    const createdLinkRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: limitsItem.id,
          kind: 'examination',
          testId: paidTest.id,
          publishedSnapshotId: published.id,
        }),
      }),
    );
    expect(createdLinkRes.status).toBe(201);
    expect(createdLinkRes.headers.get('cache-control')).toBe('no-store');
    const createdLinkBody = (await createdLinkRes.json()) as {
      link: { id: string; testId: string };
    };
    expect(createdLinkBody.link.testId).toBe(paidTest.id);

    const listLinksRes = await linksGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/learning-loop/links?instanceId=${encodeURIComponent(learnerPlan.id)}`,
        { headers: buildAuthHeaders('cookie-learner-1') },
      ),
    );
    expect(listLinksRes.status).toBe(200);
    const listLinksBody = (await listLinksRes.json()) as {
      links: Array<{ id: string }>;
    };
    expect(listLinksBody.links).toHaveLength(1);

    // Complete an attempt and create an UNRELEASED evaluation
    const t0 = new Date('2026-12-02T15:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 15_000),
    });
    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-1'] }, // correct
      now: new Date(t0.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 99 }, // wrong
      now: new Date(t0.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 45_000),
    });

    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'creator-1',
      now: new Date(t0.getTime() + 55_000),
    });
    expect(evaluation.releaseStatus).toBe('unreleased');

    // Syncing unreleased evaluation returns 409 EVALUATION_NOT_RELEASED
    const unreleasedSyncRes = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: evaluation.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(unreleasedSyncRes.status).toBe(409);
    expect(unreleasedSyncRes.headers.get('cache-control')).toBe('no-store');
    const unreleasedPayload = (await unreleasedSyncRes.json()) as {
      error: { code: string };
    };
    expect(unreleasedPayload.error.code).toBe('EVALUATION_NOT_RELEASED');

    // Release evaluation; verify learner-2 still gets non-leaking 404
    await releaseEvaluationResult({
      evaluationId: evaluation.id,
      actor: 'creator-1',
      now: new Date(t0.getTime() + 65_000),
    });

    const foreignSyncRes = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-2', true),
        body: JSON.stringify({ evaluationId: evaluation.id }),
      }),
    );
    expect(foreignSyncRes.status).toBe(404);

    // Owner sync succeeds (200) without silently mutating schedule items
    const syncRes = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: evaluation.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(syncRes.status).toBe(200);
    expect(syncRes.headers.get('cache-control')).toBe('no-store');
    const syncBody = (await syncRes.json()) as {
      outcome: {
        alreadySynced: boolean;
        createdErrorEntriesCount: number;
        stagedProposalIds: string[];
      };
    };
    expect(syncBody.outcome.alreadySynced).toBe(false);
    expect(syncBody.outcome.createdErrorEntriesCount).toBe(1);
    expect(syncBody.outcome.stagedProposalIds).toHaveLength(1);

    const planAfterSync = await getPersonalPlanInstance(
      learnerPlan.id,
      'learner-1',
    );
    expect(planAfterSync.items).toHaveLength(2);

    // Replay sync is idempotent (alreadySynced: true, 0 duplicates)
    const replayRes = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: evaluation.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(replayRes.status).toBe(200);
    const replayBody = (await replayRes.json()) as {
      outcome: {
        alreadySynced: boolean;
        createdErrorEntriesCount: number;
        stagedProposalIds: string[];
      };
    };
    expect(replayBody.outcome.alreadySynced).toBe(true);
    expect(replayBody.outcome.createdErrorEntriesCount).toBe(0);
    expect(replayBody.outcome.stagedProposalIds).toHaveLength(0);
    expect(await listErrorNotebookEntries('learner-1')).toHaveLength(1);
    expect(await listAdaptivePlanningProposals('learner-1')).toHaveLength(1);

    // GET /summary shows separate Coverage (100%) vs Mastery (50%) and entitlementAllowed: true
    const summaryBeforeRevokeRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(summaryBeforeRevokeRes.status).toBe(200);
    expect(summaryBeforeRevokeRes.headers.get('cache-control')).toBe('no-store');
    const summaryBefore = (await summaryBeforeRevokeRes.json()) as {
      summary: {
        averageScheduleCoveragePercent: number;
        averageMeasuredMasteryPercent: number;
        masteryCoverageGapPercent: number;
        linkedActivities: Array<{
          entitlementAllowed: boolean;
          entitlementReason: string;
        }>;
      };
    };
    expect(summaryBefore.summary.averageScheduleCoveragePercent).toBe(100);
    expect(summaryBefore.summary.averageMeasuredMasteryPercent).toBe(50);
    expect(summaryBefore.summary.masteryCoverageGapPercent).toBe(50);
    expect(summaryBefore.summary.linkedActivities[0]?.entitlementAllowed).toBe(
      true,
    );

    // Revoking explicit test entitlement immediately reflects entitlementAllowed: false
    await revokeEntitlementById(testGrant.id);

    const summaryAfterRevokeRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(summaryAfterRevokeRes.status).toBe(200);
    const summaryAfter = (await summaryAfterRevokeRes.json()) as {
      summary: {
        linkedActivities: Array<{
          entitlementAllowed: boolean;
          entitlementReason: string;
        }>;
      };
    };
    expect(summaryAfter.summary.linkedActivities[0]?.entitlementAllowed).toBe(
      false,
    );
    expect(summaryAfter.summary.linkedActivities[0]?.entitlementReason).toBe(
      'DENIED_REVOKED',
    );
  });

  it('wires /app/progress in AppShell, renders LearningProgressView across populated/empty/unconfigured states with zero #hex literals, and enforces zero @/server/ client imports', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/progress',
    );
    const progressItem = navItems.find((item) => item.href === '/app/progress');
    expect(progressItem).toBeDefined();
    expect(progressItem?.label).toBe('Progress & Loop');
    expect(progressItem?.active).toBe(true);

    // Client-bundle isolation check on new client files
    const viewSource = readFileSync(
      join(process.cwd(), 'src/components/workspace/LearningProgressView.tsx'),
      'utf8',
    );
    const typesSource = readFileSync(
      join(process.cwd(), 'src/components/workspace/learningLoopClientTypes.ts'),
      'utf8',
    );
    expect(viewSource).not.toContain('@/server/');
    expect(typesSource).not.toContain('@/server/');

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: {
            userId: 'learner-1',
            generatedAt: '2026-12-02T12:00:00.000Z',
            activePlanCount: 1,
            averageScheduleCoveragePercent: 100,
            averageMeasuredMasteryPercent: 50,
            masteryCoverageGapPercent: 50,
            linkedActivities: [
              {
                link: {
                  id: 'pal-1',
                  schemaVersion: 1,
                  workspaceScope: 'personal',
                  ownerUserId: 'learner-1',
                  instanceId: 'inst-1',
                  scheduleItemId: 'item-1',
                  kind: 'examination',
                  testId: 'test-1',
                  publishedSnapshotId: 'snap-1',
                  externalAssignmentRef: null,
                  titleSnapshot: 'Paid Calculus Benchmark',
                  createdAt: '2026-12-02T12:00:00.000Z',
                  updatedAt: '2026-12-02T12:00:00.000Z',
                },
                scheduleItemTitle: 'Calculus Limits Drill',
                scheduledDate: '2026-12-02',
                scheduleStatus: 'completed',
                entitlementAllowed: false,
                entitlementReason: 'DENIED_REVOKED',
                latestAttemptId: 'att-1',
                latestAttemptStatus: 'submitted',
                latestReleasedScorePercent: 50,
              },
            ],
            topicMastery: [
              {
                id: 'tm-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'learner-1',
                topicKey: 'topic-derivatives',
                syllabusId: 'syl-math',
                subjectId: 'sub-calc',
                selfReportedCoveragePercent: 100,
                measuredAssessmentMasteryPercent: 0,
                assessedQuestionCount: 1,
                correctQuestionCount: 0,
                practiceAccuracyPercent: null,
                examinationAccuracyPercent: 0,
                syncedEvaluationIds: ['ev-1'],
                lastAssessedAt: '2026-12-02T12:00:00.000Z',
                updatedAt: '2026-12-02T12:00:00.000Z',
              },
            ],
            weakTopics: [
              {
                id: 'tm-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'learner-1',
                topicKey: 'topic-derivatives',
                syllabusId: 'syl-math',
                subjectId: 'sub-calc',
                selfReportedCoveragePercent: 100,
                measuredAssessmentMasteryPercent: 0,
                assessedQuestionCount: 1,
                correctQuestionCount: 0,
                practiceAccuracyPercent: null,
                examinationAccuracyPercent: 0,
                syncedEvaluationIds: ['ev-1'],
                lastAssessedAt: '2026-12-02T12:00:00.000Z',
                updatedAt: '2026-12-02T12:00:00.000Z',
              },
            ],
            unresolvedErrorCount: 1,
            errorCountsByCategory: {
              conceptual: 0,
              factual: 0,
              recall: 0,
              application: 0,
              calculation: 1,
              carelessness: 0,
              time_management: 0,
            },
            pendingProposalCount: 1,
            releasedEvaluationCount: 1,
          },
          initialPlanInstances: [
            {
              id: 'inst-1',
              title: 'Calculus & Mechanics Track',
              startDate: '2026-12-01',
              endDate: '2026-12-31',
              items: [
                {
                  id: 'item-1',
                  title: 'Calculus Limits Drill',
                  topicId: 'topic-limits',
                  scheduledDate: '2026-12-02',
                  status: 'completed',
                },
              ],
            },
          ],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(populatedHtml).toContain('Unified Progress &amp; Learning Loop');
    expect(populatedHtml).toContain('SELF-REPORTED SCHEDULE COVERAGE');
    expect(populatedHtml).toContain('MEASURED ASSESSMENT MASTERY');
    expect(populatedHtml).toContain('Coverage–Mastery Gap: +50%');
    expect(populatedHtml).toContain('/app/planner');
    expect(populatedHtml).toContain('/app/exams');
    expect(populatedHtml).toContain('/app/results');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyLinksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: null,
          initialPlanInstances: [],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialPersistenceAvailable: true,
          initialActiveTab: 'links',
        }),
      ),
    );
    expect(emptyLinksHtml).toContain('Adopt or create a personal study plan first');
    expect(emptyLinksHtml).toContain('No schedule items linked to assessments yet');

    const emptyMasteryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: null,
          initialPlanInstances: [],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialPersistenceAvailable: true,
          initialActiveTab: 'mastery',
        }),
      ),
    );
    expect(emptyMasteryHtml).toContain(
      'No released evaluations available to synchronize yet',
    );
    expect(emptyMasteryHtml).toContain(
      'Synchronize a released evaluation to build measured topic mastery',
    );

    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: null,
          initialPlanInstances: [],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialPersistenceAvailable: false,
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Learning Loop persistence is not configured in this environment',
    );
  });
});

describe('Phase 12 (P12-03): Planner–Assessment Integration Resilience & Recovery Tests', () => {
  let accessRepo: MemoryAccessRepository;
  let plannerRepo: MemoryPlannerRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let learningLoopRepo: MemoryLearningLoopRepository;

  beforeEach(() => {
    accessRepo = new MemoryAccessRepository();
    plannerRepo = new MemoryPlannerRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    learningLoopRepo = new MemoryLearningLoopRepository();

    setSessionServiceForTesting(
      createSessionService(createLearningLoopSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setLearningLoopRepositoryForTesting(learningLoopRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setLearningLoopRepositoryForTesting(null);
  });

  async function seedResilienceFixture() {
    const sourcePlan = await createStudyPlanSource({
      id: 'plan-res-p12',
      ownerUserId: 'creator-1',
      title: 'Organic Chemistry Mastery Plan',
      objective: 'Verify learning loop resilience end-to-end',
      visibility: 'public_free',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 60,
      sourceItems: [
        {
          itemId: 'item-alkanes',
          title: 'Alkanes Reactions Drill',
          syllabusId: 'syl-chem',
          subjectId: 'sub-org',
          topicId: 'topic-alkanes',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
        },
        {
          itemId: 'item-stereo',
          title: 'Stereochemistry Review',
          syllabusId: 'syl-chem',
          subjectId: 'sub-org',
          topicId: 'topic-stereochemistry',
          scheduledDate: '2026-12-03',
          durationMinutes: 45,
        },
      ],
    });

    const learnerPlan = await adoptStudyPlan(sourcePlan.id, 'learner-1');
    const alkanesItem = requireDefined(learnerPlan.items[0], 'alkanesItem');
    const stereoItem = requireDefined(learnerPlan.items[1], 'stereoItem');

    await recordScheduleProgress(learnerPlan.id, 'learner-1', alkanesItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 45,
    });
    await recordScheduleProgress(learnerPlan.id, 'learner-1', stereoItem.id, {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 45,
    });

    const bank = await createQuestionBank({
      id: 'bank-res-p12',
      scope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Chemistry Resilience Bank',
      syllabusId: 'syl-chem',
      subjectId: 'sub-org',
    });

    const qAlkanes = await createQuestionEntry({
      id: 'q-res-alkanes',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the general formula for acyclic alkanes?',
      options: [
        { id: 'opt-a', label: 'A', text: 'CnH2n+2', isCorrect: true },
        { id: 'opt-b', label: 'B', text: 'CnH2n', isCorrect: false },
      ],
      explanationRichText: 'Saturated acyclic alkanes follow CnH2n+2.',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      syllabusId: 'syl-chem',
      subjectId: 'sub-org',
      topicId: 'topic-alkanes',
      sourceAttribution: 'Organic Chemistry',
    });

    const qStereo = await createQuestionEntry({
      id: 'q-res-stereo',
      bankId: bank.id,
      ownerUserId: 'creator-1',
      questionType: 'numerical',
      stemRichText: 'How many stereoisomers exist for 2,3-dichlorobutane (including meso)?',
      answerKeySummary: '3',
      explanationRichText: 'A pair of enantiomers plus one meso compound equals 3.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
      syllabusId: 'syl-chem',
      subjectId: 'sub-org',
      topicId: 'topic-stereochemistry',
      sourceAttribution: 'Organic Chemistry',
    });

    const paidTest = await createTestDraft({
      id: 'test-res-paid',
      workspaceScope: 'personal',
      ownerUserId: 'creator-1',
      title: 'Paid Organic Chemistry Checkpoint',
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      timingMode: 'overall',
      overallDurationMinutes: 30,
      resultReleasePolicy: 'manual_after_review',
      sections: [
        {
          id: 'sec-org',
          title: 'Organic Core',
          order: 1,
          questionRefs: [
            { questionId: qAlkanes.id, bankId: bank.id, mandatory: true },
            { questionId: qStereo.id, bankId: bank.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(paidTest.id, 'creator-1');

    return {
      sourcePlan,
      learnerPlan,
      alkanesItem,
      stereoItem,
      paidTest,
      published,
    };
  }

  it('enforces ADR-0009 entitlement non-transitivity even for matching resourceId study_plan grants and dynamically reflects revocation via API', async () => {
    const { sourcePlan, learnerPlan, alkanesItem, paidTest, published } =
      await seedResilienceFixture();

    // Grant study_plan access on BOTH the study plan ID and the exact paidTest.id.
    // ADR-0009 strict resourceType non-transitivity MUST still deny test linking with 403.
    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'study_plan',
      resourceId: sourcePlan.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'res-plan-grant-1',
    });
    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'study_plan',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'res-plan-grant-same-id',
    });

    const deniedRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: alkanesItem.id,
          kind: 'examination',
          testId: paidTest.id,
          publishedSnapshotId: published.id,
        }),
      }),
    );
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.headers.get('cache-control')).toBe('no-store');

    // Explicit resourceType: "test" grant unlocks 201 creation and entitled summary.
    const testGrant = await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'res-test-grant-1',
    });

    const allowedRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: alkanesItem.id,
          kind: 'examination',
          testId: paidTest.id,
          publishedSnapshotId: published.id,
        }),
      }),
    );
    expect(allowedRes.status).toBe(201);
    expect(allowedRes.headers.get('cache-control')).toBe('no-store');

    const beforeRevokeRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(beforeRevokeRes.status).toBe(200);
    const beforeRevoke = (await beforeRevokeRes.json()) as {
      summary: {
        linkedActivities: Array<{
          entitlementAllowed: boolean;
          entitlementReason: string;
        }>;
      };
    };
    expect(beforeRevoke.summary.linkedActivities[0]?.entitlementAllowed).toBe(
      true,
    );
    expect(beforeRevoke.summary.linkedActivities[0]?.entitlementReason).toBe(
      'GRANTED_ENTITLEMENT',
    );

    // Revoke the test grant -> GET /summary dynamically re-checks and flags entitlementAllowed: false.
    await revokeEntitlementById(testGrant.id);

    const afterRevokeRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(afterRevokeRes.status).toBe(200);
    expect(afterRevokeRes.headers.get('cache-control')).toBe('no-store');
    const afterRevoke = (await afterRevokeRes.json()) as {
      summary: {
        linkedActivities: Array<{
          entitlementAllowed: boolean;
          entitlementReason: string;
        }>;
      };
    };
    expect(afterRevoke.summary.linkedActivities[0]?.entitlementAllowed).toBe(
      false,
    );
    expect(afterRevoke.summary.linkedActivities[0]?.entitlementReason).toBe(
      'DENIED_REVOKED',
    );
  });

  it('guarantees zero pre-release leakage across /sync and /summary, non-leaking 404 for unknown/foreign IDs, and 503 fail-closed persistence on mutation routes', async () => {
    const { learnerPlan, alkanesItem, paidTest, published } =
      await seedResilienceFixture();

    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'res-prerelease-grant',
    });

    await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: alkanesItem.id,
          kind: 'examination',
          testId: paidTest.id,
          publishedSnapshotId: published.id,
        }),
      }),
    );

    const t0 = new Date('2026-12-03T10:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 15_000),
    });
    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-b'] },
      now: new Date(t0.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 99 },
      now: new Date(t0.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date(t0.getTime() + 45_000),
    });

    const unreleasedEval = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'creator-1',
      now: new Date(t0.getTime() + 55_000),
    });
    expect(unreleasedEval.releaseStatus).toBe('unreleased');

    // 409 EVALUATION_NOT_RELEASED with zero side-effects
    const unreleasedSync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: unreleasedEval.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(unreleasedSync.status).toBe(409);
    expect(unreleasedSync.headers.get('cache-control')).toBe('no-store');
    expect(await listTopicMasteryForUser('learner-1')).toHaveLength(0);
    expect(await listErrorNotebookEntries('learner-1')).toHaveLength(0);
    expect(await listAdaptivePlanningProposals('learner-1')).toHaveLength(0);

    // GET /summary never leaks unreleased exam score or count
    const summaryRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(summaryRes.status).toBe(200);
    const summaryBody = (await summaryRes.json()) as {
      summary: {
        releasedEvaluationCount: number;
        averageMeasuredMasteryPercent: number;
        linkedActivities: Array<{
          latestAttemptStatus: string | null;
          latestReleasedScorePercent: number | null;
        }>;
      };
    };
    expect(summaryBody.summary.releasedEvaluationCount).toBe(0);
    expect(summaryBody.summary.averageMeasuredMasteryPercent).toBe(0);
    expect(summaryBody.summary.linkedActivities[0]?.latestAttemptStatus).toBe(
      'submitted',
    );
    expect(
      summaryBody.summary.linkedActivities[0]?.latestReleasedScorePercent,
    ).toBeNull();

    // Non-leaking 404 matrix: unknown scheduleItemId, foreign instanceId, unknown evaluationId
    const unknownItemRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: 'item-does-not-exist',
          kind: 'assignment_ref',
          externalAssignmentRef: 'assign-ref-1',
        }),
      }),
    );
    expect(unknownItemRes.status).toBe(404);
    expect(unknownItemRes.headers.get('cache-control')).toBe('no-store');

    const foreignLinkCreateRes = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-2', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: alkanesItem.id,
          kind: 'assignment_ref',
          externalAssignmentRef: 'assign-ref-foreign',
        }),
      }),
    );
    expect(foreignLinkCreateRes.status).toBe(404);

    const unknownEvalSyncRes = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: 'eval-does-not-exist',
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(unknownEvalSyncRes.status).toBe(404);
    expect(unknownEvalSyncRes.headers.get('cache-control')).toBe('no-store');

    // Release evaluation so POST /sync reaches FirestoreLearningLoopRepository when unconfigured
    await releaseEvaluationResult({
      evaluationId: unreleasedEval.id,
      actor: 'creator-1',
      now: new Date(t0.getTime() + 65_000),
    });

    // 503 unconfigured Firestore persistence on POST /links and POST /sync
    setLearningLoopRepositoryForTesting(null);
    const unconfiguredLinkPost = await linksPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/links', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          instanceId: learnerPlan.id,
          scheduleItemId: alkanesItem.id,
          kind: 'assignment_ref',
          externalAssignmentRef: 'assign-ref-503',
        }),
      }),
    );
    expect(unconfiguredLinkPost.status).toBe(503);
    expect(unconfiguredLinkPost.headers.get('cache-control')).toBe('no-store');

    const unconfiguredSyncPost = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({ evaluationId: unreleasedEval.id }),
      }),
    );
    expect(unconfiguredSyncPost.status).toBe(503);
    expect(unconfiguredSyncPost.headers.get('cache-control')).toBe('no-store');
  });

  it('maintains idempotent sync across replays, separates practice vs examination accuracy, and never mutates PersonalPlanInstance.items directly via API', async () => {
    const { learnerPlan, paidTest, published } = await seedResilienceFixture();

    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'creator-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'res-multi-sync-grant',
    });

    const sec1 = requireDefined(published.sections[0], 'sec1');
    const q1Snap = requireDefined(sec1.questions[0], 'q1Snap').snapshot;
    const q2Snap = requireDefined(sec1.questions[1], 'q2Snap').snapshot;

    // 1. Examination attempt: Alkanes CORRECT, Stereochemistry WRONG -> released
    const tExam = new Date('2026-12-04T09:00:00.000Z');
    const examLobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: tExam,
    });
    await startAttemptFromLobby({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tExam.getTime() + 15_000),
    });
    await saveAttemptAnswer({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-a'] },
      now: new Date(tExam.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 4 },
      now: new Date(tExam.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: examLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tExam.getTime() + 45_000),
    });
    const examEval = await evaluateSubmittedAttempt({
      attemptId: examLobby.id,
      actorUserId: 'creator-1',
      now: new Date(tExam.getTime() + 55_000),
    });
    await releaseEvaluationResult({
      evaluationId: examEval.id,
      actor: 'creator-1',
      now: new Date(tExam.getTime() + 65_000),
    });

    const planSnapshotBefore = JSON.stringify(
      (await getPersonalPlanInstance(learnerPlan.id, 'learner-1')).items,
    );

    const firstSync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: examEval.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(firstSync.status).toBe(200);
    const firstSyncBody = (await firstSync.json()) as {
      outcome: {
        alreadySynced: boolean;
        createdErrorEntriesCount: number;
        stagedProposalIds: string[];
      };
    };
    expect(firstSyncBody.outcome.alreadySynced).toBe(false);
    expect(firstSyncBody.outcome.createdErrorEntriesCount).toBe(1);
    expect(firstSyncBody.outcome.stagedProposalIds).toHaveLength(1);

    // PersonalPlanInstance.items MUST be byte-for-byte unchanged until explicit proposal acceptance
    const planSnapshotAfter = JSON.stringify(
      (await getPersonalPlanInstance(learnerPlan.id, 'learner-1')).items,
    );
    expect(planSnapshotAfter).toBe(planSnapshotBefore);

    // Replay returns alreadySynced: true and creates 0 duplicates
    const replaySync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({
          evaluationId: examEval.id,
          instanceId: learnerPlan.id,
        }),
      }),
    );
    expect(replaySync.status).toBe(200);
    const replaySyncBody = (await replaySync.json()) as {
      outcome: {
        alreadySynced: boolean;
        createdErrorEntriesCount: number;
        stagedProposalIds: string[];
      };
    };
    expect(replaySyncBody.outcome.alreadySynced).toBe(true);
    expect(replaySyncBody.outcome.createdErrorEntriesCount).toBe(0);
    expect(replaySyncBody.outcome.stagedProposalIds).toHaveLength(0);
    expect(await listErrorNotebookEntries('learner-1')).toHaveLength(1);
    expect(await listAdaptivePlanningProposals('learner-1')).toHaveLength(1);

    // 2. Practice attempt: Stereochemistry CORRECT, Alkanes WRONG -> sync without instanceId
    const tPractice = new Date('2026-12-04T11:00:00.000Z');
    const practiceLobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'practice',
      now: tPractice,
    });
    await startAttemptFromLobby({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tPractice.getTime() + 15_000),
    });
    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q1Snap.snapshotId,
      value: { selectedOptionIds: ['opt-b'] },
      now: new Date(tPractice.getTime() + 25_000),
    });
    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      sectionId: sec1.id,
      questionSnapshotId: q2Snap.snapshotId,
      value: { numericAnswer: 3 },
      now: new Date(tPractice.getTime() + 35_000),
    });
    await submitAttemptIdempotent({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-1',
      now: new Date(tPractice.getTime() + 45_000),
    });
    const practiceEval = await evaluateSubmittedAttempt({
      attemptId: practiceLobby.id,
      actorUserId: 'creator-1',
      now: new Date(tPractice.getTime() + 55_000),
    });
    expect(practiceEval.releaseStatus).toBe('released');

    const secondSync = await syncPost(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/sync', {
        method: 'POST',
        headers: buildAuthHeaders('cookie-learner-1', true),
        body: JSON.stringify({ evaluationId: practiceEval.id }),
      }),
    );
    expect(secondSync.status).toBe(200);

    const summaryRes = await summaryGet(
      new NextRequest('http://localhost:3000/api/workspace/learning-loop/summary', {
        headers: buildAuthHeaders('cookie-learner-1'),
      }),
    );
    expect(summaryRes.status).toBe(200);
    const { summary } = (await summaryRes.json()) as {
      summary: {
        averageScheduleCoveragePercent: number;
        averageMeasuredMasteryPercent: number;
        masteryCoverageGapPercent: number;
        topicMastery: Array<{
          topicKey: string;
          selfReportedCoveragePercent: number;
          measuredAssessmentMasteryPercent: number;
          practiceAccuracyPercent: number | null;
          examinationAccuracyPercent: number | null;
        }>;
      };
    };

    expect(summary.averageScheduleCoveragePercent).toBe(100);
    expect(summary.averageMeasuredMasteryPercent).toBe(50);
    expect(summary.masteryCoverageGapPercent).toBe(50);

    const stereo = summary.topicMastery.find(
      (t) => t.topicKey === 'topic-stereochemistry',
    );
    expect(stereo?.selfReportedCoveragePercent).toBe(100);
    expect(stereo?.measuredAssessmentMasteryPercent).toBe(50);
    expect(stereo?.practiceAccuracyPercent).toBe(100);
    expect(stereo?.examinationAccuracyPercent).toBe(0);
    expect(
      JSON.stringify(
        (await getPersonalPlanInstance(learnerPlan.id, 'learner-1')).items,
      ),
    ).toBe(planSnapshotBefore);
  });

  it('renders LearningProgressView resiliently across populated overview, entitlement-revoked links with preserved draft error alerts, filtered-empty topics, zero-data empty states, and load-error recovery with zero #hex or @/server/ leaks', () => {
    const viewSource = readFileSync(
      join(process.cwd(), 'src/components/workspace/LearningProgressView.tsx'),
      'utf8',
    );
    const typesSource = readFileSync(
      join(process.cwd(), 'src/components/workspace/learningLoopClientTypes.ts'),
      'utf8',
    );
    expect(viewSource).not.toContain('@/server/');
    expect(typesSource).not.toContain('@/server/');

    const populatedSummary = {
      userId: 'learner-1',
      generatedAt: '2026-12-04T12:00:00.000Z',
      activePlanCount: 1,
      averageScheduleCoveragePercent: 100,
      averageMeasuredMasteryPercent: 40,
      masteryCoverageGapPercent: 60,
      linkedActivities: [
        {
          link: {
            id: 'pal-revoked',
            schemaVersion: 1 as const,
            workspaceScope: 'personal' as const,
            ownerUserId: 'learner-1',
            instanceId: 'inst-chem',
            scheduleItemId: 'item-alkanes',
            kind: 'examination' as const,
            testId: 'test-res-paid',
            publishedSnapshotId: 'snap-res-1',
            externalAssignmentRef: null,
            titleSnapshot: 'Paid Organic Chemistry Checkpoint',
            createdAt: '2026-12-04T10:00:00.000Z',
            updatedAt: '2026-12-04T10:00:00.000Z',
          },
          scheduleItemTitle: 'Alkanes Reactions Drill',
          scheduledDate: '2026-12-02',
          scheduleStatus: 'completed' as const,
          entitlementAllowed: false,
          entitlementReason: 'DENIED_REVOKED',
          latestAttemptId: 'att-1',
          latestAttemptStatus: 'submitted' as const,
          latestReleasedScorePercent: null,
        },
      ],
      topicMastery: [
        {
          id: 'tm-stereo',
          schemaVersion: 1 as const,
          workspaceScope: 'personal' as const,
          ownerUserId: 'learner-1',
          topicKey: 'topic-stereochemistry',
          syllabusId: 'syl-chem',
          subjectId: 'sub-org',
          selfReportedCoveragePercent: 100,
          measuredAssessmentMasteryPercent: 40,
          assessedQuestionCount: 5,
          correctQuestionCount: 2,
          practiceAccuracyPercent: 50,
          examinationAccuracyPercent: 30,
          syncedEvaluationIds: ['ev-1'],
          lastAssessedAt: '2026-12-04T12:00:00.000Z',
          updatedAt: '2026-12-04T12:00:00.000Z',
        },
      ],
      weakTopics: [
        {
          id: 'tm-stereo',
          schemaVersion: 1 as const,
          workspaceScope: 'personal' as const,
          ownerUserId: 'learner-1',
          topicKey: 'topic-stereochemistry',
          syllabusId: 'syl-chem',
          subjectId: 'sub-org',
          selfReportedCoveragePercent: 100,
          measuredAssessmentMasteryPercent: 40,
          assessedQuestionCount: 5,
          correctQuestionCount: 2,
          practiceAccuracyPercent: 50,
          examinationAccuracyPercent: 30,
          syncedEvaluationIds: ['ev-1'],
          lastAssessedAt: '2026-12-04T12:00:00.000Z',
          updatedAt: '2026-12-04T12:00:00.000Z',
        },
      ],
      unresolvedErrorCount: 3,
      errorCountsByCategory: {
        conceptual: 2,
        factual: 0,
        recall: 0,
        application: 0,
        calculation: 1,
        carelessness: 0,
        time_management: 0,
      },
      pendingProposalCount: 1,
      releasedEvaluationCount: 1,
    };

    const planPickers = [
      {
        id: 'inst-chem',
        title: 'Organic Chemistry Mastery Plan',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        items: [
          {
            id: 'item-alkanes',
            title: 'Alkanes Reactions Drill',
            topicId: 'topic-alkanes',
            scheduledDate: '2026-12-02',
            status: 'completed' as const,
          },
        ],
      },
    ];

    // 1. Overview tab: non-colour badges, weak-topic cue, approval-gated cue, and inline refresh error preserving data
    const overviewHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: populatedSummary,
          initialPlanInstances: planPickers,
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialActiveTab: 'overview',
          initialError: 'Temporary network timeout while refreshing summary.',
        }),
      ),
    );
    expect(overviewHtml).toContain('Self-Reported');
    expect(overviewHtml).toContain('Released Assessments');
    expect(overviewHtml).toContain('1 Weak Topic(s) (&lt; 70%)');
    expect(overviewHtml).toContain('Approval-Gated');
    expect(overviewHtml).toContain(
      'Temporary network timeout while refreshing summary.',
    );
    expect(overviewHtml).toContain('Retry');
    expect(overviewHtml).toContain('Dismiss');
    expect(overviewHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Links tab: revoked entitlement badge + retryable/dismissible linkError preserving titleSnapshot draft
    const linksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: populatedSummary,
          initialPlanInstances: planPickers,
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialActiveTab: 'links',
          initialLinkError: 'Direct test entitlement required (ADR-0009).',
          initialTitleSnapshot: 'Preserved Draft Checkpoint Title',
        }),
      ),
    );
    expect(linksHtml).toContain('Entitlement Required');
    expect(linksHtml).toContain('DENIED_REVOKED');
    expect(linksHtml).toContain('Direct test entitlement required (ADR-0009).');
    expect(linksHtml).toContain('Preserved Draft Checkpoint Title');
    expect(linksHtml).toContain('Pending release / none');
    expect(linksHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Mastery tab: filtered-empty state with "Reset filters" + retryable/dismissible syncError
    const filteredMasteryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: populatedSummary,
          initialPlanInstances: planPickers,
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialActiveTab: 'mastery',
          initialTopicQuery: 'quantum-chromodynamics',
          initialWeakOnly: true,
          initialSyncError: 'Evaluation is not released yet (409).',
        }),
      ),
    );
    expect(filteredMasteryHtml).toContain('No topics match your current filter');
    expect(filteredMasteryHtml).toContain('Reset filters');
    expect(filteredMasteryHtml).toContain(
      'Evaluation is not released yet (409).',
    );
    expect(filteredMasteryHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 4. Zero-data overview empty state + null-summary load error recovery
    const zeroDataOverviewHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: null,
          initialPlanInstances: [],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialActiveTab: 'overview',
        }),
      ),
    );
    expect(zeroDataOverviewHtml).toContain(
      'No active plans, linked assessments, or released evaluations yet',
    );
    expect(zeroDataOverviewHtml).toContain('/app/planner');
    expect(zeroDataOverviewHtml).toContain('/app/exams');
    expect(zeroDataOverviewHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const fatalLoadErrorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearningProgressView, {
          userId: 'learner-1',
          initialSummary: null,
          initialPlanInstances: [],
          initialAccessibleTests: [],
          initialReleasedEvaluations: [],
          initialError: 'Service temporarily unavailable.',
        }),
      ),
    );
    expect(fatalLoadErrorHtml).toContain(
      'Unable to load your unified learning loop dashboard',
    );
    expect(fatalLoadErrorHtml).toContain('Retry loading');
    expect(fatalLoadErrorHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
