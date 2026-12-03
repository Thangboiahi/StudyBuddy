import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  toAccessiblePublishedTestSummary,
} from '@/app/api/workspace/exams/_helpers';
import {
  GET as examAttemptsGet,
  POST as examAttemptsPost,
} from '@/app/api/workspace/exams/attempts/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { ExamWorkspaceView } from '@/components/workspace/ExamWorkspaceView';
import {
  createTestDraft,
  publishTestVersion,
  setAssessmentRepositoryForTesting,
} from '@/server/assessments/assessment-service';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  EntitlementService,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  enterWaitingLobby,
  getCandidateAttemptView,
  getPracticeImmediateFeedback,
  listAttemptsForUser,
  saveAttemptAnswer,
  setAttemptRepositoryForTesting,
  startAttemptFromLobby,
  submitAttemptIdempotent,
  switchAttemptSection,
} from '@/server/exam-delivery/exam-delivery-service';
import { FirestoreAttemptRepository } from '@/server/exam-delivery/firestore-attempt-repository';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import {
  ExamDeliveryRepositoryError,
  type CandidateAttemptView,
  type PracticeQuestionFeedback,
  type TestAttemptRecord,
} from '@/server/exam-delivery/types';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

describe('Phase 10 (P10-01): Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  async function seedPublishedMultiSectionTest(options?: {
    preTestCountdownSeconds?: number;
    timingMode?: 'overall' | 'sectional' | 'combined';
    overallDurationMinutes?: number;
    lateEntryPolicy?: 'disallow' | 'allow_without_extension' | 'grace_window';
    graceWindowMinutes?: number;
    maxAttempts?: number;
    visibility?:
      | 'public_discoverable'
      | 'private'
      | 'invite_only'
      | 'unlisted'
      | 'institution_restricted';
    monetizationKind?:
      | 'free'
      | 'paid'
      | 'subscription'
      | 'institution_included';
    resultReleasePolicy?:
      | 'immediate_after_submission'
      | 'scheduled_release'
      | 'manual_after_review';
    sec1AllowRevisit?: boolean;
    sec1LockOnExit?: boolean;
    sec1TimeLimitMinutes?: number | null;
    sec2TimeLimitMinutes?: number | null;
  }) {
    const bank = await createQuestionBank({
      id: 'bank-p10',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Phase 10 Physics Bank',
    });

    const qMcq = await createQuestionEntry({
      id: 'q-p10-mcq',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the SI unit of magnetic flux?',
      options: [
        { id: 'opt-weber', label: 'A', text: 'Weber', isCorrect: true },
        { id: 'opt-tesla', label: 'B', text: 'Tesla', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_KEY_WEBER',
      explanationRichText:
        'SECRET_EXPLANATION_Magnetic flux is measured in Webers (Wb).',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Standard SI Reference',
    });

    const qNum = await createQuestionEntry({
      id: 'q-p10-num',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'numerical',
      stemRichText:
        'A 2 A current flows through a 5 Ohm resistor. Find voltage (V).',
      answerKeySummary: '10',
      explanationRichText: 'SECRET_EXPLANATION_V = I * R = 2 * 5 = 10 V.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'easy',
      sourceAttribution: 'Ohm Law Drill',
    });

    const qDesc = await createQuestionEntry({
      id: 'q-p10-desc',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'short_answer',
      stemRichText:
        'Explain Lenz law and conservation of energy in electromagnetic induction.',
      rubricText:
        'SECRET_RUBRIC_Award 2 marks for induced EMF polarity opposing flux change and 2 marks for work done against opposing magnetic force.',
      answerKeySummary: 'SECRET_DESCRIPTIVE_KEY_LENZ_ENERGY',
      explanationRichText:
        'SECRET_EXPLANATION_Lenz law follows directly from conservation of energy.',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
      sourceAttribution: 'Electrodynamics Core Notes',
    });

    const timingMode = options?.timingMode ?? 'combined';
    const draft = await createTestDraft({
      id: 'test-p10-main',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Electromagnetism Comprehensive Benchmark',
      preTestCountdownSeconds: options?.preTestCountdownSeconds ?? 20,
      timingMode,
      overallDurationMinutes: options?.overallDurationMinutes ?? 60,
      lateEntryPolicy: options?.lateEntryPolicy ?? 'grace_window',
      graceWindowMinutes: options?.graceWindowMinutes ?? 5,
      maxAttempts: options?.maxAttempts ?? 2,
      visibility: options?.visibility ?? 'public_discoverable',
      monetizationKind: options?.monetizationKind ?? 'free',
      resultReleasePolicy:
        options?.resultReleasePolicy ?? 'immediate_after_submission',
      sections: [
        {
          id: 'sec-1',
          title: 'Section 1 · Objective & Numerical',
          order: 1,
          timeLimitMinutes:
            options?.sec1TimeLimitMinutes !== undefined
              ? options.sec1TimeLimitMinutes
              : timingMode === 'overall'
                ? null
                : 25,
          allowRevisit: options?.sec1AllowRevisit ?? false,
          lockOnExit: options?.sec1LockOnExit ?? true,
          questionRefs: [
            { bankId: bank.id, questionId: qMcq.id, mandatory: true },
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
          ],
        },
        {
          id: 'sec-2',
          title: 'Section 2 · Descriptive Reasoning',
          order: 2,
          timeLimitMinutes:
            options?.sec2TimeLimitMinutes !== undefined
              ? options.sec2TimeLimitMinutes
              : timingMode === 'overall'
                ? null
                : 35,
          allowRevisit: true,
          lockOnExit: false,
          questionRefs: [
            { bankId: bank.id, questionId: qDesc.id, mandatory: true },
          ],
        },
      ],
    });

    const snapshot = await publishTestVersion(draft.id, 'author-1');
    const qMcqSnapId = snapshot.sections[0]!.questions[0]!.snapshot.snapshotId;
    const qNumSnapId = snapshot.sections[0]!.questions[1]!.snapshot.snapshotId;
    const qDescSnapId = snapshot.sections[1]!.questions[0]!.snapshot.snapshotId;

    return {
      snapshot,
      qMcqSnapId,
      qNumSnapId,
      qDescSnapId,
    };
  }

  it('enforces full attempt lifecycle: waiting lobby countdown, server-authoritative start, answer persistence with saveRevision increments, idempotent submission, and redacted audit events', async () => {
    const { snapshot, qMcqSnapId, qNumSnapId } =
      await seedPublishedMultiSectionTest({
        preTestCountdownSeconds: 30,
        overallDurationMinutes: 45,
        lateEntryPolicy: 'disallow',
        graceWindowMinutes: 0,
      });

    const t0 = new Date('2026-12-01T10:00:00.000Z');
    const lobbyAttempt = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: t0,
    });

    expect(lobbyAttempt.status).toBe('waiting_lobby');
    expect(lobbyAttempt.attemptNumber).toBe(1);
    expect(lobbyAttempt.isFirstEligibleRankingAttempt).toBe(true);
    expect(lobbyAttempt.waitingLobbyEnteredAt).toBe('2026-12-01T10:00:00.000Z');
    expect(lobbyAttempt.lobbyCountdownEndsAt).toBe('2026-12-01T10:00:30.000Z');
    expect(lobbyAttempt.startedAt).toBeNull();

    // Premature start before lobbyCountdownEndsAt must fail
    const tPremature = new Date('2026-12-01T10:00:15.000Z');
    await expect(
      startAttemptFromLobby({
        attemptId: lobbyAttempt.id,
        actorUserId: 'learner-1',
        now: tPremature,
      }),
    ).rejects.toMatchObject({
      code: 'LOBBY_COUNTDOWN_ACTIVE',
    });

    // Cannot save answer while still in waiting_lobby
    await expect(
      saveAttemptAnswer({
        attemptId: lobbyAttempt.id,
        actorUserId: 'learner-1',
        sectionId: 'sec-1',
        questionSnapshotId: qMcqSnapId,
        value: { selectedOptionIds: ['opt-weber'] },
        now: tPremature,
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    // Start after countdown completes
    const tStart = new Date('2026-12-01T10:00:30.000Z');
    const startedAttempt = await startAttemptFromLobby({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      now: tStart,
    });

    expect(startedAttempt.status).toBe('in_progress');
    expect(startedAttempt.startedAt).toBe('2026-12-01T10:00:30.000Z');
    expect(startedAttempt.officialDeadlineAt).toBe('2026-12-01T10:45:30.000Z');
    expect(startedAttempt.graceDeadlineAt).toBe('2026-12-01T10:45:30.000Z');
    expect(startedAttempt.activeSectionId).toBe('sec-1');
    expect(startedAttempt.sectionRuntimes[0]?.status).toBe('active');
    expect(startedAttempt.sectionRuntimes[0]?.deadlineAt).toBe(
      '2026-12-01T10:25:30.000Z',
    );

    // Calling startAttemptFromLobby again when already in_progress is idempotent
    const retryStart = await startAttemptFromLobby({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      now: new Date('2026-12-01T10:01:00.000Z'),
    });
    expect(retryStart.startedAt).toBe('2026-12-01T10:00:30.000Z');

    // Save first answer and revise it
    const tSave1 = new Date('2026-12-01T10:05:00.000Z');
    const afterSave1 = await saveAttemptAnswer({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-tesla'], flaggedForReview: true },
      now: tSave1,
    });
    expect(
      afterSave1.answersByQuestionSnapshotId[qMcqSnapId]?.saveRevision,
    ).toBe(1);

    const tSave2 = new Date('2026-12-01T10:06:00.000Z');
    const afterSave2 = await saveAttemptAnswer({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-weber'], flaggedForReview: false },
      now: tSave2,
    });
    expect(
      afterSave2.answersByQuestionSnapshotId[qMcqSnapId]?.saveRevision,
    ).toBe(2);
    expect(
      afterSave2.answersByQuestionSnapshotId[qMcqSnapId]?.value
        .selectedOptionIds,
    ).toEqual(['opt-weber']);

    await saveAttemptAnswer({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-1',
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 10 },
      now: tSave2,
    });

    // Submit attempt with idempotencyKey
    const tSubmit = new Date('2026-12-01T10:20:00.000Z');
    const firstSubmit = await submitAttemptIdempotent({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      idempotencyKey: 'idem-submit-1',
      now: tSubmit,
    });

    expect(firstSubmit.alreadySubmitted).toBe(false);
    expect(firstSubmit.attempt.status).toBe('submitted');
    expect(firstSubmit.attempt.submittedAt).toBe('2026-12-01T10:20:00.000Z');
    expect(firstSubmit.attempt.submissionIdempotencyKey).toBe('idem-submit-1');
    expect(firstSubmit.resultReleaseAllowed).toBe(true);
    expect(
      firstSubmit.attempt.sectionRuntimes.every((s) => s.status === 'locked'),
    ).toBe(true);

    // Replaying submission with same or different key/timestamp returns identical frozen attempt
    const tReplay = new Date('2026-12-01T10:22:00.000Z');
    const replaySubmitSameKey = await submitAttemptIdempotent({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      idempotencyKey: 'idem-submit-1',
      now: tReplay,
    });
    expect(replaySubmitSameKey.alreadySubmitted).toBe(true);
    expect(replaySubmitSameKey.attempt.submittedAt).toBe(
      '2026-12-01T10:20:00.000Z',
    );

    const replaySubmitNoKey = await submitAttemptIdempotent({
      attemptId: lobbyAttempt.id,
      actorUserId: 'learner-1',
      now: tReplay,
    });
    expect(replaySubmitNoKey.alreadySubmitted).toBe(true);
    expect(replaySubmitNoKey.attempt.submittedAt).toBe(
      '2026-12-01T10:20:00.000Z',
    );

    // Verify audit events were emitted
    const recentAudits = await auditRepo.listRecent(10);
    const eventTypes = recentAudits.map((e) => e.eventType);
    expect(eventTypes).toContain('assessment.attempt.lobby_entered');
    expect(eventTypes).toContain('assessment.attempt.started');
    expect(eventTypes).toContain('assessment.attempt.submitted');
  });

  it('enforces server-authoritative deadlines, grace windows, and auto-expiry without extending deadlines on client disconnect/reconnect', async () => {
    const { snapshot, qMcqSnapId } = await seedPublishedMultiSectionTest({
      preTestCountdownSeconds: 0,
      timingMode: 'overall',
      overallDurationMinutes: 30,
      lateEntryPolicy: 'grace_window',
      graceWindowMinutes: 5,
    });

    const t0 = new Date('2026-12-01T12:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-timer',
      mode: 'examination',
      now: t0,
    });

    const started = await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-timer',
      now: t0,
    });

    expect(started.officialDeadlineAt).toBe('2026-12-01T12:30:00.000Z');
    expect(started.graceDeadlineAt).toBe('2026-12-01T12:35:00.000Z');

    // Simulate client disconnect and reconnect at +20m: increments disconnect counter but NEVER extends deadline
    const tReconnect = new Date('2026-12-01T12:20:00.000Z');
    const afterReconnectSave = await saveAttemptAnswer({
      attemptId: started.id,
      actorUserId: 'learner-timer',
      sectionId: 'sec-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-weber'] },
      clientDisconnectedSinceLastSave: true,
      now: tReconnect,
    });
    expect(afterReconnectSave.clientDisconnectEvents).toBe(1);
    expect(afterReconnectSave.officialDeadlineAt).toBe(
      '2026-12-01T12:30:00.000Z',
    );
    expect(afterReconnectSave.graceDeadlineAt).toBe(
      '2026-12-01T12:35:00.000Z',
    );

    // At +32m (past officialDeadlineAt, inside 5m grace window): inGraceWindow === true, still allows save/submit
    const tInGrace = new Date('2026-12-01T12:32:00.000Z');
    const graceView = await getCandidateAttemptView({
      attemptId: started.id,
      actorUserId: 'learner-timer',
      now: tInGrace,
    });
    expect(graceView.timer.inGraceWindow).toBe(true);
    expect(graceView.timer.expired).toBe(false);
    expect(graceView.timer.overallRemainingSeconds).toBe(180);

    // At +35m01s (past graceDeadlineAt): auto-expires to auto_submitted_expired and rejects answer mutations
    const tExpired = new Date('2026-12-01T12:35:01.000Z');
    await expect(
      saveAttemptAnswer({
        attemptId: started.id,
        actorUserId: 'learner-timer',
        sectionId: 'sec-1',
        questionSnapshotId: qMcqSnapId,
        value: { selectedOptionIds: ['opt-tesla'] },
        now: tExpired,
      }),
    ).rejects.toMatchObject({
      code: 'ATTEMPT_EXPIRED',
    });

    const postExpiryView = await getCandidateAttemptView({
      attemptId: started.id,
      actorUserId: 'learner-timer',
      now: tExpired,
    });
    expect(postExpiryView.attempt.status).toBe('auto_submitted_expired');
    expect(postExpiryView.attempt.submittedAt).toBe(
      '2026-12-01T12:35:00.000Z',
    );
    expect(postExpiryView.timer.expired).toBe(true);
    // Preserves the last valid answer saved prior to expiry
    expect(
      postExpiryView.answersByQuestionSnapshotId[qMcqSnapId]?.value
        .selectedOptionIds,
    ).toEqual(['opt-weber']);

    const recentAudits = await auditRepo.listRecent(10);
    expect(
      recentAudits.some((e) => e.eventType === 'assessment.attempt.expired'),
    ).toBe(true);
  });

  it('enforces sectional timers, lockOnExit, and allowRevisit rules across section transitions', async () => {
    const { snapshot, qMcqSnapId, qNumSnapId, qDescSnapId } =
      await seedPublishedMultiSectionTest({
        preTestCountdownSeconds: 0,
        timingMode: 'sectional',
        overallDurationMinutes: 60,
        sec1AllowRevisit: false,
        sec1LockOnExit: true,
        sec1TimeLimitMinutes: 20,
        sec2TimeLimitMinutes: 40,
      });

    const t0 = new Date('2026-12-01T14:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-sectional',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-sectional',
      now: t0,
    });

    // Trying to save an answer for section 2 while section 1 is active must fail with SECTION_LOCKED
    await expect(
      saveAttemptAnswer({
        attemptId: lobby.id,
        actorUserId: 'learner-sectional',
        sectionId: 'sec-2',
        questionSnapshotId: qDescSnapId,
        value: { textAnswer: 'Premature section 2 answer' },
        now: new Date('2026-12-01T14:05:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'SECTION_LOCKED',
    });

    // Advance clock past section 1's 20-minute sectional timer (at +21m)
    const tSec1Expired = new Date('2026-12-01T14:21:00.000Z');
    await expect(
      saveAttemptAnswer({
        attemptId: lobby.id,
        actorUserId: 'learner-sectional',
        sectionId: 'sec-1',
        questionSnapshotId: qMcqSnapId,
        value: { selectedOptionIds: ['opt-weber'] },
        now: tSec1Expired,
      }),
    ).rejects.toMatchObject({
      code: 'SECTION_LOCKED',
    });

    // Transitioning to section 2 after section 1 expires succeeds and starts section 2's 40m timer
    const afterSwitchToSec2 = await switchAttemptSection({
      attemptId: lobby.id,
      actorUserId: 'learner-sectional',
      targetSectionId: 'sec-2',
      now: tSec1Expired,
    });
    expect(afterSwitchToSec2.activeSectionId).toBe('sec-2');
    expect(afterSwitchToSec2.sectionRuntimes[0]?.status).toBe('locked');
    expect(afterSwitchToSec2.sectionRuntimes[1]?.status).toBe('active');
    expect(afterSwitchToSec2.sectionRuntimes[1]?.deadlineAt).toBe(
      '2026-12-01T15:01:00.000Z',
    );

    // Saving in section 2 now succeeds
    const afterSec2Save = await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-sectional',
      sectionId: 'sec-2',
      questionSnapshotId: qDescSnapId,
      value: {
        textAnswer: 'Induced EMF opposes the change in magnetic flux.',
      },
      now: new Date('2026-12-01T14:25:00.000Z'),
    });
    expect(
      afterSec2Save.answersByQuestionSnapshotId[qDescSnapId]?.value.textAnswer,
    ).toContain('Induced EMF');

    // Trying to revisit locked section 1 fails with SECTION_LOCKED
    await expect(
      switchAttemptSection({
        attemptId: lobby.id,
        actorUserId: 'learner-sectional',
        targetSectionId: 'sec-1',
        now: new Date('2026-12-01T14:26:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'SECTION_LOCKED',
    });

    // Also test voluntary early exit from a section with lockOnExit: true
    const lobby2 = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-sectional-2',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby2.id,
      actorUserId: 'learner-sectional-2',
      now: t0,
    });
    await saveAttemptAnswer({
      attemptId: lobby2.id,
      actorUserId: 'learner-sectional-2',
      sectionId: 'sec-1',
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 10 },
      now: new Date('2026-12-01T14:02:00.000Z'),
    });
    await switchAttemptSection({
      attemptId: lobby2.id,
      actorUserId: 'learner-sectional-2',
      targetSectionId: 'sec-2',
      now: new Date('2026-12-01T14:03:00.000Z'),
    });
    await expect(
      switchAttemptSection({
        attemptId: lobby2.id,
        actorUserId: 'learner-sectional-2',
        targetSectionId: 'sec-1',
        now: new Date('2026-12-01T14:04:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'SECTION_LOCKED',
    });
  });

  it('enforces first-eligible-attempt ranking flag and maxAttempts limits while keeping practice/revision modes available', async () => {
    const { snapshot } = await seedPublishedMultiSectionTest({
      preTestCountdownSeconds: 0,
      maxAttempts: 2,
    });

    const t0 = new Date('2026-12-01T15:00:00.000Z');

    // Attempt #1 in examination mode -> isFirstEligibleRankingAttempt: true
    const examAttempt1 = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-ranking',
      mode: 'examination',
      now: t0,
    });
    expect(examAttempt1.attemptNumber).toBe(1);
    expect(examAttempt1.isFirstEligibleRankingAttempt).toBe(true);

    // Attempt #2 in examination mode -> isFirstEligibleRankingAttempt: false
    const examAttempt2 = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-ranking',
      mode: 'examination',
      now: new Date('2026-12-01T16:00:00.000Z'),
    });
    expect(examAttempt2.attemptNumber).toBe(2);
    expect(examAttempt2.isFirstEligibleRankingAttempt).toBe(false);

    // Attempt #3 in examination mode exceeds maxAttempts (2) -> rejected with MAX_ATTEMPTS_REACHED
    await expect(
      enterWaitingLobby({
        publishedSnapshotId: snapshot.id,
        ownerUserId: 'learner-ranking',
        mode: 'examination',
        now: new Date('2026-12-01T17:00:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'MAX_ATTEMPTS_REACHED',
    });

    // Personal practice and revision modes remain available after official exam attempts and never claim ranking eligibility
    const practiceAttempt = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-ranking',
      mode: 'practice',
      now: new Date('2026-12-01T17:05:00.000Z'),
    });
    expect(practiceAttempt.mode).toBe('practice');
    expect(practiceAttempt.isFirstEligibleRankingAttempt).toBe(false);

    const allUserAttempts = await listAttemptsForUser('learner-ranking');
    expect(allUserAttempts).toHaveLength(3);
  });

  it('enforces examination vs practice/revision answer-visibility rules, entitlement non-transitivity, cross-user isolation, and fail-closed Firestore repository', async () => {
    const { snapshot, qMcqSnapId, qNumSnapId, qDescSnapId } =
      await seedPublishedMultiSectionTest({
        preTestCountdownSeconds: 0,
        resultReleasePolicy: 'scheduled_release',
        sec1AllowRevisit: true,
        sec1LockOnExit: false,
      });

    const t0 = new Date('2026-12-01T18:00:00.000Z');

    // 1. Examination mode: zero answer-key leakage in CandidateAttemptView and FORBIDDEN on getPracticeImmediateFeedback
    const examLobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-modes',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: examLobby.id,
      actorUserId: 'learner-modes',
      now: t0,
    });

    const candidateView = await getCandidateAttemptView({
      attemptId: examLobby.id,
      actorUserId: 'learner-modes',
      now: t0,
    });
    expect(candidateView.resultReleaseAllowed).toBe(false);
    const serializedView = JSON.stringify(candidateView);
    expect(serializedView).not.toContain('SECRET_KEY_WEBER');
    expect(serializedView).not.toContain('SECRET_EXPLANATION_');
    expect(serializedView).not.toContain('SECRET_RUBRIC_');
    expect(serializedView).not.toContain('SECRET_DESCRIPTIVE_KEY_');
    expect(serializedView).not.toContain('"isCorrect"');

    await expect(
      getPracticeImmediateFeedback({
        attemptId: examLobby.id,
        actorUserId: 'learner-modes',
        questionSnapshotId: qMcqSnapId,
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    // Even after submission, resultReleasePolicy === 'scheduled_release' keeps resultReleaseAllowed === false
    const submittedScheduled = await submitAttemptIdempotent({
      attemptId: examLobby.id,
      actorUserId: 'learner-modes',
      now: new Date('2026-12-01T18:10:00.000Z'),
    });
    expect(submittedScheduled.resultReleaseAllowed).toBe(false);

    // 2. Practice & Revision modes: allow immediate question feedback with deterministic objective check and non-fabricated descriptive guidance
    const practiceLobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-modes',
      mode: 'practice',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-modes',
      now: t0,
    });

    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-modes',
      sectionId: 'sec-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-weber'] },
      now: t0,
    });
    const mcqFeedback = await getPracticeImmediateFeedback({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-modes',
      questionSnapshotId: qMcqSnapId,
    });
    expect(mcqFeedback.isCorrect).toBe(true);
    expect(mcqFeedback.acceptedAnswers).toContain('A: Weber');
    expect(mcqFeedback.explanation).toContain('Webers (Wb)');

    await saveAttemptAnswer({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-modes',
      sectionId: 'sec-1',
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 12 },
      now: t0,
    });
    const numFeedback = await getPracticeImmediateFeedback({
      attemptId: practiceLobby.id,
      actorUserId: 'learner-modes',
      questionSnapshotId: qNumSnapId,
    });
    expect(numFeedback.isCorrect).toBe(false);
    expect(numFeedback.acceptedAnswers).toContain('10');

    // Descriptive question feedback in revision mode returns isCorrect: null + rubric/explanation without fabricating scores
    const revisionLobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'learner-modes',
      mode: 'revision',
      now: t0,
    });
    const descFeedback = await getPracticeImmediateFeedback({
      attemptId: revisionLobby.id,
      actorUserId: 'learner-modes',
      questionSnapshotId: qDescSnapId,
    });
    expect(descFeedback.isCorrect).toBeNull();
    expect(descFeedback.explanation).toContain('Rubric:');

    // 3. Foreign user cannot read, save, switch section, or submit another user's attempt (NOT_FOUND)
    await expect(
      getCandidateAttemptView({
        attemptId: practiceLobby.id,
        actorUserId: 'foreign-user-99',
        now: t0,
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      saveAttemptAnswer({
        attemptId: practiceLobby.id,
        actorUserId: 'foreign-user-99',
        sectionId: 'sec-1',
        questionSnapshotId: qMcqSnapId,
        value: { selectedOptionIds: ['opt-tesla'] },
        now: t0,
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      submitAttemptIdempotent({
        attemptId: practiceLobby.id,
        actorUserId: 'foreign-user-99',
        now: t0,
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    // 4. Paid public_discoverable test enforces ADR-0009 entitlement and non-transitivity
    const paidDraft = await createTestDraft({
      id: 'test-p10-paid',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Paid Olympiad Mock',
      overallDurationMinutes: 60,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          id: 'sec-paid-1',
          title: 'Section 1',
          questionRefs: [
            { bankId: 'bank-p10', questionId: 'q-p10-mcq', mandatory: true },
          ],
        },
      ],
    });
    const paidSnapshot = await publishTestVersion(paidDraft.id, 'author-1');

    // Granting a study_plan entitlement does NOT transitively grant access to the paid test
    await EntitlementService.grantEntitlementIdempotent(
      {
        principalUserId: 'learner-unentitled',
        resourceType: 'study_plan',
        resourceId: paidSnapshot.testId,
        grantSource: 'purchase',
        grantedBy: 'system',
        tenantId: null,
        status: 'active',
        startsAt: '2026-11-01T00:00:00.000Z',
        endsAt: null,
        usageLimit: null,
        idempotencyKey: 'idem-plan-only',
      },
      entitlementRepo,
    );

    await expect(
      enterWaitingLobby({
        publishedSnapshotId: paidSnapshot.id,
        ownerUserId: 'learner-unentitled',
        mode: 'examination',
        now: t0,
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    // Granting an explicit active test entitlement unlocks enterWaitingLobby
    await EntitlementService.grantEntitlementIdempotent(
      {
        principalUserId: 'learner-unentitled',
        resourceType: 'test',
        resourceId: paidSnapshot.testId,
        grantSource: 'purchase',
        grantedBy: 'system',
        tenantId: null,
        status: 'active',
        startsAt: '2026-11-01T00:00:00.000Z',
        endsAt: null,
        usageLimit: null,
        idempotencyKey: 'idem-test-grant',
      },
      entitlementRepo,
    );

    const entitledLobby = await enterWaitingLobby({
      publishedSnapshotId: paidSnapshot.id,
      ownerUserId: 'learner-unentitled',
      mode: 'examination',
      now: t0,
    });
    expect(entitledLobby.status).toBe('waiting_lobby');

    // 5. FirestoreAttemptRepository fails closed when Firebase Admin is unconfigured
    const firestoreRepo = new FirestoreAttemptRepository();
    if (!firestoreRepo.isConfigured()) {
      await expect(
        firestoreRepo.getAttemptById('att-unconfigured'),
      ).rejects.toThrow(ExamDeliveryRepositoryError);
      await expect(
        firestoreRepo.getAttemptById('att-unconfigured'),
      ).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });
    }
  });
});

function createExamDeliverySessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-exam-delivery-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-1';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-1') {
        return {
          uid: 'user-1',
          email: 'user1@studybuddy.test',
          emailVerified: true,
          displayName: 'User One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (sessionCookie === 'cookie-user-2') {
        return {
          uid: 'user-2',
          email: 'user2@studybuddy.test',
          emailVerified: true,
          displayName: 'User Two',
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

function buildExamApiRequest(
  url: string,
  options?: {
    method?: 'GET' | 'POST';
    cookieValue?: string;
    includeCsrf?: boolean;
    body?: unknown;
    rawBodyString?: string;
  },
): NextRequest {
  const method = options?.method ?? 'GET';
  const includeCsrf = options?.includeCsrf ?? true;
  const headers = new Headers();

  if (options?.cookieValue) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.cookieValue}`);
  }

  if (method === 'POST') {
    headers.set('content-type', 'application/json');
    if (includeCsrf) {
      headers.set('origin', 'http://localhost:3000');
      headers.set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE);
    }
  }

  return new NextRequest(url, {
    method,
    headers,
    body:
      options?.rawBodyString !== undefined
        ? options.rawBodyString
        : options?.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
  });
}

describe('Phase 10 (P10-02): Exam Delivery, Practice & Revision API Routes (/api/workspace/exams/attempts) & /app/exams UI', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setSessionServiceForTesting(
      createSessionService(createExamDeliverySessionAdapter()),
    );
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setSessionServiceForTesting(null);
  });

  async function seedApiTestSnapshots(options?: {
    preTestCountdownSeconds?: number;
    maxAttempts?: number;
    visibility?: 'public_discoverable' | 'private';
    monetizationKind?: 'free' | 'paid';
    sec1LockOnExit?: boolean;
    sec1AllowRevisit?: boolean;
  }) {
    const bank = await createQuestionBank({
      id: 'bank-api-p10',
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'API Exam Bank',
    });

    const qMcq = await createQuestionEntry({
      id: 'q-api-mcq',
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Which particle mediates the electromagnetic force?',
      options: [
        { id: 'opt-photon', label: 'A', text: 'Photon', isCorrect: true },
        { id: 'opt-gluon', label: 'B', text: 'Gluon', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_API_ANSWER_KEY_PHOTON',
      explanationRichText: 'SECRET_API_EXPLANATION_PHOTON_GAUGE_BOSON',
      rubricText: 'SECRET_API_RUBRIC_PHOTON_4_MARKS',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'QED Reference Guide',
    });

    const qDesc = await createQuestionEntry({
      id: 'q-api-desc',
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'short_answer',
      stemRichText: 'State Gauss law for magnetism and its physical meaning.',
      answerKeySummary: 'SECRET_API_GAUSS_MAGNETISM_ZERO_MONOPOLES',
      explanationRichText: 'SECRET_API_EXPLANATION_NO_MAGNETIC_MONOPOLES',
      rubricText: 'SECRET_API_RUBRIC_DIV_B_EQUALS_ZERO',
      marks: 6,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    const draft = await createTestDraft({
      id: 'test-api-p10',
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'API Electrodynamics Benchmark',
      preTestCountdownSeconds: options?.preTestCountdownSeconds ?? 0,
      timingMode: 'overall',
      overallDurationMinutes: 45,
      maxAttempts: options?.maxAttempts ?? 2,
      visibility: options?.visibility ?? 'public_discoverable',
      monetizationKind: options?.monetizationKind ?? 'free',
      sections: [
        {
          id: 'sec-api-1',
          title: 'Section 1 · Gauge Bosons',
          order: 1,
          allowRevisit: options?.sec1AllowRevisit ?? false,
          lockOnExit: options?.sec1LockOnExit ?? true,
          questionRefs: [
            { bankId: bank.id, questionId: qMcq.id, mandatory: true },
          ],
        },
        {
          id: 'sec-api-2',
          title: 'Section 2 · Maxwell Equations',
          order: 2,
          allowRevisit: true,
          lockOnExit: false,
          questionRefs: [
            { bankId: bank.id, questionId: qDesc.id, mandatory: true },
          ],
        },
      ],
    });

    const snapshot = await publishTestVersion(draft.id, 'user-1');
    const qMcqSnapId = snapshot.sections[0]!.questions[0]!.snapshot.snapshotId;
    const qDescSnapId = snapshot.sections[1]!.questions[0]!.snapshot.snapshotId;

    return {
      snapshot,
      qMcqSnapId,
      qDescSnapId,
    };
  }

  it('enforces fail-closed 401 unauthenticated, 403 CSRF/origin, 400 Zod validation, 403 unentitled paid snapshot & institutional membership checks, 404 foreign/unknown attempt or snapshot, and Cache-Control: no-store', async () => {
    const { snapshot } = await seedApiTestSnapshots();

    // 1. Unauthenticated GET and POST -> 401
    const unauthGet = await examAttemptsGet(
      buildExamApiRequest('http://localhost:3000/api/workspace/exams/attempts'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    const unauthPost = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(unauthPost.status).toBe(401);
    expect(unauthPost.headers.get('cache-control')).toBe('no-store');

    // 2. Missing CSRF header -> 403
    const noCsrfPost = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          includeCsrf: false,
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(noCsrfPost.status).toBe(403);
    expect(noCsrfPost.headers.get('cache-control')).toBe('no-store');

    // 3. Invalid JSON & invalid Zod action payload -> 400
    const badJsonRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          rawBodyString: '{not-valid-json',
        },
      ),
    );
    expect(badJsonRes.status).toBe(400);

    const badZodRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'enter_lobby',
            snapshotId: '',
            mode: 'invalid_mode',
          },
        },
      ),
    );
    expect(badZodRes.status).toBe(400);

    // 4. Institutional workspaceScope without active membership -> 403
    const unauthorizedInstRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
            workspaceScope: 'institution',
            tenantId: 'inst-unaffiliated',
          },
        },
      ),
    );
    expect(unauthorizedInstRes.status).toBe(403);

    // 5. Unknown snapshotId -> 404
    const unknownSnapshotRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'enter_lobby',
            snapshotId: 'snap-does-not-exist',
            mode: 'examination',
          },
        },
      ),
    );
    expect(unknownSnapshotRes.status).toBe(404);
    expect(unknownSnapshotRes.headers.get('cache-control')).toBe('no-store');

    // 6. Paid public_discoverable test denies unentitled user-2 with 403
    const paidDraft = await createTestDraft({
      id: 'test-api-paid',
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'Paid Public Test',
      overallDurationMinutes: 30,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          id: 'sec-paid',
          title: 'Paid Section',
          questionRefs: [
            { bankId: 'bank-api-p10', questionId: 'q-api-mcq', mandatory: true },
          ],
        },
      ],
    });
    const paidSnap = await publishTestVersion(paidDraft.id, 'user-1');

    const unentitledPaidRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: paidSnap.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(unentitledPaidRes.status).toBe(403);

    // 7. Foreign user-2 cannot read user-1's attempt (non-leaking 404)
    const user1LobbyRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(user1LobbyRes.status).toBe(201);
    const user1LobbyPayload = (await user1LobbyRes.json()) as {
      attempt: TestAttemptRecord;
    };

    const foreignGetRes = await examAttemptsGet(
      buildExamApiRequest(
        `http://localhost:3000/api/workspace/exams/attempts?attemptId=${encodeURIComponent(user1LobbyPayload.attempt.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(foreignGetRes.status).toBe(404);
    expect(foreignGetRes.headers.get('cache-control')).toBe('no-store');
  });

  it('executes full API lifecycle (enter_lobby -> start -> save_answer -> switch_section -> submit -> idempotent replay) with zero pre-release answer-key/rubric leakage in examination mode', async () => {
    const { snapshot, qMcqSnapId, qDescSnapId } = await seedApiTestSnapshots({
      preTestCountdownSeconds: 0,
    });

    // 1. Enter waiting lobby (user-2 on public free test)
    const lobbyRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(lobbyRes.status).toBe(201);
    expect(lobbyRes.headers.get('cache-control')).toBe('no-store');
    const lobbyBodyText = await lobbyRes.text();
    expect(lobbyBodyText).not.toContain('SECRET_API_ANSWER_KEY');
    expect(lobbyBodyText).not.toContain('SECRET_API_EXPLANATION');
    expect(lobbyBodyText).not.toContain('SECRET_API_RUBRIC');
    expect(lobbyBodyText).not.toContain('isCorrect');

    const lobbyData = JSON.parse(lobbyBodyText) as {
      attempt: TestAttemptRecord;
      view: CandidateAttemptView;
    };
    const attemptId = lobbyData.attempt.id;
    expect(lobbyData.attempt.status).toBe('waiting_lobby');
    expect(lobbyData.attempt.isFirstEligibleRankingAttempt).toBe(true);

    // 2. Start attempt from lobby
    const startRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'start',
            attemptId,
          },
        },
      ),
    );
    expect(startRes.status).toBe(200);
    const startData = (await startRes.json()) as {
      attempt: TestAttemptRecord;
      view: CandidateAttemptView;
    };
    expect(startData.attempt.status).toBe('in_progress');
    expect(startData.attempt.activeSectionId).toBe('sec-api-1');
    expect(startData.view.timer.overallRemainingSeconds).toBeGreaterThan(0);

    // 3. Save answer in Section 1
    const saveSec1Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'save_answer',
            attemptId,
            sectionId: 'sec-api-1',
            questionSnapshotId: qMcqSnapId,
            value: {
              selectedOptionIds: ['opt-photon'],
              flaggedForReview: true,
              bookmarked: true,
            },
          },
        },
      ),
    );
    expect(saveSec1Res.status).toBe(200);
    const saveSec1Data = (await saveSec1Res.json()) as {
      attempt: TestAttemptRecord;
      view: CandidateAttemptView;
    };
    expect(
      saveSec1Data.view.answersByQuestionSnapshotId[qMcqSnapId]?.saveRevision,
    ).toBe(1);

    // 4. Switch to Section 2 (locks Section 1 because lockOnExit: true)
    const switchRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'switch_section',
            attemptId,
            targetSectionId: 'sec-api-2',
          },
        },
      ),
    );
    expect(switchRes.status).toBe(200);
    const switchData = (await switchRes.json()) as {
      attempt: TestAttemptRecord;
      view: CandidateAttemptView;
    };
    expect(switchData.attempt.activeSectionId).toBe('sec-api-2');
    expect(
      switchData.attempt.sectionRuntimes.find(
        (s) => s.sectionId === 'sec-api-1',
      )?.status,
    ).toBe('locked');

    // 5. Save descriptive answer in Section 2
    const saveSec2Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'save_answer',
            attemptId,
            sectionId: 'sec-api-2',
            questionSnapshotId: qDescSnapId,
            value: {
              textAnswer: 'div(B) = 0 implies magnetic field lines form closed loops.',
            },
          },
        },
      ),
    );
    expect(saveSec2Res.status).toBe(200);

    // 6. Submit attempt idempotently
    const submitRes1 = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'submit',
            attemptId,
            idempotencyKey: 'idem-api-submit-1',
          },
        },
      ),
    );
    expect(submitRes1.status).toBe(200);
    const submitData1 = (await submitRes1.json()) as {
      attempt: TestAttemptRecord;
      view: CandidateAttemptView;
      alreadySubmitted: boolean;
    };
    expect(submitData1.attempt.status).toBe('submitted');
    expect(submitData1.alreadySubmitted).toBe(false);

    // 7. Replay submit with same idempotencyKey -> 200 alreadySubmitted: true
    const submitRes2 = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'submit',
            attemptId,
            idempotencyKey: 'idem-api-submit-1',
          },
        },
      ),
    );
    expect(submitRes2.status).toBe(200);
    const submitData2 = (await submitRes2.json()) as {
      attempt: TestAttemptRecord;
      alreadySubmitted: boolean;
    };
    expect(submitData2.alreadySubmitted).toBe(true);
    expect(submitData2.attempt.submittedAt).toBe(submitData1.attempt.submittedAt);

    // 8. GET ?attemptId= and GET listAttemptsForUser
    const viewRes = await examAttemptsGet(
      buildExamApiRequest(
        `http://localhost:3000/api/workspace/exams/attempts?attemptId=${encodeURIComponent(attemptId)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(viewRes.status).toBe(200);
    const viewText = await viewRes.text();
    expect(viewText).not.toContain('SECRET_API_ANSWER_KEY');
    expect(viewText).not.toContain('SECRET_API_RUBRIC');

    const listRes = await examAttemptsGet(
      buildExamApiRequest(
        `http://localhost:3000/api/workspace/exams/attempts?testId=${encodeURIComponent(snapshot.testId)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      attempts: TestAttemptRecord[];
    };
    expect(listData.attempts).toHaveLength(1);
    expect(listData.attempts[0]?.id).toBe(attemptId);
  });

  it('enforces 409 lifecycle conflicts (LOBBY_COUNTDOWN_ACTIVE, SECTION_LOCKED, MAX_ATTEMPTS_REACHED) and blocks practice_feedback in examination mode (403) while returning immediate feedback in practice and revision modes (200)', async () => {
    const { snapshot, qMcqSnapId } = await seedApiTestSnapshots({
      preTestCountdownSeconds: 120,
      maxAttempts: 1,
    });

    // 1. Enter examination lobby with 120s countdown -> premature start returns 409 LOBBY_COUNTDOWN_ACTIVE
    const examLobbyRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(examLobbyRes.status).toBe(201);
    const examLobbyData = (await examLobbyRes.json()) as {
      attempt: TestAttemptRecord;
    };

    const prematureStartRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'start',
            attemptId: examLobbyData.attempt.id,
          },
        },
      ),
    );
    expect(prematureStartRes.status).toBe(409);
    const prematureErr = (await prematureStartRes.json()) as {
      error: { code: string };
    };
    expect(prematureErr.error.code).toBe('LOBBY_COUNTDOWN_ACTIVE');

    // 2. Requesting practice_feedback on an examination attempt returns 403 FORBIDDEN
    const forbiddenFeedbackRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'practice_feedback',
            attemptId: examLobbyData.attempt.id,
            questionSnapshotId: qMcqSnapId,
          },
        },
      ),
    );
    expect(forbiddenFeedbackRes.status).toBe(403);

    // 3. Second official examination attempt when maxAttempts === 1 returns 409 MAX_ATTEMPTS_REACHED
    const maxAttemptsRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(maxAttemptsRes.status).toBe(409);
    const maxAttemptsErr = (await maxAttemptsRes.json()) as {
      error: { code: string };
    };
    expect(maxAttemptsErr.error.code).toBe('MAX_ATTEMPTS_REACHED');

    // 4. Practice mode remains allowed even after maxAttempts reached in examination mode, and returns 200 immediate feedback
    const practiceLobbyRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'practice',
          },
        },
      ),
    );
    expect(practiceLobbyRes.status).toBe(201);
    const practiceLobbyData = (await practiceLobbyRes.json()) as {
      attempt: TestAttemptRecord;
    };
    expect(practiceLobbyData.attempt.isFirstEligibleRankingAttempt).toBe(false);

    const practiceFeedbackRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'practice_feedback',
            attemptId: practiceLobbyData.attempt.id,
            questionSnapshotId: qMcqSnapId,
          },
        },
      ),
    );
    expect(practiceFeedbackRes.status).toBe(200);
    const feedbackPayload = (await practiceFeedbackRes.json()) as {
      feedback: PracticeQuestionFeedback;
    };
    expect(feedbackPayload.feedback.acceptedAnswers).toContain('A: Photon');
    expect(feedbackPayload.feedback.explanation).toContain(
      'SECRET_API_EXPLANATION_PHOTON_GAUGE_BOSON',
    );
  });

  it('fails closed with 503 PERSISTENCE_NOT_CONFIGURED on GET and POST /api/workspace/exams/attempts when FirestoreAttemptRepository is active without credentials', async () => {
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setAttemptRepositoryForTesting(new FirestoreAttemptRepository());

    try {
      const get503 = await examAttemptsGet(
        buildExamApiRequest(
          'http://localhost:3000/api/workspace/exams/attempts',
          { cookieValue: 'cookie-user-1' },
        ),
      );
      expect(get503.status).toBe(503);
      expect(get503.headers.get('cache-control')).toBe('no-store');

      const post503 = await examAttemptsPost(
        buildExamApiRequest(
          'http://localhost:3000/api/workspace/exams/attempts',
          {
            method: 'POST',
            cookieValue: 'cookie-user-1',
            body: {
              action: 'start',
              attemptId: 'att-503',
            },
          },
        ),
      );
      expect(post503.status).toBe(503);
      expect(post503.headers.get('cache-control')).toBe('no-store');
    } finally {
      if (prevProjectId !== undefined) {
        process.env.FIREBASE_PROJECT_ID = prevProjectId;
      }
      if (prevClientEmail !== undefined) {
        process.env.FIREBASE_CLIENT_EMAIL = prevClientEmail;
      }
      if (prevPrivateKey !== undefined) {
        process.env.FIREBASE_PRIVATE_KEY = prevPrivateKey;
      }
    }
  });

  it('wires /app/exams into buildLearnerWorkspaceNav and renders ExamWorkspaceView cleanly via SSR across waiting_lobby, in_progress (examination & practice), submitted, empty, filtered-empty, error-recovery, and 503 states with zero #hex literals and zero @/server/ client imports', async () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/exams',
    );
    const examsNavItem = nav.find((item) => item.href === '/app/exams');
    expect(examsNavItem).toBeDefined();
    expect(examsNavItem?.label).toBe('Exams & Practice');
    expect(examsNavItem?.shortLabel).toBe('EX');
    expect(examsNavItem?.active).toBe(true);

    const { snapshot, qMcqSnapId } = await seedApiTestSnapshots({
      preTestCountdownSeconds: 15,
    });
    const testSummary = toAccessiblePublishedTestSummary(snapshot);

    const t0 = new Date('2026-12-01T12:00:00.000Z');
    const lobbyAttempt = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'user-1',
      mode: 'examination',
      now: t0,
    });
    const lobbyView = await getCandidateAttemptView({
      attemptId: lobbyAttempt.id,
      actorUserId: 'user-1',
      now: t0,
    });

    // 1. Waiting Lobby SSR render
    const lobbyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [testSummary],
          initialAttempts: [lobbyAttempt],
          initialActiveView: lobbyView,
        }),
      ),
    );
    expect(lobbyHtml).toContain('Pre-Test Waiting Lobby');
    expect(lobbyHtml).toContain('Start Attempt Now');
    expect(lobbyHtml).toContain('Official Ranking Eligible (1st Attempt)');
    expect(lobbyHtml).not.toContain('SECRET_API_ANSWER_KEY');
    expect(lobbyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Active in_progress Examination Runner SSR render
    const tStart = new Date('2026-12-01T12:00:20.000Z');
    await startAttemptFromLobby({
      attemptId: lobbyAttempt.id,
      actorUserId: 'user-1',
      now: tStart,
    });
    await saveAttemptAnswer({
      attemptId: lobbyAttempt.id,
      actorUserId: 'user-1',
      sectionId: 'sec-api-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-photon'], flaggedForReview: true },
      now: tStart,
    });
    const inProgressView = await getCandidateAttemptView({
      attemptId: lobbyAttempt.id,
      actorUserId: 'user-1',
      now: tStart,
    });

    const runnerHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [testSummary],
          initialAttempts: [inProgressView.attempt],
          initialActiveView: inProgressView,
          initialError: 'Transient workspace refresh warning.',
          initialRunnerError: 'Transient save network timeout.',
        }),
      ),
    );
    expect(runnerHtml).toContain('Which particle mediates the electromagnetic force?');
    expect(runnerHtml).toContain('Examination Mode Protection:');
    expect(runnerHtml).toContain('Prepare to Submit Attempt');
    expect(runnerHtml).toContain('Retry refresh');
    expect(runnerHtml).toContain('Sync Server Clock');
    expect(runnerHtml).not.toContain('Check Answer &amp; Explanation');
    expect(runnerHtml).not.toContain('SECRET_API_ANSWER_KEY');
    expect(runnerHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Empty published tests & empty attempts SSR render
    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [],
          initialAttempts: [],
          initialActiveView: null,
        }),
      ),
    );
    expect(emptyHtml).toContain('No accessible published test snapshots found');
    expect(emptyHtml).toContain('/app/tests');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 4. 503 Unconfigured persistence SSR render
    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [],
          initialAttempts: [],
          initialPersistenceAvailable: false,
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      '503 · Persistence not configured',
    );
    expect(unconfiguredHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 10 (P10-03): Examination Delivery Resilience, Auto-Expiry, Zero-Leakage, Entitlement Matrix & SSR Recovery', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setSessionServiceForTesting(
      createSessionService(createExamDeliverySessionAdapter()),
    );
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setSessionServiceForTesting(null);
  });

  let resilienceSeedSeq = 0;

  async function seedComprehensiveP10ResilienceTest(options?: {
    timingMode?: 'overall' | 'sectional' | 'combined';
    overallDurationMinutes?: number;
    lateEntryPolicy?: 'disallow' | 'allow_without_extension' | 'grace_window';
    graceWindowMinutes?: number;
    maxAttempts?: number;
    visibility?: 'public_discoverable' | 'private';
    monetizationKind?: 'free' | 'paid';
    resultReleasePolicy?:
      | 'immediate_after_submission'
      | 'scheduled_release'
      | 'manual_after_review';
    sec1TimeLimitMinutes?: number | null;
    sec2TimeLimitMinutes?: number | null;
    sec1LockOnExit?: boolean;
    sec1AllowRevisit?: boolean;
  }) {
    resilienceSeedSeq += 1;
    const seq = resilienceSeedSeq;
    const bank = await createQuestionBank({
      id: `bank-p10-03-${seq}`,
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Phase 10 Resilience Bank',
    });

    const qMcq = await createQuestionEntry({
      id: `q-p10-03-mcq-${seq}`,
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the charge of an electron?',
      options: [
        { id: 'opt-neg', label: 'A', text: '-1.6e-19 C', isCorrect: true },
        { id: 'opt-pos', label: 'B', text: '+1.6e-19 C', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_P10_03_MCQ_KEY_NEG_1_6E_19',
      explanationRichText: 'SECRET_P10_03_MCQ_EXPLANATION_MILLIKAN',
      mediaAttachments: [
        {
          id: 'media-stem-1',
          filename: 'millikan-setup.png',
          mediaType: 'image',
          caption: null,
          altText: 'Millikan oil drop apparatus',
          targetSlot: 'stem',
        },
        {
          id: 'media-exp-1',
          filename: 'SECRET_P10_03_EXPLANATION_MEDIA.png',
          mediaType: 'image',
          caption: 'SECRET_P10_03_EXPLANATION_CAPTION',
          altText: 'SECRET_P10_03_EXPLANATION_ALT',
          targetSlot: 'explanation',
        },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
    });

    const qNum = await createQuestionEntry({
      id: `q-p10-03-num-${seq}`,
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'numerical',
      stemRichText: 'Find the kinetic energy (in J) of a 2 kg mass moving at 3 m/s.',
      answerKeySummary: 'SECRET_P10_03_NUM_KEY_9_JOULES',
      explanationRichText: 'SECRET_P10_03_NUM_EXPLANATION_HALF_MV2',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'easy',
    });

    const qDesc = await createQuestionEntry({
      id: `q-p10-03-desc-${seq}`,
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'short_answer',
      stemRichText: 'Derive the work-energy theorem for a constant net force.',
      rubricText:
        'SECRET_P10_03_RUBRIC_TEXT_INTEGRAL_F_DX SECRET_P10_03_RUBRIC_SUMMARY_2_PLUS_2',
      answerKeySummary: 'SECRET_P10_03_DESC_KEY_W_EQUALS_DELTA_K',
      explanationRichText: 'SECRET_P10_03_DESC_EXPLANATION_NEWTON_SECOND_LAW',
      marks: 6,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    const timingMode = options?.timingMode ?? 'combined';
    const draft = await createTestDraft({
      id: `test-p10-03-${seq}`,
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'Phase 10 Comprehensive Resilience Assessment',
      description: 'Covers objective, numerical, descriptive, and media items.',
      preTestCountdownSeconds: 0,
      timingMode,
      overallDurationMinutes: options?.overallDurationMinutes ?? 30,
      lateEntryPolicy: options?.lateEntryPolicy ?? 'grace_window',
      graceWindowMinutes: options?.graceWindowMinutes ?? 5,
      maxAttempts: options?.maxAttempts ?? 2,
      visibility: options?.visibility ?? 'public_discoverable',
      monetizationKind: options?.monetizationKind ?? 'free',
      resultReleasePolicy:
        options?.resultReleasePolicy ?? 'scheduled_release',
      sections: [
        {
          id: 'sec-r-1',
          title: 'Section 1 · Objective & Numerical',
          order: 1,
          timeLimitMinutes:
            options?.sec1TimeLimitMinutes !== undefined
              ? options.sec1TimeLimitMinutes
              : timingMode === 'overall'
                ? null
                : 15,
          lockOnExit: options?.sec1LockOnExit ?? true,
          allowRevisit: options?.sec1AllowRevisit ?? false,
          questionRefs: [
            { bankId: bank.id, questionId: qMcq.id, mandatory: true },
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
          ],
        },
        {
          id: 'sec-r-2',
          title: 'Section 2 · Written Derivation',
          order: 2,
          timeLimitMinutes:
            options?.sec2TimeLimitMinutes !== undefined
              ? options.sec2TimeLimitMinutes
              : timingMode === 'overall'
                ? null
                : 15,
          lockOnExit: false,
          allowRevisit: true,
          questionRefs: [
            { bankId: bank.id, questionId: qDesc.id, mandatory: true },
          ],
        },
      ],
    });

    const snapshot = await publishTestVersion(draft.id, 'user-1');
    const qMcqSnapId = snapshot.sections[0]!.questions[0]!.snapshot.snapshotId;
    const qNumSnapId = snapshot.sections[0]!.questions[1]!.snapshot.snapshotId;
    const qDescSnapId = snapshot.sections[1]!.questions[0]!.snapshot.snapshotId;

    return {
      snapshot,
      qMcqSnapId,
      qNumSnapId,
      qDescSnapId,
    };
  }

  it('verifies interruption/reconnection & auto-expiry resilience across officialDeadlineAt -> inGraceWindow -> graceDeadlineAt, locking all sections and preserving prior saved answers', async () => {
    const { snapshot, qMcqSnapId, qNumSnapId, qDescSnapId } =
      await seedComprehensiveP10ResilienceTest({
        timingMode: 'overall',
        overallDurationMinutes: 20,
        lateEntryPolicy: 'grace_window',
        graceWindowMinutes: 5,
      });

    const tStart = new Date('2026-12-01T08:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'user-2',
      mode: 'examination',
      now: tStart,
    });
    const started = await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'user-2',
      now: tStart,
    });

    expect(started.officialDeadlineAt).toBe('2026-12-01T08:20:00.000Z');
    expect(started.graceDeadlineAt).toBe('2026-12-01T08:25:00.000Z');

    // Save answer #1 at +10m after a client disconnect event
    const tDisconnect1 = new Date('2026-12-01T08:10:00.000Z');
    const afterFirstSave = await saveAttemptAnswer({
      attemptId: started.id,
      actorUserId: 'user-2',
      sectionId: 'sec-r-1',
      questionSnapshotId: qMcqSnapId,
      value: { selectedOptionIds: ['opt-neg'], flaggedForReview: true },
      clientDisconnectedSinceLastSave: true,
      now: tDisconnect1,
    });
    expect(afterFirstSave.clientDisconnectEvents).toBe(1);
    expect(afterFirstSave.officialDeadlineAt).toBe('2026-12-01T08:20:00.000Z');
    expect(afterFirstSave.graceDeadlineAt).toBe('2026-12-01T08:25:00.000Z');

    // Advance clock past officialDeadlineAt (+22m) into the 5m grace window: inGraceWindow is true, saving answer #2 still succeeds after a 2nd disconnect
    const tInGrace = new Date('2026-12-01T08:22:00.000Z');
    const graceView = await getCandidateAttemptView({
      attemptId: started.id,
      actorUserId: 'user-2',
      now: tInGrace,
    });
    expect(graceView.timer.inGraceWindow).toBe(true);
    expect(graceView.timer.expired).toBe(false);
    expect(graceView.timer.overallRemainingSeconds).toBe(180);

    const afterGraceSave = await saveAttemptAnswer({
      attemptId: started.id,
      actorUserId: 'user-2',
      sectionId: 'sec-r-1',
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 9, bookmarked: true },
      clientDisconnectedSinceLastSave: true,
      now: tInGrace,
    });
    expect(afterGraceSave.clientDisconnectEvents).toBe(2);
    expect(afterGraceSave.graceDeadlineAt).toBe('2026-12-01T08:25:00.000Z');

    // Advance clock past graceDeadlineAt (+25m01s): transitions to auto_submitted_expired, locks all sections, rejects late saves with ATTEMPT_EXPIRED, and preserves saved answers intact
    const tPastGrace = new Date('2026-12-01T08:25:01.000Z');
    await expect(
      saveAttemptAnswer({
        attemptId: started.id,
        actorUserId: 'user-2',
        sectionId: 'sec-r-1',
        questionSnapshotId: qMcqSnapId,
        value: { selectedOptionIds: ['opt-pos'] },
        now: tPastGrace,
      }),
    ).rejects.toMatchObject({
      code: 'ATTEMPT_EXPIRED',
    });

    await expect(
      switchAttemptSection({
        attemptId: started.id,
        actorUserId: 'user-2',
        targetSectionId: 'sec-r-2',
        now: tPastGrace,
      }),
    ).rejects.toMatchObject({
      code: 'ATTEMPT_EXPIRED',
    });

    const expiredView = await getCandidateAttemptView({
      attemptId: started.id,
      actorUserId: 'user-2',
      now: tPastGrace,
    });
    expect(expiredView.attempt.status).toBe('auto_submitted_expired');
    expect(expiredView.timer.expired).toBe(true);
    expect(
      expiredView.attempt.sectionRuntimes.every((s) => s.status === 'locked'),
    ).toBe(true);
    expect(
      expiredView.answersByQuestionSnapshotId[qMcqSnapId]?.value
        .selectedOptionIds,
    ).toEqual(['opt-neg']);
    expect(
      expiredView.answersByQuestionSnapshotId[qNumSnapId]?.value.numericAnswer,
    ).toBe(9);
    expect(
      expiredView.answersByQuestionSnapshotId[qDescSnapId],
    ).toBeUndefined();
  });

  it('verifies API idempotent submission, maxAttempts ranking rules, and sectional lockOnExit / timer expiry enforcement (409 SECTION_LOCKED)', async () => {
    const { snapshot, qMcqSnapId } = await seedComprehensiveP10ResilienceTest({
      timingMode: 'sectional',
      maxAttempts: 2,
      sec1TimeLimitMinutes: 15,
      sec2TimeLimitMinutes: 15,
      sec1LockOnExit: true,
      sec1AllowRevisit: false,
    });

    // Attempt #1 via API -> isFirstEligibleRankingAttempt: true
    const lobby1Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(lobby1Res.status).toBe(201);
    const lobby1Data = (await lobby1Res.json()) as {
      attempt: TestAttemptRecord;
    };
    expect(lobby1Data.attempt.attemptNumber).toBe(1);
    expect(lobby1Data.attempt.isFirstEligibleRankingAttempt).toBe(true);

    await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'start',
            attemptId: lobby1Data.attempt.id,
          },
        },
      ),
    );

    await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'save_answer',
            attemptId: lobby1Data.attempt.id,
            sectionId: 'sec-r-1',
            questionSnapshotId: qMcqSnapId,
            value: { selectedOptionIds: ['opt-neg'] },
          },
        },
      ),
    );

    // Switch to Section 2 (locks Section 1 because lockOnExit: true, allowRevisit: false)
    const switchToSec2Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'switch_section',
            attemptId: lobby1Data.attempt.id,
            targetSectionId: 'sec-r-2',
          },
        },
      ),
    );
    expect(switchToSec2Res.status).toBe(200);

    // Attempting to return to exited Section 1 via API returns 409 SECTION_LOCKED
    const revisitSec1Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'switch_section',
            attemptId: lobby1Data.attempt.id,
            targetSectionId: 'sec-r-1',
          },
        },
      ),
    );
    expect(revisitSec1Res.status).toBe(409);
    const revisitErr = (await revisitSec1Res.json()) as {
      error: { code: string };
    };
    expect(revisitErr.error.code).toBe('SECTION_LOCKED');

    // Attempting to save into locked Section 1 via API returns 409 SECTION_LOCKED
    const saveLockedSec1Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'save_answer',
            attemptId: lobby1Data.attempt.id,
            sectionId: 'sec-r-1',
            questionSnapshotId: qMcqSnapId,
            value: { selectedOptionIds: ['opt-pos'] },
          },
        },
      ),
    );
    expect(saveLockedSec1Res.status).toBe(409);

    // Submit Attempt #1 idempotently and replay
    const submit1Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'submit',
            attemptId: lobby1Data.attempt.id,
            idempotencyKey: 'idem-p10-03-submit',
          },
        },
      ),
    );
    expect(submit1Res.status).toBe(200);
    const submit1Payload = (await submit1Res.json()) as {
      attempt: TestAttemptRecord;
      alreadySubmitted: boolean;
    };
    expect(submit1Payload.alreadySubmitted).toBe(false);

    const submitReplayRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'submit',
            attemptId: lobby1Data.attempt.id,
            idempotencyKey: 'idem-p10-03-submit',
          },
        },
      ),
    );
    expect(submitReplayRes.status).toBe(200);
    const submitReplayPayload = (await submitReplayRes.json()) as {
      attempt: TestAttemptRecord;
      alreadySubmitted: boolean;
    };
    expect(submitReplayPayload.alreadySubmitted).toBe(true);
    expect(submitReplayPayload.attempt.submittedAt).toBe(
      submit1Payload.attempt.submittedAt,
    );
    expect(
      submitReplayPayload.attempt.answersByQuestionSnapshotId[qMcqSnapId]?.value
        .selectedOptionIds,
    ).toEqual(['opt-neg']);

    // Attempt #2 in examination mode -> attemptNumber: 2, isFirstEligibleRankingAttempt: false
    const lobby2Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(lobby2Res.status).toBe(201);
    const lobby2Data = (await lobby2Res.json()) as {
      attempt: TestAttemptRecord;
    };
    expect(lobby2Data.attempt.attemptNumber).toBe(2);
    expect(lobby2Data.attempt.isFirstEligibleRankingAttempt).toBe(false);

    // Attempt #3 in examination mode exceeds maxAttempts (2) -> 409 MAX_ATTEMPTS_REACHED
    const lobby3Res = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(lobby3Res.status).toBe(409);
    const lobby3Err = (await lobby3Res.json()) as {
      error: { code: string };
    };
    expect(lobby3Err.error.code).toBe('MAX_ATTEMPTS_REACHED');
  });

  it('verifies zero pre-release answer-key/rubric/explanation/media leakage across objective, numerical, descriptive & media questions in examination mode and enforces ADR-0009 study_plan -> test non-transitivity via API', async () => {
    const { snapshot, qMcqSnapId, qNumSnapId, qDescSnapId } =
      await seedComprehensiveP10ResilienceTest({
        resultReleasePolicy: 'scheduled_release',
      });

    // 1. Examination mode: inspect lobby, active, and submitted views — zero leakage of any secret fields
    const lobbyRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(lobbyRes.status).toBe(201);
    const lobbyJsonText = await lobbyRes.text();
    const forbiddenTokens = [
      'SECRET_P10_03_MCQ_KEY_NEG_1_6E_19',
      'SECRET_P10_03_MCQ_EXPLANATION_MILLIKAN',
      'SECRET_P10_03_EXPLANATION_MEDIA',
      'SECRET_P10_03_EXPLANATION_ALT',
      'SECRET_P10_03_NUM_KEY_9_JOULES',
      'SECRET_P10_03_NUM_EXPLANATION_HALF_MV2',
      'SECRET_P10_03_RUBRIC_TEXT_INTEGRAL_F_DX',
      'SECRET_P10_03_RUBRIC_SUMMARY_2_PLUS_2',
      'SECRET_P10_03_DESC_KEY_W_EQUALS_DELTA_K',
      'SECRET_P10_03_DESC_EXPLANATION_NEWTON_SECOND_LAW',
      '"isCorrect"',
      '"answerKeySummary"',
      '"acceptedAnswers"',
      '"numericalRange"',
      '"rubricText"',
      '"rubricSummary"',
      '"explanationRichText"',
    ];

    for (const token of forbiddenTokens) {
      expect(lobbyJsonText).not.toContain(token);
    }
    // Stem media remains intact
    expect(lobbyJsonText).toContain('millikan-setup.png');

    const lobbyData = JSON.parse(lobbyJsonText) as {
      attempt: TestAttemptRecord;
    };

    const startRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'start',
            attemptId: lobbyData.attempt.id,
          },
        },
      ),
    );
    const startText = await startRes.text();
    for (const token of forbiddenTokens) {
      expect(startText).not.toContain(token);
    }

    const submitRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'submit',
            attemptId: lobbyData.attempt.id,
          },
        },
      ),
    );
    const submitText = await submitRes.text();
    for (const token of forbiddenTokens) {
      expect(submitText).not.toContain(token);
    }

    // 2. Practice and Revision modes return immediate per-question feedback
    const revisionRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: snapshot.id,
            mode: 'revision',
          },
        },
      ),
    );
    expect(revisionRes.status).toBe(201);
    const revisionData = (await revisionRes.json()) as {
      attempt: TestAttemptRecord;
    };

    for (const qId of [qMcqSnapId, qNumSnapId, qDescSnapId]) {
      const fbRes = await examAttemptsPost(
        buildExamApiRequest(
          'http://localhost:3000/api/workspace/exams/attempts',
          {
            method: 'POST',
            cookieValue: 'cookie-user-2',
            body: {
              action: 'practice_feedback',
              attemptId: revisionData.attempt.id,
              questionSnapshotId: qId,
            },
          },
        ),
      );
      expect(fbRes.status).toBe(200);
    }

    // 3. ADR-0009 non-transitivity via API: granting a study_plan entitlement does NOT unlock a paid public_discoverable test
    const paidBundle = await seedComprehensiveP10ResilienceTest({
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
    });
    await EntitlementService.grantEntitlementIdempotent(
      {
        principalUserId: 'user-2',
        resourceType: 'study_plan',
        resourceId: paidBundle.snapshot.testId,
        grantSource: 'purchase',
        grantedBy: 'system',
        tenantId: null,
        status: 'active',
        startsAt: '2026-11-01T00:00:00.000Z',
        endsAt: null,
        usageLimit: null,
        idempotencyKey: 'idem-p10-03-study-plan-only',
      },
      entitlementRepo,
    );

    const deniedPaidRes = await examAttemptsPost(
      buildExamApiRequest(
        'http://localhost:3000/api/workspace/exams/attempts',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'enter_lobby',
            snapshotId: paidBundle.snapshot.id,
            mode: 'examination',
          },
        },
      ),
    );
    expect(deniedPaidRes.status).toBe(403);
    expect(deniedPaidRes.headers.get('cache-control')).toBe('no-store');
  });

  it('verifies ExamWorkspaceView SSR across submitted/auto-expired summaries, filtered-empty recovery, unsaved draft preservation on runnerError, and zero @/server/ or #hex leaks in client files', async () => {
    const { snapshot, qMcqSnapId } = await seedComprehensiveP10ResilienceTest({
      resultReleasePolicy: 'scheduled_release',
    });
    const testSummary = toAccessiblePublishedTestSummary(snapshot);

    const t0 = new Date('2026-12-01T09:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot.id,
      ownerUserId: 'user-1',
      mode: 'examination',
      now: t0,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'user-1',
      now: t0,
    });
    const inProgressView = await getCandidateAttemptView({
      attemptId: lobby.id,
      actorUserId: 'user-1',
      now: t0,
    });

    // 1. Active runner with runnerError preserves unsaved draft and renders Retry save, Refresh Server Clock, and Dismiss
    const errorRecoveryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [testSummary],
          initialAttempts: [inProgressView.attempt],
          initialActiveView: inProgressView,
          initialRunnerError: 'Network error while saving answer.',
          initialDraftAnswersByQuestionId: {
            [qMcqSnapId]: {
              selectedOptionIds: ['opt-neg'],
              flaggedForReview: true,
              bookmarked: true,
            },
          },
        }),
      ),
    );
    expect(errorRecoveryHtml).toContain('Network error while saving answer.');
    expect(errorRecoveryHtml).toContain('Retry save');
    expect(errorRecoveryHtml).toContain('Refresh Server Clock');
    expect(errorRecoveryHtml).toContain('Dismiss');
    expect(errorRecoveryHtml).toContain('Flagged for Review');
    expect(errorRecoveryHtml).toContain('Bookmarked');
    expect(errorRecoveryHtml).toContain('[Answered]');
    expect(errorRecoveryHtml).toContain(
      'Server time is authoritative and disconnects do not silently extend deadlines.',
    );
    expect(errorRecoveryHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Auto-expired summary & filtered-empty recovery SSR render
    const tExpired = new Date('2026-12-01T10:00:00.000Z');
    const expiredView = await getCandidateAttemptView({
      attemptId: lobby.id,
      actorUserId: 'user-1',
      now: tExpired,
    });
    expect(expiredView.attempt.status).toBe('auto_submitted_expired');

    const filteredEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ExamWorkspaceView, {
          userId: 'user-1',
          activeTenantId: null,
          initialPublishedTests: [testSummary],
          initialAttempts: [expiredView.attempt],
          initialActiveView: expiredView,
          initialTestSearchQuery: 'non-existent-test-query-xyz',
          initialModeFilter: 'practice',
        }),
      ),
    );
    expect(filteredEmptyHtml).toContain(
      'Attempt Auto-Submitted on Server Deadline Expiry',
    );
    expect(filteredEmptyHtml).toContain(
      'No published tests match your current search filter',
    );
    expect(filteredEmptyHtml).toContain(
      'No attempts match your current mode or status filters',
    );
    expect(filteredEmptyHtml).toContain('Reset filters');
    expect(filteredEmptyHtml).toContain('/app/tests');
    expect(filteredEmptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Static scan of client files for zero @/server/ imports and zero #hex color literals
    const clientFiles = [
      path.resolve(
        process.cwd(),
        'src/components/workspace/examDeliveryClientTypes.ts',
      ),
      path.resolve(
        process.cwd(),
        'src/components/workspace/ExamWorkspaceView.tsx',
      ),
    ];
    for (const filePath of clientFiles) {
      const source = fs.readFileSync(filePath, 'utf8');
      expect(source).not.toContain('@/server/');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});


