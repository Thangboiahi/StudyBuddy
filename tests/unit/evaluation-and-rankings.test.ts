import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GET as evaluationsGet,
  POST as evaluationsPost,
} from '@/app/api/workspace/results/evaluations/route';
import { GET as rankingsGet } from '@/app/api/workspace/results/rankings/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { ResultsAnalyticsView } from '@/components/workspace/ResultsAnalyticsView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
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
  grantEntitlementIdempotent,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  computeOfficialRankingBoard,
  evaluateSubmittedAttempt,
  getCandidateResultView,
  listEvaluationsForTest,
  recalculateAttemptEvaluation,
  recordAiRubricEvaluation,
  recordHumanEvaluationReview,
  releaseEvaluationResult,
  setEvaluationRepositoryForTesting,
} from '@/server/evaluation/evaluation-service';
import { FirestoreEvaluationRepository } from '@/server/evaluation/firestore-evaluation-repository';
import { MemoryEvaluationRepository } from '@/server/evaluation/memory-evaluation-repository';
import { buildAttemptAnalytics } from '@/server/evaluation/scoring-engine';
import { EvaluationRepositoryError } from '@/server/evaluation/types';
import {
  enterWaitingLobby,
  saveAttemptAnswer,
  setAttemptRepositoryForTesting,
  startAttemptFromLobby,
  submitAttemptIdempotent,
  switchAttemptSection,
} from '@/server/exam-delivery/exam-delivery-service';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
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

describe('Phase 11 (P11-01): Evaluation Engine, Result Release, Rankings & Recalculation Audit Core Contracts', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('scores objective questions deterministically across single/multi MCQ, True/False, Fill-in-Blank, Numerical with tolerance, Ordering, Assertion-Reason, and Match-the-Following, applying negative marks ONLY to wrong answers and never to unattempted items', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-obj',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Objective Evaluation Bank',
    });

    const qSingle = await createQuestionEntry({
      id: 'q-single',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Select the SI unit of force.',
      options: [
        { id: 'opt-n', label: 'A', text: 'Newton', isCorrect: true },
        { id: 'opt-j', label: 'B', text: 'Joule', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Mechanics',
    });

    const qMulti = await createQuestionEntry({
      id: 'q-multi',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'multiple_choice_mcq',
      stemRichText: 'Select all prime numbers below 5.',
      options: [
        { id: 'opt-2', label: 'A', text: '2', isCorrect: true },
        { id: 'opt-3', label: 'B', text: '3', isCorrect: true },
        { id: 'opt-4', label: 'C', text: '4', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 2,
      difficulty: 'medium',
      sourceAttribution: 'Number Theory',
    });

    const qTf = await createQuestionEntry({
      id: 'q-tf',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'true_false',
      stemRichText: 'Light travels faster in vacuum than in glass.',
      options: [
        { id: 'opt-t', label: 'T', text: 'True', isCorrect: true },
        { id: 'opt-f', label: 'F', text: 'False', isCorrect: false },
      ],
      marks: 2,
      negativeMarks: 0.5,
      difficulty: 'easy',
      sourceAttribution: 'Optics',
    });

    const qFib = await createQuestionEntry({
      id: 'q-fib',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'fill_in_blank',
      stemRichText: 'Chemical symbol for gold is ____.',
      answerKeySummary: 'Au | gold',
      marks: 3,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Chemistry',
    });

    const qNum = await createQuestionEntry({
      id: 'q-num',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'numerical',
      stemRichText: 'Value of g on Earth (m/s^2).',
      answerKeySummary: '9.8 ± 0.05',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
      sourceAttribution: 'Mechanics',
    });

    const qOrder = await createQuestionEntry({
      id: 'q-order',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'ordering',
      stemRichText: 'Order planets from closest to farthest from the Sun.',
      options: [
        { id: 'ord-1', label: 'A', text: 'Mercury', orderIndex: 1 },
        { id: 'ord-2', label: 'B', text: 'Venus', orderIndex: 2 },
        { id: 'ord-3', label: 'C', text: 'Earth', orderIndex: 3 },
      ],
      marks: 3,
      negativeMarks: 1,
      difficulty: 'medium',
      sourceAttribution: 'Astronomy',
    });

    const qMatch = await createQuestionEntry({
      id: 'q-match',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'match_the_following',
      stemRichText: 'Match physical quantities with units.',
      options: [
        { id: 'm-1', label: 'A', text: 'Power', matchTarget: 'Watt' },
        { id: 'm-2', label: 'B', text: 'Pressure', matchTarget: 'Pascal' },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'hard',
      sourceAttribution: 'Mechanics',
    });

    const qAssertionReason = await createQuestionEntry({
      id: 'q-ar',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'assertion_reason',
      stemRichText:
        'Assertion: Ice floats on water. Reason: Density of ice is lower than liquid water.',
      options: [
        {
          id: 'ar-a',
          label: 'A',
          text: 'Both A and R are true and R explains A',
          isCorrect: true,
        },
        {
          id: 'ar-b',
          label: 'B',
          text: 'Both A and R are true but R does not explain A',
          isCorrect: false,
        },
      ],
      marks: 2,
      negativeMarks: 0.5,
      difficulty: 'medium',
      sourceAttribution: 'Thermodynamics',
    });

    const qUnattempted = await createQuestionEntry({
      id: 'q-unattempted',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Unattempted question with negative marks.',
      options: [
        { id: 'u-1', label: 'A', text: 'Alpha', isCorrect: true },
        { id: 'u-2', label: 'B', text: 'Beta', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 2,
      difficulty: 'hard',
      sourceAttribution: 'Mechanics',
    });

    const draft = await createTestDraft({
      id: 'test-p11-obj',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Comprehensive Objective Test',
      overallDurationMinutes: 30,
      resultReleasePolicy: 'immediate_after_submission',
      sections: [
        {
          id: 'sec-obj-1',
          title: 'Section 1',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qSingle.id, mandatory: true },
            { bankId: bank.id, questionId: qMulti.id, mandatory: true },
            { bankId: bank.id, questionId: qTf.id, mandatory: true },
            { bankId: bank.id, questionId: qFib.id, mandatory: true },
          ],
        },
        {
          id: 'sec-obj-2',
          title: 'Section 2',
          order: 2,
          questionRefs: [
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
            { bankId: bank.id, questionId: qOrder.id, mandatory: true },
            { bankId: bank.id, questionId: qMatch.id, mandatory: true },
            { bankId: bank.id, questionId: qAssertionReason.id, mandatory: true },
            { bankId: bank.id, questionId: qUnattempted.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'author-1');
    const sec1 = requireDefined(published.sections[0], 'section 1');
    const sec2 = requireDefined(published.sections[1], 'section 2');
    const sec1Questions = sec1.questions;
    const sec2Questions = sec2.questions;

    const lobbyTime = new Date('2026-12-01T10:00:00.000Z');
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: lobbyTime,
    });
    const startedTime = new Date('2026-12-01T10:01:00.000Z');
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: startedTime,
    });

    // Reject evaluation before submission
    await expect(
      evaluateSubmittedAttempt({
        attemptId: lobby.id,
        actorUserId: 'learner-1',
      }),
    ).rejects.toMatchObject({
      code: 'ATTEMPT_NOT_SUBMITTED',
    });

    // Save Section 1 answers:
    // 1. qSingle: Correct (+4)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-1',
      questionSnapshotId: requireDefined(sec1Questions[0], 'sec1 q0').snapshot
        .snapshotId,
      value: { selectedOptionIds: ['opt-n'] },
      now: startedTime,
    });
    // 2. qMulti: Incorrect — only selected 1 of 2 primes (-2 negative marks)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-1',
      questionSnapshotId: requireDefined(sec1Questions[1], 'sec1 q1').snapshot
        .snapshotId,
      value: { selectedOptionIds: ['opt-2'] },
      now: startedTime,
    });
    // 3. qTf: Correct (+2)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-1',
      questionSnapshotId: requireDefined(sec1Questions[2], 'sec1 q2').snapshot
        .snapshotId,
      value: { selectedOptionIds: ['opt-t'] },
      now: startedTime,
    });
    // 4. qFib: Correct case-insensitive (+3)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-1',
      questionSnapshotId: requireDefined(sec1Questions[3], 'sec1 q3').snapshot
        .snapshotId,
      value: { textAnswer: 'au' },
      now: startedTime,
    });

    // Switch to Section 2
    await switchAttemptSection({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      targetSectionId: 'sec-obj-2',
      now: startedTime,
    });

    // 5. qNum: Correct within tolerance 9.8 ± 0.05 (+4)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-2',
      questionSnapshotId: requireDefined(sec2Questions[0], 'sec2 q0').snapshot
        .snapshotId,
      value: { numericAnswer: 9.83 },
      now: startedTime,
    });
    // 6. qOrder: Correct sequence (+3)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-2',
      questionSnapshotId: requireDefined(sec2Questions[1], 'sec2 q1').snapshot
        .snapshotId,
      value: { orderedIds: ['ord-1', 'ord-2', 'ord-3'] },
      now: startedTime,
    });
    // 7. qMatch: Correct pairs (+4)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-2',
      questionSnapshotId: requireDefined(sec2Questions[2], 'sec2 q2').snapshot
        .snapshotId,
      value: {
        matchedPairs: [
          { leftId: 'm-1', rightId: 'Watt' },
          { leftId: 'm-2', rightId: 'Pascal' },
        ],
      },
      now: startedTime,
    });
    // 8. qAssertionReason: Correct (+2)
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-obj-2',
      questionSnapshotId: requireDefined(sec2Questions[3], 'sec2 q3').snapshot
        .snapshotId,
      value: { selectedOptionIds: ['ar-a'] },
      now: startedTime,
    });
    // 9. qUnattempted: left unattempted (0 marks, 0 negative deduction)
    const unattemptedSnapId = requireDefined(sec2Questions[4], 'sec2 q4')
      .snapshot.snapshotId;

    const submitTime = new Date('2026-12-01T10:11:00.000Z'); // 600s elapsed
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      idempotencyKey: 'idem-p11-obj',
      now: submitTime,
    });

    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: submitTime,
    });

    // Expected marks: +4 - 2 + 2 + 3 + 4 + 3 + 4 + 2 + 0 = 20 / 30
    expect(evaluation.totalObtainedMarks).toBe(20);
    expect(evaluation.totalMaxMarks).toBe(30);
    expect(evaluation.totalNegativeMarks).toBe(2);
    expect(evaluation.timeSpentSeconds).toBe(600);
    expect(evaluation.evaluationStatus).toBe('finalized');
    expect(evaluation.releaseStatus).toBe('released');

    // Verify unattempted item received 0 negative deduction
    const unattemptedEntry = evaluation.questionEvaluations.find(
      (e) => e.questionSnapshotId === unattemptedSnapId,
    );
    expect(unattemptedEntry?.deterministicOutcome).toEqual({
      status: 'unattempted',
      awardedMarks: 0,
      negativeDeduction: 0,
    });

    // Verify analytics breakdown
    const analytics = buildAttemptAnalytics(evaluation, published);
    expect(analytics.totalObtainedMarks).toBe(20);
    expect(analytics.negativeMarkingImpact).toBe(2);
    expect(analytics.sections).toHaveLength(2);
    const analyticsSec1 = requireDefined(analytics.sections[0], 'analytics sec1');
    const analyticsSec2 = requireDefined(analytics.sections[1], 'analytics sec2');
    expect(analyticsSec1.obtainedMarks).toBe(7); // 4 - 2 + 2 + 3
    expect(analyticsSec1.negativeMarks).toBe(2);
    expect(analyticsSec2.obtainedMarks).toBe(13); // 4 + 3 + 4 + 2 + 0
    expect(analyticsSec2.unattemptedCount).toBe(1);
    expect(analytics.difficultyBreakdown.length).toBeGreaterThanOrEqual(3);
    expect(analytics.topicBreakdown.some((t) => t.topicKey === 'Mechanics')).toBe(
      true,
    );
  });

  it('preserves original answer, AI rubric evaluation, and human corrections independently and guarantees AI NEVER silently overwrites teacher/examiner marks', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-desc',
      scope: 'personal',
      ownerUserId: 'teacher-1',
      title: 'Descriptive Rubric Bank',
    });

    const qEssay = await createQuestionEntry({
      id: 'q-essay-1',
      bankId: bank.id,
      ownerUserId: 'teacher-1',
      questionType: 'short_answer',
      stemRichText: 'Explain the First Law of Thermodynamics.',
      rubricText:
        '4 marks for energy conservation; 4 marks for dU = Q - W sign convention; 2 marks for physical example.',
      answerKeySummary: 'dU = Q - W (Conservation of internal energy)',
      explanationRichText:
        'Internal energy change equals heat added minus work done.',
      marks: 10,
      negativeMarks: 0,
      difficulty: 'medium',
      evaluationMethod: 'ai_assisted_rubric',
    });

    const draft = await createTestDraft({
      id: 'test-p11-desc',
      workspaceScope: 'public',
      ownerUserId: 'teacher-1',
      title: 'Thermodynamics Descriptive Assessment',
      overallDurationMinutes: 20,
      evaluationMode: 'hybrid',
      resultReleasePolicy: 'manual_after_review',
      sections: [
        {
          id: 'sec-desc-1',
          title: 'Descriptive Section',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qEssay.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'teacher-1');
    const essaySnapId = requireDefined(
      requireDefined(published.sections[0], 'desc section').questions[0],
      'essay question',
    ).snapshot.snapshotId;

    const tLobby = new Date('2026-12-01T10:00:00.000Z');
    const tStart = new Date('2026-12-01T10:02:00.000Z');
    const tSubmit = new Date('2026-12-01T10:08:00.000Z');

    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-2',
      mode: 'examination',
      now: tLobby,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-2',
      now: tStart,
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-2',
      sectionId: 'sec-desc-1',
      questionSnapshotId: essaySnapId,
      value: {
        textAnswer:
          'Energy cannot be created or destroyed; dU = Q - W for a closed thermodynamic cycle.',
      },
      now: tStart,
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-2',
      now: tSubmit,
    });

    const initialEval = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'learner-2',
    });
    expect(initialEval.evaluationStatus).toBe('pending_review');
    expect(initialEval.releaseStatus).toBe('unreleased');
    const initialEntry = requireDefined(
      initialEval.questionEvaluations[0],
      'initial eval entry',
    );
    expect(initialEntry.finalSource).toBe('ungraded');
    expect(initialEntry.needsHumanReview).toBe(true);

    // Unauthorized learner cannot inject AI rubric evaluation -> FORBIDDEN
    await expect(
      recordAiRubricEvaluation({
        evaluationId: initialEval.id,
        questionSnapshotId: essaySnapId,
        actorUserId: 'learner-2',
        suggestedMarks: 10,
        confidenceScore: 0.99,
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    // 1. Record low-confidence AI evaluation first (confidenceScore 0.62 < 0.75 -> flaggedForHumanReview: true)
    const afterLowConfAi = await recordAiRubricEvaluation({
      evaluationId: initialEval.id,
      questionSnapshotId: essaySnapId,
      actorUserId: 'teacher-1',
      suggestedMarks: 6,
      confidenceScore: 0.62,
      rubricMatches: ['Energy conservation', 'dU = Q - W'],
    });
    expect(afterLowConfAi.evaluationStatus).toBe('ai_evaluated_needs_review');
    const lowConfEntry = requireDefined(
      afterLowConfAi.questionEvaluations[0],
      'low conf entry',
    );
    expect(lowConfEntry.aiEvaluation?.flaggedForHumanReview).toBe(true);
    expect(lowConfEntry.needsHumanReview).toBe(true);
    expect(afterLowConfAi.totalObtainedMarks).toBe(6);

    // Release is blocked while human review is still required
    await expect(
      releaseEvaluationResult({
        evaluationId: initialEval.id,
        actor: 'teacher-1',
      }),
    ).rejects.toMatchObject({
      code: 'REVIEW_REQUIRED',
    });

    // 2. Teacher records human review awarding 8 marks
    const afterHumanReview1 = await recordHumanEvaluationReview({
      evaluationId: initialEval.id,
      questionSnapshotId: essaySnapId,
      actor: 'teacher-1',
      awardedMarks: 8,
      comment: 'Strong derivation of dU = Q - W; minor omission in example.',
      approved: true,
    });
    expect(afterHumanReview1.totalObtainedMarks).toBe(8);
    expect(afterHumanReview1.evaluationStatus).toBe('finalized');
    const humanEntry1 = requireDefined(
      afterHumanReview1.questionEvaluations[0],
      'human entry 1',
    );
    expect(humanEntry1.finalSource).toBe('human_override');
    expect(humanEntry1.effectiveAwardedMarks).toBe(8);

    // 3. Subsequent AI evaluation runs with suggestedMarks: 4 -> MUST NEVER overwrite human marks (8)!
    const afterLateAi = await recordAiRubricEvaluation({
      evaluationId: initialEval.id,
      questionSnapshotId: essaySnapId,
      actorUserId: 'teacher-1',
      suggestedMarks: 4,
      confidenceScore: 0.95,
      rubricMatches: ['Energy conservation'],
      modelMetadata: 'studybuddy-rubric-evaluator-v2',
    });

    const finalEntry = requireDefined(
      afterLateAi.questionEvaluations[0],
      'final entry',
    );
    // Original learner response preserved
    expect(finalEntry.originalAnswerSnapshot?.textAnswer).toContain(
      'dU = Q - W',
    );
    // AI suggestion preserved independently
    expect(finalEntry.aiEvaluation?.suggestedMarks).toBe(4);
    expect(finalEntry.aiEvaluation?.confidenceScore).toBe(0.95);
    // Human review preserved independently and governs effectiveAwardedMarks
    expect(finalEntry.humanReviews).toHaveLength(1);
    const firstHumanReview = requireDefined(
      finalEntry.humanReviews[0],
      'first human review',
    );
    expect(firstHumanReview.awardedMarks).toBe(8);
    expect(finalEntry.effectiveAwardedMarks).toBe(8);
    expect(finalEntry.finalSource).toBe('human_override');
    expect(afterLateAi.totalObtainedMarks).toBe(8);

    // 4. Second examiner adds an annotation/moderation review awarding 9 marks
    const afterHumanReview2 = await recordHumanEvaluationReview({
      evaluationId: initialEval.id,
      questionSnapshotId: essaySnapId,
      actor: {
        userId: 'moderator-2',
        isAuthorizedExaminer: true,
      },
      awardedMarks: 9,
      comment: 'Moderated +1 mark for closed-cycle precision.',
      approved: true,
    });
    const moderatedEntry = requireDefined(
      afterHumanReview2.questionEvaluations[0],
      'moderated entry',
    );
    expect(moderatedEntry.humanReviews).toHaveLength(2);
    expect(afterHumanReview2.totalObtainedMarks).toBe(9);
  });

  it('enforces resultReleasePolicy gating with zero pre-release leakage of answer keys, rubrics, explanations, or question scores until released', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-release',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Release Gate Bank',
    });

    const qSecret = await createQuestionEntry({
      id: 'q-secret-1',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Which particle mediates the electromagnetic force?',
      options: [
        { id: 'opt-photon', label: 'A', text: 'Photon', isCorrect: true },
        { id: 'opt-gluon', label: 'B', text: 'Gluon', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_P11_PHOTON_ANSWER_KEY',
      explanationRichText: 'SECRET_P11_QED_GAUGE_BOSON_EXPLANATION',
      rubricText: 'SECRET_P11_INTERNAL_RUBRIC_TEXT',
      marks: 5,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    const draft = await createTestDraft({
      id: 'test-p11-release',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Scheduled Release Physics Test',
      overallDurationMinutes: 15,
      resultReleasePolicy: 'scheduled_release',
      sections: [
        {
          id: 'sec-rel-1',
          title: 'Section 1',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qSecret.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'author-1');
    const qSnapId = requireDefined(
      requireDefined(published.sections[0], 'release section').questions[0],
      'release question',
    ).snapshot.snapshotId;

    const tLobby = new Date('2026-12-01T10:00:00.000Z');
    const tStart = new Date('2026-12-01T10:02:00.000Z');
    const tSubmit = new Date('2026-12-01T10:05:00.000Z');

    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: tLobby,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: tStart,
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-rel-1',
      questionSnapshotId: qSnapId,
      value: { selectedOptionIds: ['opt-photon'] },
      now: tStart,
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: tSubmit,
    });

    const evaluation = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
    });
    expect(evaluation.releaseStatus).toBe('unreleased');

    // Candidate result view before release: zero secret tokens or marks breakdown
    const preReleaseView = await getCandidateResultView({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
    });
    expect(preReleaseView.releaseStatus).toBe('unreleased');
    expect(preReleaseView.totalObtainedMarks).toBeUndefined();
    expect(preReleaseView.questionEvaluations).toBeUndefined();
    expect(preReleaseView.releasedQuestions).toBeUndefined();
    expect(preReleaseView.analytics).toBeUndefined();

    const preReleaseSerialized = JSON.stringify(preReleaseView);
    expect(preReleaseSerialized).not.toContain('SECRET_P11_PHOTON_ANSWER_KEY');
    expect(preReleaseSerialized).not.toContain(
      'SECRET_P11_QED_GAUGE_BOSON_EXPLANATION',
    );
    expect(preReleaseSerialized).not.toContain(
      'SECRET_P11_INTERNAL_RUBRIC_TEXT',
    );

    // Learner cannot release their own test results -> FORBIDDEN
    await expect(
      releaseEvaluationResult({
        evaluationId: evaluation.id,
        actor: 'learner-1',
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    // Author releases evaluation result
    const released = await releaseEvaluationResult({
      evaluationId: evaluation.id,
      actor: 'author-1',
    });
    expect(released.releaseStatus).toBe('released');

    const postReleaseView = await getCandidateResultView({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
    });
    expect(postReleaseView.releaseStatus).toBe('released');
    expect(postReleaseView.totalObtainedMarks).toBe(5);
    const firstReleased = requireDefined(
      postReleaseView.releasedQuestions?.[0],
      'first released question',
    );
    expect(firstReleased.answerKeySummary).toBe('SECRET_P11_PHOTON_ANSWER_KEY');
    expect(firstReleased.explanationRichText).toBe(
      'SECRET_P11_QED_GAUGE_BOSON_EXPLANATION',
    );
  });

  it('enforces first-eligible-attempt official rankings, deterministic tie-breaking, participant thresholds, anonymous masking, and ranking visibility rules', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-rank',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Ranking Bank',
    });

    const q1 = await createQuestionEntry({
      id: 'q-rank-1',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Q1 (6 marks)',
      options: [
        { id: 'r1-a', label: 'A', text: 'Correct', isCorrect: true },
        { id: 'r1-b', label: 'B', text: 'Wrong', isCorrect: false },
      ],
      marks: 6,
      negativeMarks: 0,
      difficulty: 'easy',
    });

    const q2 = await createQuestionEntry({
      id: 'q-rank-2',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Q2 (4 marks)',
      options: [
        { id: 'r2-a', label: 'A', text: 'Correct', isCorrect: true },
        { id: 'r2-b', label: 'B', text: 'Wrong', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    const draft = await createTestDraft({
      id: 'test-p11-rank',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Competitive Ranking Exam',
      overallDurationMinutes: 30,
      maxAttempts: 3,
      resultReleasePolicy: 'immediate_after_submission',
      rankingVisibility: 'anonymous',
      sections: [
        {
          id: 'sec-rank-1',
          title: 'Main Section',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: q1.id, mandatory: true },
            { bankId: bank.id, questionId: q2.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'author-1');
    const rankSec = requireDefined(published.sections[0], 'rank section');
    const q1SnapId = requireDefined(rankSec.questions[0], 'rank q1').snapshot
      .snapshotId;
    const q2SnapId = requireDefined(rankSec.questions[1], 'rank q2').snapshot
      .snapshotId;

    async function runExamAttempt(params: {
      userId: string;
      mode?: 'examination' | 'practice';
      answerQ1Correct: boolean;
      answerQ2Correct: boolean;
      startIso: string;
      submitIso: string;
    }) {
      const startMs = Date.parse(params.startIso);
      const lobby = await enterWaitingLobby({
        publishedSnapshotId: published.id,
        ownerUserId: params.userId,
        mode: params.mode ?? 'examination',
        now: new Date(startMs - 120_000),
      });
      await startAttemptFromLobby({
        attemptId: lobby.id,
        actorUserId: params.userId,
        now: new Date(startMs),
      });
      if (params.answerQ1Correct) {
        await saveAttemptAnswer({
          attemptId: lobby.id,
          actorUserId: params.userId,
          sectionId: 'sec-rank-1',
          questionSnapshotId: q1SnapId,
          value: { selectedOptionIds: ['r1-a'] },
          now: new Date(params.startIso),
        });
      }
      if (params.answerQ2Correct) {
        await saveAttemptAnswer({
          attemptId: lobby.id,
          actorUserId: params.userId,
          sectionId: 'sec-rank-1',
          questionSnapshotId: q2SnapId,
          value: { selectedOptionIds: ['r2-a'] },
          now: new Date(params.startIso),
        });
      }
      await submitAttemptIdempotent({
        attemptId: lobby.id,
        actorUserId: params.userId,
        now: new Date(params.submitIso),
      });
      return evaluateSubmittedAttempt({
        attemptId: lobby.id,
        actorUserId: params.userId,
        now: new Date(params.submitIso),
      });
    }

    // Learner A: Attempt #1 (first eligible ranking attempt) scores 6 in 300s
    const evalA1 = await runExamAttempt({
      userId: 'learner-A',
      answerQ1Correct: true,
      answerQ2Correct: false,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:05:00.000Z',
    });
    expect(evalA1.isFirstEligibleRankingAttempt).toBe(true);
    expect(evalA1.totalObtainedMarks).toBe(6);

    // Learner A: Attempt #2 (repeat exam attempt) scores 10 in 120s -> must NOT replace Attempt #1!
    const evalA2 = await runExamAttempt({
      userId: 'learner-A',
      answerQ1Correct: true,
      answerQ2Correct: true,
      startIso: '2026-12-01T11:00:00.000Z',
      submitIso: '2026-12-01T11:02:00.000Z',
    });
    expect(evalA2.isFirstEligibleRankingAttempt).toBe(false);
    expect(evalA2.totalObtainedMarks).toBe(10);

    // Learner D: Practice mode attempt scores 10 in 60s -> must NEVER enter official rankings!
    const evalDPractice = await runExamAttempt({
      userId: 'learner-D-practice',
      mode: 'practice',
      answerQ1Correct: true,
      answerQ2Correct: true,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:01:00.000Z',
    });
    expect(evalDPractice.isFirstEligibleRankingAttempt).toBe(false);

    // Learner B: Attempt #1 scores 10 in 240s
    await runExamAttempt({
      userId: 'learner-B',
      answerQ1Correct: true,
      answerQ2Correct: true,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:04:00.000Z',
    });

    // Learner C: Attempt #1 scores 6 in 180s (ties Learner A on marks 6 & accuracy 100%, wins tie-breaker on faster time 180s < 300s)
    await runExamAttempt({
      userId: 'learner-C',
      answerQ1Correct: true,
      answerQ2Correct: false,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:03:00.000Z',
    });

    // Compute official ranking board as learner-A
    const board = await computeOfficialRankingBoard({
      testId: draft.id,
      actorUserId: 'learner-A',
      minimumParticipantThreshold: 3,
    });

    expect(board.thresholdMet).toBe(true);
    expect(board.participantCount).toBe(3);
    expect(board.entries).toHaveLength(3);

    const rank1 = requireDefined(board.entries[0], 'rank 1');
    const rank2 = requireDefined(board.entries[1], 'rank 2');
    const rank3 = requireDefined(board.entries[2], 'rank 3');

    // Rank 1: Learner B (10 marks, masked because anonymous & not current user)
    expect(rank1.rank).toBe(1);
    expect(rank1.obtainedMarks).toBe(10);
    expect(rank1.participantUserId).toBeNull();
    expect(rank1.displayLabel).toBe('Anonymous Candidate #1');

    // Rank 2: Learner C (6 marks, 180s, masked)
    expect(rank2.rank).toBe(2);
    expect(rank2.obtainedMarks).toBe(6);
    expect(rank2.timeSpentSeconds).toBe(180);
    expect(rank2.participantUserId).toBeNull();

    // Rank 3: Learner A (6 marks from Attempt #1 — NOT 10 from Attempt #2!, visible to self)
    expect(rank3.rank).toBe(3);
    expect(rank3.obtainedMarks).toBe(6);
    expect(rank3.timeSpentSeconds).toBe(300);
    expect(rank3.isCurrentUser).toBe(true);
    expect(rank3.participantUserId).toBe('learner-A');
    expect(rank3.attemptId).toBe(evalA1.attemptId);

    // Threshold not met when minimumParticipantThreshold = 5
    const belowThresholdBoard = await computeOfficialRankingBoard({
      testId: draft.id,
      actorUserId: 'learner-A',
      minimumParticipantThreshold: 5,
    });
    expect(belowThresholdBoard.thresholdMet).toBe(false);
    expect(belowThresholdBoard.participantCount).toBe(3);
    expect(belowThresholdBoard.entries).toHaveLength(0);
  });

  it('supports auditable recalculation preserving human overrides, enforces cross-user authorization, and fails closed when FirestoreEvaluationRepository is unconfigured', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-recalc',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Recalculation Bank',
    });

    const qNum = await createQuestionEntry({
      id: 'q-recalc-num',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'numerical',
      stemRichText: 'Calculate pi to 2 decimal places.',
      answerKeySummary: '3.14',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'easy',
    });

    const qShort = await createQuestionEntry({
      id: 'q-recalc-short',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'short_answer',
      stemRichText: 'State Archimedes principle.',
      rubricText: 'Upward buoyant force equals weight of displaced fluid.',
      marks: 6,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    const draft = await createTestDraft({
      id: 'test-p11-recalc',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Recalculation Audit Test',
      overallDurationMinutes: 20,
      rankingVisibility: 'disabled',
      sections: [
        {
          id: 'sec-rec-1',
          title: 'Section 1',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
            { bankId: bank.id, questionId: qShort.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'author-1');
    const recSec = requireDefined(published.sections[0], 'recalc section');
    const qNumSnapId = requireDefined(recSec.questions[0], 'recalc num')
      .snapshot.snapshotId;
    const qShortSnapId = requireDefined(recSec.questions[1], 'recalc short')
      .snapshot.snapshotId;

    const tLobby = new Date('2026-12-01T10:00:00.000Z');
    const tStart = new Date('2026-12-01T10:02:00.000Z');
    const tSubmit = new Date('2026-12-01T10:07:00.000Z');

    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: tLobby,
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: tStart,
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-rec-1',
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 3.142 },
      now: tStart,
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-rec-1',
      questionSnapshotId: qShortSnapId,
      value: { textAnswer: 'Buoyant force = weight of displaced fluid.' },
      now: tStart,
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: tSubmit,
    });

    // Initial evaluation with strict tolerance: 3.142 != 3.14 -> 0 marks
    const eval1 = await evaluateSubmittedAttempt({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
    });
    expect(eval1.totalObtainedMarks).toBe(0);

    // Examiner grades short answer = 5 marks
    const eval2 = await recordHumanEvaluationReview({
      evaluationId: eval1.id,
      questionSnapshotId: qShortSnapId,
      actor: 'author-1',
      awardedMarks: 5,
      comment: 'Complete statement.',
      approved: true,
    });
    expect(eval2.totalObtainedMarks).toBe(5);

    // Recalculate with numericalToleranceMap allowing ±0.005 on qNumSnapId:
    // Objective question becomes +4, human override (+5) is preserved -> total 9
    const recalculated = await recalculateAttemptEvaluation({
      evaluationId: eval1.id,
      actor: 'author-1',
      reason: 'Widened numerical tolerance for pi rounding to ±0.005',
      numericalToleranceMap: {
        [qNumSnapId]: 0.005,
      },
    });
    expect(recalculated.totalObtainedMarks).toBe(9);
    expect(recalculated.recalculationHistory).toHaveLength(2);
    expect(recalculated.recalculationHistory[1]).toMatchObject({
      revisionNumber: 2,
      triggeredByUserId: 'author-1',
      previousTotalScore: 5,
      newTotalScore: 9,
      reason: 'Widened numerical tolerance for pi rounding to ±0.005',
    });

    // Disabled ranking visibility throws RANKING_VISIBILITY_DENIED
    await expect(
      computeOfficialRankingBoard({
        testId: draft.id,
        actorUserId: 'learner-1',
      }),
    ).rejects.toMatchObject({
      code: 'RANKING_VISIBILITY_DENIED',
    });

    // Foreign user cannot access learner-1's candidate result view or list evaluations for author-1's test
    await expect(
      getCandidateResultView({
        evaluationId: eval1.id,
        actorUserId: 'foreign-user',
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    await expect(
      listEvaluationsForTest(draft.id, 'foreign-user'),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    const listedByOwner = await listEvaluationsForTest(draft.id, 'author-1');
    expect(listedByOwner).toHaveLength(1);

    // Verify audit events recorded
    const recentAuditEvents = await auditRepo.listRecent(20);
    const eventTypes = recentAuditEvents.map((e) => e.eventType);
    expect(eventTypes).toContain('assessment.evaluation.completed');
    expect(eventTypes).toContain('assessment.evaluation.human_reviewed');
    expect(eventTypes).toContain('assessment.evaluation.recalculated');

    // Fail-closed FirestoreEvaluationRepository when unconfigured
    const firestoreRepo = new FirestoreEvaluationRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.getEvaluationById('eval-1'),
    ).rejects.toBeInstanceOf(EvaluationRepositoryError);
    await expect(
      firestoreRepo.getEvaluationById('eval-1'),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
  });
});

function createResultsSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-examiner-1': {
      uid: 'examiner-1',
      email: 'examiner1@studybuddy.test',
      displayName: 'Examiner One',
    },
    'cookie-examiner-2': {
      uid: 'examiner-2',
      email: 'examiner2@studybuddy.test',
      displayName: 'Examiner Two',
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
    'cookie-learner-3': {
      uid: 'learner-3',
      email: 'learner3@studybuddy.test',
      displayName: 'Learner Three',
    },
    'cookie-learner-4': {
      uid: 'learner-4',
      email: 'learner4@studybuddy.test',
      displayName: 'Learner Four',
    },
    'cookie-foreign-1': {
      uid: 'foreign-1',
      email: 'foreign1@studybuddy.test',
      displayName: 'Foreign User',
    },
  };

  return {
    providerName: 'mock-results-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-learner-1';
    },
    async verifySessionCookie(sessionCookie) {
      const user = users[sessionCookie];
      if (!user) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: user.uid,
        email: user.email,
        emailVerified: true,
        displayName: user.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function buildResultsApiRequest(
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

describe('Phase 11 (P11-02): Evaluation, Result Scorecard, Review & Rankings API Routes & /app/results Workspace UI', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setSessionServiceForTesting(
      createSessionService(createResultsSessionAdapter()),
    );
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setSessionServiceForTesting(null);
  });

  async function seedHybridManualReleaseTest(options?: {
    idSuffix?: string;
    visibility?: 'public_discoverable' | 'private';
    rankingVisibility?: 'public' | 'anonymous' | 'private' | 'disabled';
    resultReleasePolicy?:
      | 'immediate_after_submission'
      | 'scheduled_release'
      | 'manual_after_review';
  }) {
    const suffix = options?.idSuffix ?? 'api';
    const bank = await createQuestionBank({
      id: `bank-p11-02-${suffix}`,
      scope: 'personal',
      ownerUserId: 'examiner-1',
      title: `Results API Bank ${suffix}`,
    });

    const qNum = await createQuestionEntry({
      id: `q-p11-02-num-${suffix}`,
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'numerical',
      stemRichText: 'Enter the speed of light rounded to 2 significant figures (x10^8 m/s).',
      answerKeySummary: '3.0',
      explanationRichText: 'SECRET_P1102_EXPLANATION_SPEED_OF_LIGHT',
      rubricText: 'SECRET_P1102_RUBRIC_NUMERICAL',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Electromagnetism',
    });

    const qEssay = await createQuestionEntry({
      id: `q-p11-02-essay-${suffix}`,
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'short_answer',
      stemRichText: 'Explain Faraday law of electromagnetic induction.',
      answerKeySummary: 'SECRET_P1102_ANSWER_KEY_FARADAY',
      explanationRichText: 'SECRET_P1102_EXPLANATION_FARADAY',
      rubricText: 'SECRET_P1102_RUBRIC_FARADAY_6_MARKS',
      marks: 6,
      negativeMarks: 0,
      difficulty: 'medium',
      evaluationMethod: 'ai_assisted_rubric',
      sourceAttribution: 'Electromagnetism',
    });

    const draft = await createTestDraft({
      id: `test-p11-02-${suffix}`,
      workspaceScope: options?.visibility === 'private' ? 'personal' : 'public',
      visibility: options?.visibility ?? 'public_discoverable',
      ownerUserId: 'examiner-1',
      title: `Electromagnetism Assessment ${suffix}`,
      overallDurationMinutes: 30,
      maxAttempts: 3,
      evaluationMode: 'hybrid',
      resultReleasePolicy: options?.resultReleasePolicy ?? 'manual_after_review',
      rankingVisibility: options?.rankingVisibility ?? 'anonymous',
      sections: [
        {
          id: `sec-p11-02-${suffix}`,
          title: 'Core Physics',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
            { bankId: bank.id, questionId: qEssay.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'examiner-1');
    const sec = requireDefined(published.sections[0], 'p11-02 section');
    const qNumSnapId = requireDefined(sec.questions[0], 'num snap').snapshot
      .snapshotId;
    const qEssaySnapId = requireDefined(sec.questions[1], 'essay snap').snapshot
      .snapshotId;

    return {
      draft,
      published,
      sectionId: sec.id,
      qNumSnapId,
      qEssaySnapId,
    };
  }

  async function submitLearnerAttempt(params: {
    publishedSnapshotId: string;
    sectionId: string;
    qNumSnapId: string;
    qEssaySnapId: string;
    userId: string;
    numericAnswer: number;
    essayAnswer: string;
    startIso: string;
    submitIso: string;
    mode?: 'examination' | 'practice';
  }) {
    const startMs = Date.parse(params.startIso);
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: params.publishedSnapshotId,
      ownerUserId: params.userId,
      mode: params.mode ?? 'examination',
      now: new Date(startMs - 120_000),
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: params.userId,
      now: new Date(startMs),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: params.userId,
      sectionId: params.sectionId,
      questionSnapshotId: params.qNumSnapId,
      value: { numericAnswer: params.numericAnswer },
      now: new Date(startMs),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: params.userId,
      sectionId: params.sectionId,
      questionSnapshotId: params.qEssaySnapId,
      value: { textAnswer: params.essayAnswer },
      now: new Date(startMs),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: params.userId,
      now: new Date(params.submitIso),
    });
    return lobby.id;
  }

  it('enforces 401 auth, 403 CSRF, 400 Zod validation, 404 non-leaking lookups, 409 conflicts, and 503 fail-closed persistence across evaluations & rankings API routes', async () => {
    // 1. Unauthenticated requests -> 401 with Cache-Control: no-store
    const unauthEvalGet = await evaluationsGet(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations'),
    );
    expect(unauthEvalGet.status).toBe(401);
    expect(unauthEvalGet.headers.get('cache-control')).toBe('no-store');

    const unauthEvalPost = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        body: { action: 'evaluate', attemptId: 'att-x' },
      }),
    );
    expect(unauthEvalPost.status).toBe(401);
    expect(unauthEvalPost.headers.get('cache-control')).toBe('no-store');

    const unauthRankGet = await rankingsGet(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/rankings?testId=test-x',
      ),
    );
    expect(unauthRankGet.status).toBe(401);
    expect(unauthRankGet.headers.get('cache-control')).toBe('no-store');

    // 2. Missing CSRF header/origin on POST -> 403
    const missingCsrfRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        includeCsrf: false,
        body: { action: 'evaluate', attemptId: 'att-x' },
      }),
    );
    expect(missingCsrfRes.status).toBe(403);
    expect(missingCsrfRes.headers.get('cache-control')).toBe('no-store');

    // 3. Invalid JSON & Zod validation errors -> 400
    const badJsonRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        rawBodyString: '{not-valid-json',
      }),
    );
    expect(badJsonRes.status).toBe(400);
    expect((await badJsonRes.json()).error.code).toBe('INVALID_JSON');

    const badActionRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        body: { action: 'unknown_action' },
      }),
    );
    expect(badActionRes.status).toBe(400);
    expect((await badActionRes.json()).error.code).toBe('VALIDATION_ERROR');

    const missingTestIdRankRes = await rankingsGet(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/rankings', {
        cookieValue: 'cookie-learner-1',
      }),
    );
    expect(missingTestIdRankRes.status).toBe(400);
    expect((await missingTestIdRankRes.json()).error.code).toBe('VALIDATION_ERROR');

    const sectionalMissingIdRes = await rankingsGet(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/rankings?testId=test-1&scope=sectional',
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(sectionalMissingIdRes.status).toBe(400);
    expect((await sectionalMissingIdRes.json()).error.code).toBe('VALIDATION_ERROR');

    // 4. Unknown attemptId & testId -> 404 RESOURCE_NOT_FOUND
    const notFoundAttemptRes = await evaluationsGet(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations?attemptId=missing-attempt',
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(notFoundAttemptRes.status).toBe(404);
    expect((await notFoundAttemptRes.json()).error.code).toBe('RESOURCE_NOT_FOUND');

    const notFoundRankRes = await rankingsGet(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/rankings?testId=missing-test',
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(notFoundRankRes.status).toBe(404);
    expect((await notFoundRankRes.json()).error.code).toBe('RESOURCE_NOT_FOUND');

    // 5. In-progress attempt evaluation -> 409 ATTEMPT_NOT_SUBMITTED
    const seeded = await seedHybridManualReleaseTest({ idSuffix: 'inprog' });
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: seeded.published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: new Date('2026-12-01T10:00:00.000Z'),
    });
    const inProgressEvalRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        body: { action: 'evaluate', attemptId: lobby.id },
      }),
    );
    expect(inProgressEvalRes.status).toBe(409);
    expect((await inProgressEvalRes.json()).error.code).toBe('ATTEMPT_NOT_SUBMITTED');

    // 6. Fail-closed 503 PERSISTENCE_NOT_CONFIGURED when FirestoreEvaluationRepository is unconfigured
    setEvaluationRepositoryForTesting(null);
    const failClosedRes = await evaluationsGet(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        cookieValue: 'cookie-learner-1',
      }),
    );
    expect(failClosedRes.status).toBe(503);
    expect(failClosedRes.headers.get('cache-control')).toBe('no-store');
    expect((await failClosedRes.json()).error.code).toBe(
      'PERSISTENCE_NOT_CONFIGURED',
    );
  });

  it('executes full API lifecycle: sanitized unreleased evaluation (zero pre-release leakage), examiner human/AI/recalc review (AI never overwrites human), release gating, and official rankings access/threshold rules', async () => {
    const seeded = await seedHybridManualReleaseTest({
      idSuffix: 'lifecycle',
      resultReleasePolicy: 'manual_after_review',
      rankingVisibility: 'anonymous',
    });

    // Learner 1 submits attempt #1 (numerical slightly off: 3.01, essay answer)
    const attempt1Id = await submitLearnerAttempt({
      publishedSnapshotId: seeded.published.id,
      sectionId: seeded.sectionId,
      qNumSnapId: seeded.qNumSnapId,
      qEssaySnapId: seeded.qEssaySnapId,
      userId: 'learner-1',
      numericAnswer: 3.01,
      essayAnswer: 'Induced EMF is proportional to negative rate of change of magnetic flux.',
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:06:00.000Z',
    });

    // Learner 2 submits attempt #1 (numerical exact: 3.0, faster 180s)
    const attempt2Id = await submitLearnerAttempt({
      publishedSnapshotId: seeded.published.id,
      sectionId: seeded.sectionId,
      qNumSnapId: seeded.qNumSnapId,
      qEssaySnapId: seeded.qEssaySnapId,
      userId: 'learner-2',
      numericAnswer: 3.0,
      essayAnswer: 'Faraday law relates changing flux to induced EMF.',
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:03:00.000Z',
    });

    // 1. Learner 1 evaluates submitted attempt via POST action=evaluate -> 201, sanitized (unreleased)
    const evalRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        body: { action: 'evaluate', attemptId: attempt1Id },
      }),
    );
    expect(evalRes.status).toBe(201);
    expect(evalRes.headers.get('cache-control')).toBe('no-store');
    const evalJson = (await evalRes.json()) as {
      evaluation: Record<string, unknown>;
      resultView: Record<string, unknown>;
    };
    const evaluation1Id = String(evalJson.evaluation.id);
    expect(evalJson.evaluation.releaseStatus).toBe('unreleased');
    expect(evalJson.evaluation.totalObtainedMarks).toBeUndefined();
    expect(evalJson.evaluation.questionEvaluations).toBeUndefined();
    expect(evalJson.resultView.releaseStatus).toBe('unreleased');
    expect(evalJson.resultView.totalObtainedMarks).toBeUndefined();

    // Verify ZERO pre-release leakage of secrets in both POST and GET responses
    const preReleasePostText = JSON.stringify(evalJson);
    expect(preReleasePostText).not.toContain('SECRET_P1102_ANSWER_KEY_FARADAY');
    expect(preReleasePostText).not.toContain('SECRET_P1102_EXPLANATION_FARADAY');
    expect(preReleasePostText).not.toContain('SECRET_P1102_RUBRIC_FARADAY_6_MARKS');
    expect(preReleasePostText).not.toContain('SECRET_P1102_EXPLANATION_SPEED_OF_LIGHT');

    const preReleaseGetRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?attemptId=${encodeURIComponent(attempt1Id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(preReleaseGetRes.status).toBe(200);
    const preReleaseGetText = JSON.stringify(await preReleaseGetRes.json());
    expect(preReleaseGetText).not.toContain('SECRET_P1102_ANSWER_KEY_FARADAY');
    expect(preReleaseGetText).not.toContain('SECRET_P1102_RUBRIC_FARADAY_6_MARKS');

    // Foreign user cannot read learner-1's attempt result -> 404 non-leaking
    const foreignAttemptRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?attemptId=${encodeURIComponent(attempt1Id)}`,
        { cookieValue: 'cookie-foreign-1' },
      ),
    );
    expect(foreignAttemptRes.status).toBe(404);

    // Non-owner cannot list test evaluations or perform examiner mutations -> 403
    const nonOwnerListRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?testId=${encodeURIComponent(seeded.draft.id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(nonOwnerListRes.status).toBe(403);

    const nonOwnerHumanRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-1',
        body: {
          action: 'record_human',
          evaluationId: evaluation1Id,
          questionSnapshotId: seeded.qEssaySnapId,
          awardedMarks: 6,
          comment: 'Self-grading attempt',
          approved: true,
        },
      }),
    );
    expect(nonOwnerHumanRes.status).toBe(403);

    // 2. Examiner cannot release before mandatory descriptive review -> 409 REVIEW_REQUIRED
    const prematureReleaseRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: { action: 'release', evaluationId: evaluation1Id },
      }),
    );
    expect(prematureReleaseRes.status).toBe(409);
    expect((await prematureReleaseRes.json()).error.code).toBe('REVIEW_REQUIRED');

    // 3. Examiner records human review (5/6 marks), then records AI rubric suggestion (2/6 marks)
    const humanRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: {
          action: 'record_human',
          evaluationId: evaluation1Id,
          questionSnapshotId: seeded.qEssaySnapId,
          awardedMarks: 5,
          comment: 'Accurate flux-rate formulation.',
          approved: true,
        },
      }),
    );
    expect(humanRes.status).toBe(200);

    const lateAiRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: {
          action: 'record_ai',
          evaluationId: evaluation1Id,
          questionSnapshotId: seeded.qEssaySnapId,
          suggestedMarks: 2,
          confidenceScore: 0.91,
          rubricMatches: ['Mentions flux change'],
        },
      }),
    );
    expect(lateAiRes.status).toBe(200);
    const lateAiJson = (await lateAiRes.json()) as {
      evaluation: {
        totalObtainedMarks: number;
        questionEvaluations: Array<{
          questionSnapshotId: string;
          finalSource: string;
          effectiveAwardedMarks: number;
          aiEvaluation: { suggestedMarks: number } | null;
          humanReviews: Array<{ awardedMarks: number }>;
        }>;
      };
    };
    const essayEvalEntry = lateAiJson.evaluation.questionEvaluations.find(
      (q) => q.questionSnapshotId === seeded.qEssaySnapId,
    );
    // Human review (5) governs, AI suggestion (2) preserved independently without overwriting
    expect(essayEvalEntry?.finalSource).toBe('human_override');
    expect(essayEvalEntry?.effectiveAwardedMarks).toBe(5);
    expect(essayEvalEntry?.aiEvaluation?.suggestedMarks).toBe(2);
    expect(essayEvalEntry?.humanReviews[0]?.awardedMarks).toBe(5);

    // 4. Examiner triggers auditable recalculation widening numerical tolerance to ±0.02
    // Numerical 3.01 now scores +4 (previously -1), human override (+5) preserved -> total 9
    const recalcRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: {
          action: 'recalculate',
          evaluationId: evaluation1Id,
          reason: 'Accepted ±0.02 rounding tolerance for speed of light',
          numericalToleranceMap: {
            [seeded.qNumSnapId]: 0.02,
          },
        },
      }),
    );
    expect(recalcRes.status).toBe(200);
    const recalcJson = (await recalcRes.json()) as {
      evaluation: {
        totalObtainedMarks: number;
        recalculationHistory: Array<{
          revisionNumber: number;
          reason: string;
        }>;
      };
    };
    expect(recalcJson.evaluation.totalObtainedMarks).toBe(9);
    expect(recalcJson.evaluation.recalculationHistory).toHaveLength(2);
    expect(recalcJson.evaluation.recalculationHistory[1]?.reason).toContain(
      '±0.02 rounding tolerance',
    );

    // 5. Examiner releases learner-1's evaluation
    const releaseRes = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: { action: 'release', evaluationId: evaluation1Id },
      }),
    );
    expect(releaseRes.status).toBe(200);
    expect((await releaseRes.json()).evaluation.releaseStatus).toBe('released');

    // Learner-1 now sees full scorecard, analytics, and released solutions via GET list & GET ?attemptId=
    const releasedGetRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?attemptId=${encodeURIComponent(attempt1Id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(releasedGetRes.status).toBe(200);
    const releasedGetJson = (await releasedGetRes.json()) as {
      resultView: {
        releaseStatus: string;
        totalObtainedMarks: number;
        releasedQuestions: Array<{ answerKeySummary: string | null }>;
      };
    };
    expect(releasedGetJson.resultView.releaseStatus).toBe('released');
    expect(releasedGetJson.resultView.totalObtainedMarks).toBe(9);
    expect(
      releasedGetJson.resultView.releasedQuestions.some(
        (q) => q.answerKeySummary === 'SECRET_P1102_ANSWER_KEY_FARADAY',
      ),
    ).toBe(true);

    const listOwnRes = await evaluationsGet(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        cookieValue: 'cookie-learner-1',
      }),
    );
    expect(listOwnRes.status).toBe(200);
    expect((await listOwnRes.json()).resultViews).toHaveLength(1);

    // Evaluate, grade, and release learner-2 so rankings have 2 eligible participants
    const eval2Res = await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-learner-2',
        body: { action: 'evaluate', attemptId: attempt2Id },
      }),
    );
    expect(eval2Res.status).toBe(201);
    const evaluation2Id = String((await eval2Res.json()).evaluation.id);
    await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: {
          action: 'record_human',
          evaluationId: evaluation2Id,
          questionSnapshotId: seeded.qEssaySnapId,
          awardedMarks: 4,
          comment: 'Good concise answer.',
          approved: true,
        },
      }),
    );
    await evaluationsPost(
      buildResultsApiRequest('http://localhost:3000/api/workspace/results/evaluations', {
        method: 'POST',
        cookieValue: 'cookie-examiner-1',
        body: { action: 'release', evaluationId: evaluation2Id },
      }),
    );

    // Examiner lists all evaluations for test -> 2 evaluations
    const examinerListRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?testId=${encodeURIComponent(seeded.draft.id)}`,
        { cookieValue: 'cookie-examiner-1' },
      ),
    );
    expect(examinerListRes.status).toBe(200);
    expect((await examinerListRes.json()).evaluations).toHaveLength(2);

    // 6. Official Rankings GET -> Learner 1 (9 marks) ranks #1, Learner 2 (8 marks) ranks #2 and is anonymously masked
    const rankingsRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(seeded.draft.id)}&scope=overall&minimumParticipantThreshold=2`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(rankingsRes.status).toBe(200);
    expect(rankingsRes.headers.get('cache-control')).toBe('no-store');
    const rankingsJson = (await rankingsRes.json()) as {
      rankingBoard: {
        thresholdMet: boolean;
        participantCount: number;
        entries: Array<{
          rank: number;
          obtainedMarks: number;
          isCurrentUser: boolean;
          participantUserId: string | null;
        }>;
      };
    };
    expect(rankingsJson.rankingBoard.thresholdMet).toBe(true);
    expect(rankingsJson.rankingBoard.participantCount).toBe(2);
    expect(rankingsJson.rankingBoard.entries[0]).toMatchObject({
      rank: 1,
      obtainedMarks: 9,
      isCurrentUser: true,
      participantUserId: 'learner-1',
    });
    expect(rankingsJson.rankingBoard.entries[1]).toMatchObject({
      rank: 2,
      obtainedMarks: 8,
      isCurrentUser: false,
      participantUserId: null,
    });

    // 7. Private test rankings access denied for unauthorized foreign user -> 403 RANKING_ACCESS_DENIED
    const privateSeed = await seedHybridManualReleaseTest({
      idSuffix: 'private',
      visibility: 'private',
      rankingVisibility: 'public',
    });
    const deniedPrivateRankRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(privateSeed.draft.id)}`,
        { cookieValue: 'cookie-foreign-1' },
      ),
    );
    expect(deniedPrivateRankRes.status).toBe(403);
    expect((await deniedPrivateRankRes.json()).error.code).toBe(
      'RANKING_ACCESS_DENIED',
    );
  });

  it('wires /app/results into AppShell navigation and renders ResultsAnalyticsView cleanly across released, unreleased, empty, and unconfigured states with zero #hex literals', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/results',
    );
    const resultsNav = navItems.find((item) => item.href === '/app/results');
    expect(resultsNav?.label).toBe('Results & Rankings');
    expect(resultsNav?.active).toBe(true);

    // 1. Populated released + unreleased scorecards SSR
    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [
            {
              attemptId: 'att-1',
              testId: 'test-quantum-final',
              publishedSnapshotId: 'snap-1',
              snapshotVersionNumber: 1,
              mode: 'examination',
              status: 'submitted',
              attemptNumber: 1,
              isFirstEligibleRankingAttempt: true,
              startedAt: '2026-12-01T11:50:00.000Z',
              submittedAt: '2026-12-01T11:57:00.000Z',
              hasEvaluation: true,
            },
            {
              attemptId: 'att-2',
              testId: 'test-ethics-scheduled',
              publishedSnapshotId: 'snap-2',
              snapshotVersionNumber: 1,
              mode: 'examination',
              status: 'submitted',
              attemptNumber: 1,
              isFirstEligibleRankingAttempt: true,
              startedAt: '2026-12-01T12:00:00.000Z',
              submittedAt: '2026-12-01T12:05:00.000Z',
              hasEvaluation: true,
            },
          ],
          initialResultViews: [
            {
              evaluationId: 'eval-released-1',
              attemptId: 'att-1',
              testId: 'test-quantum-final',
              publishedSnapshotId: 'snap-1',
              snapshotVersionNumber: 1,
              mode: 'examination',
              isFirstEligibleRankingAttempt: true,
              evaluationStatus: 'finalized',
              releaseStatus: 'released',
              releasedAt: '2026-12-01T12:00:00.000Z',
              resultReleasePolicy: 'immediate_after_submission',
              totalObtainedMarks: 18,
              totalMaxMarks: 20,
              totalNegativeMarks: 1,
              accuracyPercent: 90,
              completionPercent: 100,
              timeSpentSeconds: 420,
              analytics: {
                attemptId: 'att-1',
                testId: 'test-quantum-final',
                totalObtainedMarks: 18,
                totalMaxMarks: 20,
                percentage: 90,
                accuracyPercent: 90,
                completionPercent: 100,
                timeSpentSeconds: 420,
                negativeMarkingImpact: 1,
                sections: [
                  {
                    sectionId: 'sec-1',
                    title: 'Wave Mechanics',
                    obtainedMarks: 18,
                    maxMarks: 20,
                    negativeMarks: 1,
                    correctCount: 4,
                    incorrectCount: 1,
                    unattemptedCount: 0,
                    accuracyPercent: 80,
                  },
                ],
                difficultyBreakdown: [
                  {
                    difficulty: 'medium',
                    obtainedMarks: 18,
                    maxMarks: 20,
                    count: 5,
                  },
                ],
                topicBreakdown: [
                  {
                    topicKey: 'Schrodinger Equation',
                    obtainedMarks: 18,
                    maxMarks: 20,
                    count: 5,
                  },
                ],
              },
              questionEvaluations: [
                {
                  questionSnapshotId: 'qsnap-1',
                  sectionId: 'sec-1',
                  questionType: 'single_choice_mcq',
                  evaluationMethod: 'deterministic_objective',
                  maxMarks: 4,
                  negativeMarks: 1,
                  originalAnswerSnapshot: { selectedOptionIds: ['opt-a'] },
                  deterministicOutcome: {
                    status: 'correct',
                    awardedMarks: 4,
                    negativeDeduction: 0,
                  },
                  aiEvaluation: null,
                  humanReviews: [],
                  effectiveAwardedMarks: 4,
                  finalSource: 'deterministic',
                  needsHumanReview: false,
                },
              ],
              releasedQuestions: [
                {
                  questionSnapshotId: 'qsnap-1',
                  sectionId: 'sec-1',
                  questionType: 'single_choice_mcq',
                  evaluationMethod: 'deterministic_objective',
                  maxMarks: 4,
                  negativeMarks: 1,
                  originalAnswerSnapshot: { selectedOptionIds: ['opt-a'] },
                  deterministicOutcome: {
                    status: 'correct',
                    awardedMarks: 4,
                    negativeDeduction: 0,
                  },
                  aiEvaluation: null,
                  humanReviews: [],
                  effectiveAwardedMarks: 4,
                  finalSource: 'deterministic',
                  needsHumanReview: false,
                  answerKeySummary:
                    'Integral of |psi|^2 over all space equals 1.',
                  acceptedAnswers: ['1'],
                  explanationRichText:
                    'Total probability density must integrate to unity.',
                  rubricText: null,
                  sourceAttribution: 'Quantum Mechanics',
                },
              ],
            },
            {
              evaluationId: 'eval-unreleased-2',
              attemptId: 'att-2',
              testId: 'test-ethics-scheduled',
              publishedSnapshotId: 'snap-2',
              snapshotVersionNumber: 1,
              mode: 'examination',
              isFirstEligibleRankingAttempt: true,
              evaluationStatus: 'pending_review',
              releaseStatus: 'unreleased',
              releasedAt: null,
              resultReleasePolicy: 'manual_after_review',
              totalMaxMarks: 20,
              timeSpentSeconds: 300,
              completionPercent: 100,
            },
          ],
          initialOwnedTests: [],
          initialRankableTests: [],
        }),
      ),
    );
    expect(populatedHtml).toContain('Results, Evaluation &amp; Official Rankings');
    expect(populatedHtml).toContain('test-quantum-final');
    expect(populatedHtml).toContain('Wave Mechanics');
    expect(populatedHtml).toContain('Schrodinger Equation');
    expect(populatedHtml).toContain('test-ethics-scheduled');
    expect(populatedHtml).toContain('First Eligible Ranking Attempt');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 2. Empty state SSR links back to /app/exams
    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialResultViews: [],
          initialSubmittedAttempts: [],
          initialOwnedTests: [],
          initialRankableTests: [],
        }),
      ),
    );
    expect(emptyHtml).toContain('No submitted attempts or scorecards yet');
    expect(emptyHtml).toContain('/app/exams');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Unconfigured persistence warning SSR
    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: false,
          initialResultViews: [],
          initialSubmittedAttempts: [],
          initialOwnedTests: [],
          initialRankableTests: [],
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Evaluation &amp; Results persistence is not configured',
    );
    expect(unconfiguredHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 11 (P11-03): Evaluation, Results & Official Rankings Resilience Tests', () => {
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();

    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSessionServiceForTesting(
      createSessionService(createResultsSessionAdapter()),
    );
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setAccessRepositoryForTesting(null);
    setSessionServiceForTesting(null);
  });

  it('preserves multi-evaluator human overrides against late low-confidence AI suggestions and records recalculation audit transitions via API', async () => {
    // Configure institutional tenant with two active examiners (examiner-1 owner + examiner-2 co-evaluator)
    accessRepo.seedInstitution({
      id: 'inst-p11-resilience',
      name: 'Resilience Science Academy',
    });
    for (const examinerId of ['examiner-1', 'examiner-2']) {
      await accessRepo.upsertMembership({
        institutionId: 'inst-p11-resilience',
        userId: examinerId,
        membershipStatus: 'active',
        joinedAt: '2026-12-01T08:00:00.000Z',
      });
      await accessRepo.grantRoleAssignment({
        userId: examinerId,
        role: 'teacher',
        scopeType: 'institution',
        scopeId: 'inst-p11-resilience',
        tenantId: 'inst-p11-resilience',
        status: 'active',
        grantedBy: 'examiner-1',
        grantedAt: '2026-12-01T08:00:00.000Z',
      });
    }
    await accessRepo.upsertMembership({
      institutionId: 'inst-p11-resilience',
      userId: 'learner-1',
      membershipStatus: 'active',
      joinedAt: '2026-12-01T08:00:00.000Z',
    });
    await accessRepo.grantRoleAssignment({
      userId: 'learner-1',
      role: 'student',
      scopeType: 'institution',
      scopeId: 'inst-p11-resilience',
      tenantId: 'inst-p11-resilience',
      status: 'active',
      grantedBy: 'examiner-1',
      grantedAt: '2026-12-01T08:00:00.000Z',
    });

    const bank = await createQuestionBank({
      id: 'bank-p11-03-multi',
      scope: 'institution',
      ownerUserId: 'examiner-1',
      tenantId: 'inst-p11-resilience',
      title: 'Multi-Evaluator Bank',
    });

    const qNum = await createQuestionEntry({
      id: 'q-p11-03-num',
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'numerical',
      stemRichText: 'Enter gravitational acceleration g in m/s^2 (2 decimals).',
      answerKeySummary: '9.81',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      sourceAttribution: 'Mechanics',
    });

    const qEssay = await createQuestionEntry({
      id: 'q-p11-03-essay',
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'short_answer',
      stemRichText: 'Derive conservation of angular momentum for a central force.',
      rubricText: 'Cross product r x F = 0 implies dL/dt = 0.',
      marks: 10,
      negativeMarks: 0,
      difficulty: 'hard',
      evaluationMethod: 'ai_assisted_rubric',
      sourceAttribution: 'Mechanics',
    });

    const draft = await createTestDraft({
      id: 'test-p11-03-multi',
      workspaceScope: 'institution',
      tenantId: 'inst-p11-resilience',
      ownerUserId: 'examiner-1',
      visibility: 'institution_restricted',
      title: 'Institutional Multi-Evaluator Assessment',
      overallDurationMinutes: 30,
      evaluationMode: 'hybrid',
      resultReleasePolicy: 'manual_after_review',
      rankingVisibility: 'private',
      sections: [
        {
          id: 'sec-p11-03-multi',
          title: 'Classical Mechanics',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: qNum.id, mandatory: true },
            { bankId: bank.id, questionId: qEssay.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'examiner-1');
    const sec = requireDefined(published.sections[0], 'multi section');
    const qNumSnapId = requireDefined(sec.questions[0], 'qNum snap').snapshot
      .snapshotId;
    const qEssaySnapId = requireDefined(sec.questions[1], 'qEssay snap')
      .snapshot.snapshotId;

    // Grant institutional enrolment entitlement so learner-1 can attempt institution_restricted test
    await grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: draft.id,
      grantSource: 'institution_enrolment',
      grantedBy: 'examiner-1',
      tenantId: 'inst-p11-resilience',
      status: 'active',
      startsAt: '2026-12-01T08:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'p11-03-inst-enrolment-learner-1',
    });

    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      tenantId: 'inst-p11-resilience',
      mode: 'examination',
      now: new Date('2026-12-01T10:00:00.000Z'),
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date('2026-12-01T10:02:00.000Z'),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec.id,
      questionSnapshotId: qNumSnapId,
      value: { numericAnswer: 9.8 },
      now: new Date('2026-12-01T10:03:00.000Z'),
    });
    const originalEssayText =
      'For a central force parallel to r, torque tau = r x F = 0, so dL/dt = 0 and L is conserved.';
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: sec.id,
      questionSnapshotId: qEssaySnapId,
      value: { textAnswer: originalEssayText },
      now: new Date('2026-12-01T10:04:00.000Z'),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date('2026-12-01T10:08:00.000Z'),
    });

    // 1. Evaluate submitted attempt -> 201 (numerical 9.8 != 9.81 gives -1; essay 0 pending review)
    const evalRes = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-learner-1',
          body: { action: 'evaluate', attemptId: lobby.id },
        },
      ),
    );
    expect(evalRes.status).toBe(201);
    const evaluationId = String((await evalRes.json()).evaluation.id);

    // 2. Examiner 1 records human review (7/10 marks)
    const human1Res = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-examiner-1',
          body: {
            action: 'record_human',
            evaluationId,
            questionSnapshotId: qEssaySnapId,
            awardedMarks: 7,
            comment: 'Solid vector derivation; minor omission of inertial frame assumption.',
            approved: true,
          },
        },
      ),
    );
    expect(human1Res.status).toBe(200);
    expect((await human1Res.json()).evaluation.totalObtainedMarks).toBe(6); // -1 + 7

    // 3. Late low-confidence AI suggestion (3/10, confidence 0.52) arrives AFTER human review -> MUST NEVER overwrite human 7!
    const aiRes = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-examiner-1',
          body: {
            action: 'record_ai',
            evaluationId,
            questionSnapshotId: qEssaySnapId,
            suggestedMarks: 3,
            confidenceScore: 0.52,
            rubricMatches: ['Mentions torque = 0'],
            uncertaintyNote: 'Short phrasing detected; low confidence.',
          },
        },
      ),
    );
    expect(aiRes.status).toBe(200);
    const aiBody = (await aiRes.json()) as {
      evaluation: {
        totalObtainedMarks: number;
        questionEvaluations: Array<{
          questionSnapshotId: string;
          originalAnswerSnapshot: { textAnswer?: string } | null;
          finalSource: string;
          effectiveAwardedMarks: number;
          aiEvaluation: {
            suggestedMarks: number;
            confidenceScore: number;
            flaggedForHumanReview: boolean;
          } | null;
          humanReviews: Array<{ evaluatorUserId: string; awardedMarks: number }>;
        }>;
      };
    };
    const afterAiEssay = requireDefined(
      aiBody.evaluation.questionEvaluations.find(
        (q) => q.questionSnapshotId === qEssaySnapId,
      ),
      'essay after late AI',
    );
    expect(afterAiEssay.finalSource).toBe('human_override');
    expect(afterAiEssay.effectiveAwardedMarks).toBe(7);
    expect(afterAiEssay.aiEvaluation?.suggestedMarks).toBe(3);
    expect(afterAiEssay.aiEvaluation?.confidenceScore).toBe(0.52);
    expect(afterAiEssay.aiEvaluation?.flaggedForHumanReview).toBe(true);
    expect(afterAiEssay.originalAnswerSnapshot?.textAnswer).toBe(originalEssayText);

    // 4. Second institutional evaluator (examiner-2) moderates human mark to 8/10
    const human2Res = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-examiner-2',
          body: {
            action: 'record_human',
            evaluationId,
            questionSnapshotId: qEssaySnapId,
            awardedMarks: 8,
            comment: 'Moderation: inertial frame implicit in central-force problem statement.',
            approved: true,
          },
        },
      ),
    );
    expect(human2Res.status).toBe(200);
    const human2Body = (await human2Res.json()) as {
      evaluation: {
        totalObtainedMarks: number;
        questionEvaluations: Array<{
          questionSnapshotId: string;
          finalSource: string;
          effectiveAwardedMarks: number;
          aiEvaluation: { suggestedMarks: number; flaggedForHumanReview: boolean } | null;
          humanReviews: Array<{ evaluatorUserId: string; awardedMarks: number }>;
        }>;
      };
    };
    const afterHuman2Essay = requireDefined(
      human2Body.evaluation.questionEvaluations.find(
        (q) => q.questionSnapshotId === qEssaySnapId,
      ),
      'essay after moderation',
    );
    expect(afterHuman2Essay.humanReviews).toHaveLength(2);
    expect(afterHuman2Essay.humanReviews[0]).toMatchObject({
      evaluatorUserId: 'examiner-1',
      awardedMarks: 7,
    });
    expect(afterHuman2Essay.humanReviews[1]).toMatchObject({
      evaluatorUserId: 'examiner-2',
      awardedMarks: 8,
    });
    expect(afterHuman2Essay.effectiveAwardedMarks).toBe(8);
    expect(afterHuman2Essay.aiEvaluation?.suggestedMarks).toBe(3);
    expect(human2Body.evaluation.totalObtainedMarks).toBe(7); // -1 + 8

    // 5. Examiner 2 triggers recalculation widening numerical tolerance to ±0.02 (9.8 now scores +4, human moderation +8 preserved -> total 12)
    const recalcRes = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-examiner-2',
          body: {
            action: 'recalculate',
            evaluationId,
            reason: 'Accept 9.80 m/s^2 within ±0.02 standard gravity tolerance',
            numericalToleranceMap: {
              [qNumSnapId]: 0.02,
            },
          },
        },
      ),
    );
    expect(recalcRes.status).toBe(200);
    const recalcBody = (await recalcRes.json()) as {
      evaluation: {
        totalObtainedMarks: number;
        questionEvaluations: Array<{
          questionSnapshotId: string;
          originalAnswerSnapshot: { textAnswer?: string } | null;
          effectiveAwardedMarks: number;
          finalSource: string;
          aiEvaluation: { suggestedMarks: number } | null;
          humanReviews: Array<{ evaluatorUserId: string; awardedMarks: number }>;
        }>;
        recalculationHistory: Array<{
          revisionNumber: number;
          triggeredByUserId: string;
          previousTotalScore: number;
          newTotalScore: number;
          reason: string;
        }>;
      };
    };
    expect(recalcBody.evaluation.totalObtainedMarks).toBe(12);
    expect(recalcBody.evaluation.recalculationHistory).toHaveLength(3);
    expect(recalcBody.evaluation.recalculationHistory[0]).toMatchObject({
      revisionNumber: 1,
      triggeredByUserId: 'examiner-1',
      previousTotalScore: -1,
      newTotalScore: 6,
    });
    expect(recalcBody.evaluation.recalculationHistory[1]).toMatchObject({
      revisionNumber: 2,
      triggeredByUserId: 'examiner-2',
      previousTotalScore: 6,
      newTotalScore: 7,
    });
    expect(recalcBody.evaluation.recalculationHistory[2]).toMatchObject({
      revisionNumber: 3,
      triggeredByUserId: 'examiner-2',
      previousTotalScore: 7,
      newTotalScore: 12,
      reason: 'Accept 9.80 m/s^2 within ±0.02 standard gravity tolerance',
    });
    const finalEssay = requireDefined(
      recalcBody.evaluation.questionEvaluations.find(
        (q) => q.questionSnapshotId === qEssaySnapId,
      ),
      'final essay after recalc',
    );
    expect(finalEssay.originalAnswerSnapshot?.textAnswer).toBe(originalEssayText);
    expect(finalEssay.aiEvaluation?.suggestedMarks).toBe(3);
    expect(finalEssay.humanReviews).toHaveLength(2);
    expect(finalEssay.effectiveAwardedMarks).toBe(8);
    expect(finalEssay.finalSource).toBe('human_override');
  });

  it('enforces official ranking invariants (first-eligible dominance, deterministic tie-breakers, threshold, anonymous/disabled/private visibility) and ADR-0009 entitlement non-transitivity via API', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-03-rank',
      scope: 'personal',
      ownerUserId: 'examiner-1',
      title: 'Resilience Ranking Bank',
    });

    const q1 = await createQuestionEntry({
      id: 'q-p11-03-r1',
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Q1 (6 marks)',
      options: [
        { id: 'r1-ok', label: 'A', text: 'Correct', isCorrect: true },
        { id: 'r1-no', label: 'B', text: 'Wrong', isCorrect: false },
      ],
      marks: 6,
      negativeMarks: 0,
      difficulty: 'easy',
    });

    const q2 = await createQuestionEntry({
      id: 'q-p11-03-r2',
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Q2 (4 marks)',
      options: [
        { id: 'r2-ok', label: 'A', text: 'Correct', isCorrect: true },
        { id: 'r2-no', label: 'B', text: 'Wrong', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    const draft = await createTestDraft({
      id: 'test-p11-03-rank-anon',
      workspaceScope: 'public',
      visibility: 'public_discoverable',
      ownerUserId: 'examiner-1',
      title: 'Official Tie-Breaker Ranking Exam',
      overallDurationMinutes: 30,
      maxAttempts: 3,
      resultReleasePolicy: 'immediate_after_submission',
      rankingVisibility: 'anonymous',
      sections: [
        {
          id: 'sec-p11-03-r',
          title: 'Core Section',
          order: 1,
          questionRefs: [
            { bankId: bank.id, questionId: q1.id, mandatory: true },
            { bankId: bank.id, questionId: q2.id, mandatory: true },
          ],
        },
      ],
    });

    const published = await publishTestVersion(draft.id, 'examiner-1');
    const sec = requireDefined(published.sections[0], 'rank sec');
    const q1SnapId = requireDefined(sec.questions[0], 'q1 snap').snapshot
      .snapshotId;
    const q2SnapId = requireDefined(sec.questions[1], 'q2 snap').snapshot
      .snapshotId;

    async function completeAndEvaluate(params: {
      userId: string;
      cookieValue: string;
      mode?: 'examination' | 'practice';
      correctQ1: boolean;
      correctQ2: boolean;
      startIso: string;
      submitIso: string;
    }) {
      const startMs = Date.parse(params.startIso);
      const lobby = await enterWaitingLobby({
        publishedSnapshotId: published.id,
        ownerUserId: params.userId,
        mode: params.mode ?? 'examination',
        now: new Date(startMs - 120_000),
      });
      await startAttemptFromLobby({
        attemptId: lobby.id,
        actorUserId: params.userId,
        now: new Date(startMs),
      });
      if (params.correctQ1) {
        await saveAttemptAnswer({
          attemptId: lobby.id,
          actorUserId: params.userId,
          sectionId: sec.id,
          questionSnapshotId: q1SnapId,
          value: { selectedOptionIds: ['r1-ok'] },
          now: new Date(startMs),
        });
      }
      if (params.correctQ2) {
        await saveAttemptAnswer({
          attemptId: lobby.id,
          actorUserId: params.userId,
          sectionId: sec.id,
          questionSnapshotId: q2SnapId,
          value: { selectedOptionIds: ['r2-ok'] },
          now: new Date(startMs),
        });
      }
      await submitAttemptIdempotent({
        attemptId: lobby.id,
        actorUserId: params.userId,
        now: new Date(params.submitIso),
      });
      const evalRes = await evaluationsPost(
        buildResultsApiRequest(
          'http://localhost:3000/api/workspace/results/evaluations',
          {
            method: 'POST',
            cookieValue: params.cookieValue,
            body: { action: 'evaluate', attemptId: lobby.id },
          },
        ),
      );
      expect(evalRes.status).toBe(201);
      return lobby.id;
    }

    // Learner 1 Attempt #1 (first eligible): 6 marks, 100% accuracy, 300s
    const l1FirstAttemptId = await completeAndEvaluate({
      userId: 'learner-1',
      cookieValue: 'cookie-learner-1',
      correctQ1: true,
      correctQ2: false,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:05:00.000Z',
    });

    // Learner 1 Attempt #2 (repeat exam): 10 marks, 100s -> MUST NOT replace Attempt #1!
    await completeAndEvaluate({
      userId: 'learner-1',
      cookieValue: 'cookie-learner-1',
      correctQ1: true,
      correctQ2: true,
      startIso: '2026-12-01T11:00:00.000Z',
      submitIso: '2026-12-01T11:01:40.000Z',
    });

    // Learner 4 Practice Attempt: 10 marks, 60s -> MUST NOT enter official rankings!
    await completeAndEvaluate({
      userId: 'learner-4',
      cookieValue: 'cookie-learner-4',
      mode: 'practice',
      correctQ1: true,
      correctQ2: true,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:01:00.000Z',
    });

    // Learner 3 Attempt #1: 6 marks, 100% accuracy, 180s, submitted & evaluated EARLIER at 10:03:00Z (wins tie-breaker over Learner 2)
    const l3FirstAttemptId = await completeAndEvaluate({
      userId: 'learner-3',
      cookieValue: 'cookie-learner-3',
      correctQ1: true,
      correctQ2: false,
      startIso: '2026-12-01T10:00:00.000Z',
      submitIso: '2026-12-01T10:03:00.000Z',
    });

    // Brief 5ms pause ensures distinct evaluation timestamps when verifying earlier-submission tie-breaker via live API clock
    await new Promise((resolve) => setTimeout(resolve, 5));

    // Learner 2 Attempt #1: 6 marks, 100% accuracy, 180s, submitted & evaluated LATER at 10:13:00Z
    const l2FirstAttemptId = await completeAndEvaluate({
      userId: 'learner-2',
      cookieValue: 'cookie-learner-2',
      correctQ1: true,
      correctQ2: false,
      startIso: '2026-12-01T10:10:00.000Z',
      submitIso: '2026-12-01T10:13:00.000Z',
    });

    // Query rankings as learner-1 (threshold=3 met)
    const boardRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(draft.id)}&minimumParticipantThreshold=3`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(boardRes.status).toBe(200);
    expect(boardRes.headers.get('cache-control')).toBe('no-store');
    const boardJson = (await boardRes.json()) as {
      rankingBoard: {
        thresholdMet: boolean;
        participantCount: number;
        entries: Array<{
          rank: number;
          obtainedMarks: number;
          timeSpentSeconds: number;
          isCurrentUser: boolean;
          participantUserId: string | null;
          displayLabel: string;
          attemptId: string;
        }>;
      };
    };

    expect(boardJson.rankingBoard.thresholdMet).toBe(true);
    expect(boardJson.rankingBoard.participantCount).toBe(3);
    expect(boardJson.rankingBoard.entries).toHaveLength(3);

    // #1: Learner 3 (6 marks, 180s, earlier submit 10:03Z, masked)
    expect(boardJson.rankingBoard.entries[0]).toMatchObject({
      rank: 1,
      obtainedMarks: 6,
      timeSpentSeconds: 180,
      isCurrentUser: false,
      participantUserId: null,
      displayLabel: 'Anonymous Candidate #1',
      attemptId: l3FirstAttemptId,
    });
    // #2: Learner 2 (6 marks, 180s, later submit 10:13Z, masked)
    expect(boardJson.rankingBoard.entries[1]).toMatchObject({
      rank: 2,
      obtainedMarks: 6,
      timeSpentSeconds: 180,
      isCurrentUser: false,
      participantUserId: null,
      displayLabel: 'Anonymous Candidate #2',
      attemptId: l2FirstAttemptId,
    });
    // #3: Learner 1 (6 marks from Attempt #1 — NOT 10 from Attempt #2, 300s, visible to self)
    expect(boardJson.rankingBoard.entries[2]).toMatchObject({
      rank: 3,
      obtainedMarks: 6,
      timeSpentSeconds: 300,
      isCurrentUser: true,
      participantUserId: 'learner-1',
      attemptId: l1FirstAttemptId,
    });

    // Threshold=5 not met -> thresholdMet: false, entries: []
    const belowThresholdRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(draft.id)}&minimumParticipantThreshold=5`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(belowThresholdRes.status).toBe(200);
    const belowJson = (await belowThresholdRes.json()) as {
      rankingBoard: {
        thresholdMet: boolean;
        participantCount: number;
        entries: unknown[];
      };
    };
    expect(belowJson.rankingBoard.thresholdMet).toBe(false);
    expect(belowJson.rankingBoard.participantCount).toBe(3);
    expect(belowJson.rankingBoard.entries).toHaveLength(0);

    // Disabled & Private rankingVisibility deny non-owner -> 403 RANKING_VISIBILITY_DENIED
    const disabledDraft = await createTestDraft({
      id: 'test-p11-03-disabled',
      workspaceScope: 'public',
      visibility: 'public_discoverable',
      ownerUserId: 'examiner-1',
      title: 'Disabled Ranking Exam',
      overallDurationMinutes: 20,
      rankingVisibility: 'disabled',
      sections: [
        {
          id: 'sec-dis',
          title: 'S1',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    await publishTestVersion(disabledDraft.id, 'examiner-1');
    const disabledRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(disabledDraft.id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(disabledRes.status).toBe(403);
    expect((await disabledRes.json()).error.code).toBe('RANKING_VISIBILITY_DENIED');

    const privateVisDraft = await createTestDraft({
      id: 'test-p11-03-private-vis',
      workspaceScope: 'public',
      visibility: 'public_discoverable',
      ownerUserId: 'examiner-1',
      title: 'Private Ranking Exam',
      overallDurationMinutes: 20,
      rankingVisibility: 'private',
      sections: [
        {
          id: 'sec-priv-vis',
          title: 'S1',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    await publishTestVersion(privateVisDraft.id, 'examiner-1');
    const privateVisRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(privateVisDraft.id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(privateVisRes.status).toBe(403);
    expect((await privateVisRes.json()).error.code).toBe('RANKING_VISIBILITY_DENIED');

    // ADR-0009 Non-Transitivity: public_discoverable + paid test denies caller even after granting 'study_plan' on the same ID
    const paidDraft = await createTestDraft({
      id: 'test-p11-03-paid-adr0009',
      workspaceScope: 'public',
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      ownerUserId: 'examiner-1',
      title: 'Paid Premium Mock Ranking Exam',
      overallDurationMinutes: 20,
      rankingVisibility: 'public',
      sections: [
        {
          id: 'sec-paid',
          title: 'Paid Section',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    await publishTestVersion(paidDraft.id, 'examiner-1');

    await grantEntitlementIdempotent({
      principalUserId: 'foreign-1',
      resourceType: 'study_plan',
      resourceId: paidDraft.id,
      grantSource: 'purchase',
      grantedBy: 'examiner-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'p11-03-study-plan-grant-1',
    });

    const deniedPaidRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(paidDraft.id)}`,
        { cookieValue: 'cookie-foreign-1' },
      ),
    );
    expect(deniedPaidRes.status).toBe(403);
    expect((await deniedPaidRes.json()).error.code).toBe('RANKING_ACCESS_DENIED');

    // Granting explicit 'test' entitlement unlocks rankings -> 200
    await grantEntitlementIdempotent({
      principalUserId: 'foreign-1',
      resourceType: 'test',
      resourceId: paidDraft.id,
      grantSource: 'purchase',
      grantedBy: 'examiner-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'p11-03-test-grant-1',
    });

    const grantedPaidRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(paidDraft.id)}`,
        { cookieValue: 'cookie-foreign-1' },
      ),
    );
    expect(grantedPaidRes.status).toBe(200);
    expect(grantedPaidRes.headers.get('cache-control')).toBe('no-store');
  });

  it('enforces pre-release zero-leakage across GET list and detail endpoints plus 503 fail-closed persistence on rankings', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p11-03-leak',
      scope: 'personal',
      ownerUserId: 'examiner-1',
      title: 'Zero-Leakage Bank',
    });
    const q = await createQuestionEntry({
      id: 'q-p11-03-leak',
      bankId: bank.id,
      ownerUserId: 'examiner-1',
      questionType: 'short_answer',
      stemRichText: 'Define Heisenberg uncertainty principle.',
      answerKeySummary: 'SECRET_P1103_KEY_DELTA_X_DELTA_P',
      explanationRichText: 'SECRET_P1103_EXPLANATION_HBAR_OVER_2',
      rubricText: 'SECRET_P1103_RUBRIC_CANONICAL_COMMUTATOR',
      marks: 5,
      negativeMarks: 0,
      difficulty: 'medium',
      evaluationMethod: 'manual_teacher',
    });

    const draft = await createTestDraft({
      id: 'test-p11-03-leak',
      workspaceScope: 'public',
      visibility: 'public_discoverable',
      ownerUserId: 'examiner-1',
      title: 'Scheduled Release Physics Exam',
      overallDurationMinutes: 20,
      resultReleasePolicy: 'manual_after_review',
      rankingVisibility: 'public',
      sections: [
        {
          id: 'sec-leak',
          title: 'Quantum',
          order: 1,
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });
    const published = await publishTestVersion(draft.id, 'examiner-1');
    const qSnapId = requireDefined(
      requireDefined(published.sections[0], 'leak sec').questions[0],
      'leak q',
    ).snapshot.snapshotId;

    const lobby = await enterWaitingLobby({
      publishedSnapshotId: published.id,
      ownerUserId: 'learner-1',
      mode: 'examination',
      now: new Date('2026-12-01T10:00:00.000Z'),
    });
    await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date('2026-12-01T10:02:00.000Z'),
    });
    await saveAttemptAnswer({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      sectionId: 'sec-leak',
      questionSnapshotId: qSnapId,
      value: { textAnswer: 'dx * dp >= hbar / 2' },
      now: new Date('2026-12-01T10:03:00.000Z'),
    });
    await submitAttemptIdempotent({
      attemptId: lobby.id,
      actorUserId: 'learner-1',
      now: new Date('2026-12-01T10:05:00.000Z'),
    });

    const evalRes = await evaluationsPost(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        {
          method: 'POST',
          cookieValue: 'cookie-learner-1',
          body: { action: 'evaluate', attemptId: lobby.id },
        },
      ),
    );
    expect(evalRes.status).toBe(201);

    // Both GET ?attemptId= and GET list MUST strip questionEvaluations, releasedQuestions, totalObtainedMarks, and all secrets while unreleased
    const detailRes = await evaluationsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/evaluations?attemptId=${encodeURIComponent(lobby.id)}`,
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.headers.get('cache-control')).toBe('no-store');
    const detailJson = (await detailRes.json()) as {
      resultView: Record<string, unknown>;
    };
    expect(detailJson.resultView.releaseStatus).toBe('unreleased');
    expect(detailJson.resultView.questionEvaluations).toBeUndefined();
    expect(detailJson.resultView.releasedQuestions).toBeUndefined();
    expect(detailJson.resultView.totalObtainedMarks).toBeUndefined();
    const detailSerialized = JSON.stringify(detailJson);
    expect(detailSerialized).not.toContain('SECRET_P1103_KEY_DELTA_X_DELTA_P');
    expect(detailSerialized).not.toContain('SECRET_P1103_EXPLANATION_HBAR_OVER_2');
    expect(detailSerialized).not.toContain(
      'SECRET_P1103_RUBRIC_CANONICAL_COMMUTATOR',
    );

    const listRes = await evaluationsGet(
      buildResultsApiRequest(
        'http://localhost:3000/api/workspace/results/evaluations',
        { cookieValue: 'cookie-learner-1' },
      ),
    );
    expect(listRes.status).toBe(200);
    const listSerialized = JSON.stringify(await listRes.json());
    expect(listSerialized).not.toContain('SECRET_P1103_KEY_DELTA_X_DELTA_P');
    expect(listSerialized).not.toContain('SECRET_P1103_EXPLANATION_HBAR_OVER_2');
    expect(listSerialized).not.toContain(
      'SECRET_P1103_RUBRIC_CANONICAL_COMMUTATOR',
    );

    // Fail-closed 503 on GET /api/workspace/results/rankings when evaluation persistence is unconfigured
    setEvaluationRepositoryForTesting(null);
    const unconfRankRes = await rankingsGet(
      buildResultsApiRequest(
        `http://localhost:3000/api/workspace/results/rankings?testId=${encodeURIComponent(draft.id)}`,
        { cookieValue: 'cookie-examiner-1' },
      ),
    );
    expect(unconfRankRes.status).toBe(503);
    expect(unconfRankRes.headers.get('cache-control')).toBe('no-store');
    expect((await unconfRankRes.json()).error.code).toBe(
      'PERSISTENCE_NOT_CONFIGURED',
    );
  });

  it('enforces client-bundle isolation and renders ResultsAnalyticsView resiliently across unreleased, released, examiner review, rankings, filter-empty, and error recovery states', () => {
    // 1. Static client-boundary checks: zero @/server/ imports and zero #hex literals
    const clientFiles = [
      path.join(process.cwd(), 'src/components/workspace/ResultsAnalyticsView.tsx'),
      path.join(process.cwd(), 'src/components/workspace/evaluationClientTypes.ts'),
    ];
    for (const filePath of clientFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).not.toMatch(/@\/server\//);
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }

    const sampleReleasedView: ComponentProps<
      typeof ResultsAnalyticsView
    >['initialResultViews'][number] = {
      evaluationId: 'eval-rel-resilience',
      attemptId: 'att-rel-1',
      testId: 'test-resilience-physics',
      publishedSnapshotId: 'snap-1',
      snapshotVersionNumber: 1,
      mode: 'examination',
      isFirstEligibleRankingAttempt: true,
      evaluationStatus: 'finalized',
      releaseStatus: 'released',
      releasedAt: '2026-12-01T12:00:00.000Z',
      resultReleasePolicy: 'manual_after_review',
      totalObtainedMarks: 12,
      totalMaxMarks: 14,
      totalNegativeMarks: 0,
      accuracyPercent: 90,
      completionPercent: 100,
      timeSpentSeconds: 360,
      analytics: {
        attemptId: 'att-rel-1',
        testId: 'test-resilience-physics',
        totalObtainedMarks: 12,
        totalMaxMarks: 14,
        percentage: 85.7,
        accuracyPercent: 90,
        completionPercent: 100,
        timeSpentSeconds: 360,
        negativeMarkingImpact: 0,
        sections: [
          {
            sectionId: 'sec-1',
            title: 'Classical Mechanics',
            obtainedMarks: 12,
            maxMarks: 14,
            negativeMarks: 0,
            correctCount: 2,
            incorrectCount: 0,
            unattemptedCount: 0,
            accuracyPercent: 100,
          },
        ],
        difficultyBreakdown: [
          { difficulty: 'hard', obtainedMarks: 8, maxMarks: 10, count: 1 },
        ],
        topicBreakdown: [
          { topicKey: 'Angular Momentum', obtainedMarks: 8, maxMarks: 10, count: 1 },
        ],
      },
      questionEvaluations: [
        {
          questionSnapshotId: 'qsnap-det-1',
          sectionId: 'sec-1',
          questionType: 'numerical',
          evaluationMethod: 'deterministic_objective',
          maxMarks: 4,
          negativeMarks: 1,
          originalAnswerSnapshot: { numericAnswer: 9.8 },
          deterministicOutcome: {
            status: 'correct',
            awardedMarks: 4,
            negativeDeduction: 0,
          },
          aiEvaluation: null,
          humanReviews: [],
          effectiveAwardedMarks: 4,
          finalSource: 'deterministic',
          needsHumanReview: false,
        },
        {
          questionSnapshotId: 'qsnap-human-2',
          sectionId: 'sec-1',
          questionType: 'short_answer',
          evaluationMethod: 'ai_assisted_rubric',
          maxMarks: 10,
          negativeMarks: 0,
          originalAnswerSnapshot: { textAnswer: 'tau = r x F = 0 => dL/dt = 0' },
          deterministicOutcome: null,
          aiEvaluation: {
            suggestedMarks: 3,
            maxMarks: 10,
            confidenceScore: 0.52,
            uncertaintyNote: 'Concise answer',
            flaggedForHumanReview: true,
            rubricMatches: ['Mentions torque = 0'],
            evaluatedAt: '2026-12-01T11:10:00.000Z',
            modelMetadata: 'gemini-rubric-v1',
          },
          humanReviews: [
            {
              evaluatorUserId: 'examiner-1',
              awardedMarks: 8,
              comment: 'Verified complete derivation.',
              approved: true,
              reviewedAt: '2026-12-01T11:15:00.000Z',
            },
          ],
          effectiveAwardedMarks: 8,
          finalSource: 'human_override',
          needsHumanReview: false,
        },
      ],
      releasedQuestions: [
        {
          questionSnapshotId: 'qsnap-det-1',
          sectionId: 'sec-1',
          questionType: 'numerical',
          evaluationMethod: 'deterministic_objective',
          maxMarks: 4,
          negativeMarks: 1,
          originalAnswerSnapshot: { numericAnswer: 9.8 },
          deterministicOutcome: {
            status: 'correct',
            awardedMarks: 4,
            negativeDeduction: 0,
          },
          aiEvaluation: null,
          humanReviews: [],
          effectiveAwardedMarks: 4,
          finalSource: 'deterministic',
          needsHumanReview: false,
          answerKeySummary: '9.81',
          acceptedAnswers: ['9.81'],
          explanationRichText: 'Standard gravity near sea level.',
          rubricText: null,
          sourceAttribution: 'Mechanics',
        },
        {
          questionSnapshotId: 'qsnap-human-2',
          sectionId: 'sec-1',
          questionType: 'short_answer',
          evaluationMethod: 'ai_assisted_rubric',
          maxMarks: 10,
          negativeMarks: 0,
          originalAnswerSnapshot: { textAnswer: 'tau = r x F = 0 => dL/dt = 0' },
          deterministicOutcome: null,
          aiEvaluation: {
            suggestedMarks: 3,
            maxMarks: 10,
            confidenceScore: 0.52,
            uncertaintyNote: 'Concise answer',
            flaggedForHumanReview: true,
            rubricMatches: ['Mentions torque = 0'],
            evaluatedAt: '2026-12-01T11:10:00.000Z',
            modelMetadata: 'gemini-rubric-v1',
          },
          humanReviews: [
            {
              evaluatorUserId: 'examiner-1',
              awardedMarks: 8,
              comment: 'Verified complete derivation.',
              approved: true,
              reviewedAt: '2026-12-01T11:15:00.000Z',
            },
          ],
          effectiveAwardedMarks: 8,
          finalSource: 'human_override',
          needsHumanReview: false,
          answerKeySummary: 'dL/dt = 0',
          acceptedAnswers: [],
          explanationRichText: 'Central force produces zero net torque.',
          rubricText: 'Cross product r x F = 0 implies dL/dt = 0.',
          sourceAttribution: 'Mechanics',
        },
      ],
      recalculationHistory: [
        {
          revisionNumber: 2,
          triggeredByUserId: 'examiner-2',
          recalculatedAt: '2026-12-01T11:20:00.000Z',
          reason: 'Accept 9.80 tolerance',
          previousTotalScore: 7,
          newTotalScore: 12,
        },
      ],
    };

    const sampleSubmittedAttempts: ComponentProps<
      typeof ResultsAnalyticsView
    >['initialSubmittedAttempts'] = [
      {
        attemptId: 'att-rel-1',
        testId: 'test-resilience-physics',
        publishedSnapshotId: 'snap-1',
        snapshotVersionNumber: 1,
        mode: 'examination',
        status: 'submitted',
        attemptNumber: 1,
        isFirstEligibleRankingAttempt: true,
        startedAt: '2026-12-01T10:00:00.000Z',
        submittedAt: '2026-12-01T10:06:00.000Z',
        hasEvaluation: true,
      },
    ];

    const sampleOwnedTest: ComponentProps<
      typeof ResultsAnalyticsView
    >['initialOwnedTests'][number] = {
      testId: 'test-resilience-physics',
      snapshotId: 'snap-1',
      title: 'Resilience Physics Exam',
      versionNumber: 1,
      workspaceScope: 'public',
      ownerUserId: 'examiner-1',
      tenantId: null,
      rankingVisibility: 'anonymous',
      resultReleasePolicy: 'manual_after_review',
      isOwnedByCurrentUser: true,
      sections: [{ id: 'sec-1', title: 'Classical Mechanics' }],
    };

    // 2. Released scorecard SSR shows non-colour source cues, low-confidence AI flag, human override, and recalculation history
    const releasedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: sampleSubmittedAttempts,
          initialResultViews: [sampleReleasedView],
          initialOwnedTests: [sampleOwnedTest],
          initialRankableTests: [sampleOwnedTest],
        }),
      ),
    );
    expect(releasedHtml).toContain('Source: Deterministic');
    expect(releasedHtml).toContain('Source: Human Override');
    expect(releasedHtml).toContain('Low-Confidence AI Flag');
    expect(releasedHtml).toContain('Recalculation Audit History');
    expect(releasedHtml).toContain('Accept 9.80 tolerance');
    expect(releasedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. Unreleased scorecard SSR shows pre-release lock notice and zero secret leaks
    const unreleasedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [
            {
              ...sampleSubmittedAttempts[0]!,
              attemptId: 'att-unrel-1',
            },
          ],
          initialResultViews: [
            {
              evaluationId: 'eval-unrel-1',
              attemptId: 'att-unrel-1',
              testId: 'test-resilience-physics',
              publishedSnapshotId: 'snap-1',
              snapshotVersionNumber: 1,
              mode: 'examination',
              isFirstEligibleRankingAttempt: true,
              evaluationStatus: 'pending_review',
              releaseStatus: 'unreleased',
              releasedAt: null,
              resultReleasePolicy: 'manual_after_review',
              totalMaxMarks: 14,
              timeSpentSeconds: 360,
              completionPercent: 100,
            },
          ],
          initialOwnedTests: [],
          initialRankableTests: [],
        }),
      ),
    );
    expect(unreleasedHtml).toContain(
      'Result Pending Release (Pre-Release Protected)',
    );
    expect(unreleasedHtml).toContain('Unreleased');
    expect(unreleasedHtml).not.toContain('Standard gravity near sea level.');

    // 4. Filtered-empty scorecards SSR renders "Reset filters" recovery
    const filteredEmptyScorecardsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: sampleSubmittedAttempts,
          initialResultViews: [sampleReleasedView],
          initialOwnedTests: [],
          initialRankableTests: [],
          initialScorecardFilter: 'no-match-zzz',
        }),
      ),
    );
    expect(filteredEmptyScorecardsHtml).toContain('No matching attempts');
    expect(filteredEmptyScorecardsHtml).toContain('Reset filters');

    // 5. Examiner Review tab SSR: populated, filtered-empty Reset filters, retryable/dismissible error, and zero-owned-tests (/app/tests)
    const sampleExaminerEvaluation: NonNullable<
      ComponentProps<typeof ResultsAnalyticsView>['initialExaminerEvaluations']
    >[number] = {
      id: 'eval-rel-resilience',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'learner-1',
      tenantId: null,
      attemptId: 'att-rel-1',
      testId: 'test-resilience-physics',
      publishedSnapshotId: 'snap-1',
      snapshotVersionNumber: 1,
      mode: 'examination',
      isFirstEligibleRankingAttempt: true,
      mandatoryHumanReview: true,
      evaluationStatus: 'pending_review',
      releaseStatus: 'unreleased',
      releasedAt: null,
      releasedByUserId: null,
      totalObtainedMarks: 8,
      totalMaxMarks: 14,
      totalNegativeMarks: 0,
      accuracyPercent: 80,
      completionPercent: 100,
      timeSpentSeconds: 360,
      questionEvaluations: sampleReleasedView.questionEvaluations ?? [],
      recalculationHistory: sampleReleasedView.recalculationHistory ?? [],
      createdAt: '2026-12-01T11:00:00.000Z',
      updatedAt: '2026-12-01T11:20:00.000Z',
    };

    const examinerPopulatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'examiner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [],
          initialResultViews: [],
          initialOwnedTests: [sampleOwnedTest],
          initialRankableTests: [sampleOwnedTest],
          initialActiveTab: 'examiner',
          initialExaminerEvaluations: [sampleExaminerEvaluation],
          initialExaminerError: 'Temporary examiner review network timeout.',
        }),
      ),
    );
    expect(examinerPopulatedHtml).toContain('Examiner Review');
    expect(examinerPopulatedHtml).toContain('Save Human Review');
    expect(examinerPopulatedHtml).toContain('Temporary examiner review network timeout.');
    expect(examinerPopulatedHtml).toContain('Retry');
    expect(examinerPopulatedHtml).toContain('Dismiss');

    const examinerFilteredEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'examiner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [],
          initialResultViews: [],
          initialOwnedTests: [sampleOwnedTest],
          initialRankableTests: [sampleOwnedTest],
          initialActiveTab: 'examiner',
          initialExaminerEvaluations: [sampleExaminerEvaluation],
          initialExaminerFilter: 'unmatched-candidate-zzz',
        }),
      ),
    );
    expect(examinerFilteredEmptyHtml).toContain('No matching evaluations');
    expect(examinerFilteredEmptyHtml).toContain('Reset filters');

    const examinerZeroTestsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [],
          initialResultViews: [],
          initialOwnedTests: [],
          initialRankableTests: [],
          initialActiveTab: 'examiner',
        }),
      ),
    );
    expect(examinerZeroTestsHtml).toContain(
      'No authored or examiner-owned published tests',
    );
    expect(examinerZeroTestsHtml).toContain('/app/tests');

    // 6. Official Rankings tab SSR: thresholdMet=false, rankingVisibility=disabled, populated board, and retryable error
    const rankingsBelowThresholdHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [],
          initialResultViews: [],
          initialOwnedTests: [],
          initialRankableTests: [sampleOwnedTest],
          initialActiveTab: 'rankings',
          initialRankingBoard: {
            testId: 'test-resilience-physics',
            scope: 'overall',
            sectionId: null,
            tenantId: null,
            visibility: 'anonymous',
            minimumParticipantThreshold: 5,
            participantCount: 2,
            thresholdMet: false,
            tieBreakerRule:
              'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission',
            entries: [],
          },
          initialRankingError: 'Transient ranking fetch interruption.',
        }),
      ),
    );
    expect(rankingsBelowThresholdHtml).toContain(
      'Participant threshold not yet met',
    );
    expect(rankingsBelowThresholdHtml).toContain(
      'Transient ranking fetch interruption.',
    );
    expect(rankingsBelowThresholdHtml).toContain('Retry');
    expect(rankingsBelowThresholdHtml).toContain('Dismiss');

    const rankingsDisabledHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResultsAnalyticsView, {
          userId: 'learner-1',
          activeTenantId: null,
          initialPersistenceAvailable: true,
          initialSubmittedAttempts: [],
          initialResultViews: [],
          initialOwnedTests: [],
          initialRankableTests: [
            {
              ...sampleOwnedTest,
              rankingVisibility: 'disabled',
            },
          ],
          initialActiveTab: 'rankings',
        }),
      ),
    );
    expect(rankingsDisabledHtml).toContain(
      'Official rankings are disabled for this test',
    );
    expect(rankingsDisabledHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});


