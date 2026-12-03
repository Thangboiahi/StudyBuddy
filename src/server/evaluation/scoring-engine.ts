import 'server-only';
import type { PublishedTestSnapshot } from '@/server/assessments/types';
import type { AttemptAnswerValue } from '@/server/exam-delivery/types';
import type {
  ImmutableQuestionSnapshot,
  QuestionEvaluationMethod,
} from '@/server/question-bank/types';
import {
  AI_CONFIDENCE_REVIEW_THRESHOLD,
  type AiQuestionAssessment,
  type AttemptAnalyticsReport,
  type AttemptEvaluationRecord,
  type DeterministicQuestionOutcome,
  type HumanQuestionReview,
  type QuestionEvaluationEntry,
  type QuestionEvaluationFinalSource,
  type SectionAnalyticsSummary,
} from './types';

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : Number(value.toFixed(4));
}

export function isAnswerAttempted(
  snapshot: ImmutableQuestionSnapshot,
  answer: AttemptAnswerValue | null | undefined,
): boolean {
  if (!answer) return false;

  switch (snapshot.questionType) {
    case 'single_choice_mcq':
    case 'multiple_choice_mcq':
    case 'true_false':
    case 'assertion_reason':
      return (
        Array.isArray(answer.selectedOptionIds) &&
        answer.selectedOptionIds.length > 0
      );
    case 'fill_in_blank':
      return (
        typeof answer.textAnswer === 'string' &&
        answer.textAnswer.trim().length > 0
      );
    case 'numerical':
      return (
        typeof answer.numericAnswer === 'number' &&
        Number.isFinite(answer.numericAnswer)
      );
    case 'ordering':
      return (
        Array.isArray(answer.orderedIds) && answer.orderedIds.length > 0
      );
    case 'match_the_following':
      return (
        Array.isArray(answer.matchedPairs) && answer.matchedPairs.length > 0
      );
    case 'short_answer':
    case 'long_answer':
    case 'essay':
    case 'derivation':
      return (
        typeof answer.textAnswer === 'string' &&
        answer.textAnswer.trim().length > 0
      );
    case 'case_study':
    case 'passage_based':
    case 'media_question':
      return (
        (Array.isArray(answer.selectedOptionIds) &&
          answer.selectedOptionIds.length > 0) ||
        (typeof answer.textAnswer === 'string' &&
          answer.textAnswer.trim().length > 0) ||
        (typeof answer.numericAnswer === 'number' &&
          Number.isFinite(answer.numericAnswer))
      );
  }
}

export function parseNumericalAnswerSpec(
  answerKeySummary: string | null,
  explicitTolerance?: number,
): { target: number; tolerance: number } | null {
  if (!answerKeySummary || answerKeySummary.trim().length === 0) {
    return null;
  }
  const raw = answerKeySummary.trim();

  // Range syntax: "9.5..10.5"
  const rangeMatch = raw.match(
    /^([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*\.\.\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)$/i,
  );
  if (rangeMatch && rangeMatch[1] !== undefined && rangeMatch[2] !== undefined) {
    const min = Number.parseFloat(rangeMatch[1]);
    const max = Number.parseFloat(rangeMatch[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      const target = (min + max) / 2;
      const tolerance =
        typeof explicitTolerance === 'number' && explicitTolerance >= 0
          ? explicitTolerance
          : (max - min) / 2;
      return { target, tolerance };
    }
  }

  // Tolerance syntax: "9.8 ± 0.1" or "9.8 +/- 0.1"
  const tolMatch = raw.match(
    /^([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(?:±|\+\/-)\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)$/i,
  );
  if (tolMatch && tolMatch[1] !== undefined && tolMatch[2] !== undefined) {
    const target = Number.parseFloat(tolMatch[1]);
    const parsedTol = Math.abs(Number.parseFloat(tolMatch[2]));
    if (Number.isFinite(target) && Number.isFinite(parsedTol)) {
      return {
        target,
        tolerance:
          typeof explicitTolerance === 'number' && explicitTolerance >= 0
            ? explicitTolerance
            : parsedTol,
      };
    }
  }

  const parsedTarget = Number.parseFloat(raw);
  if (!Number.isFinite(parsedTarget)) {
    return null;
  }

  return {
    target: parsedTarget,
    tolerance:
      typeof explicitTolerance === 'number' && explicitTolerance >= 0
        ? explicitTolerance
        : 1e-6,
  };
}

/**
 * Pure deterministic objective scorer handling:
 * - `single_choice_mcq`
 * - `multiple_choice_mcq`
 * - `true_false`
 * - `fill_in_blank`
 * - `numerical` (with range/tolerance support)
 * - `match_the_following`
 * - `assertion_reason`
 * - `ordering`
 * - Objective `case_study`, `passage_based`, and `media_question` items
 *
 * Applies `negativeMarks` ONLY on attempted incorrect answers (NEVER on unattempted items).
 */
export function scoreObjectiveQuestion(
  snapshot: ImmutableQuestionSnapshot,
  answer: AttemptAnswerValue | null | undefined,
  options?: { numericalTolerance?: number },
): DeterministicQuestionOutcome {
  const isDescriptiveType =
    snapshot.questionType === 'short_answer' ||
    snapshot.questionType === 'long_answer' ||
    snapshot.questionType === 'essay' ||
    snapshot.questionType === 'derivation';

  const hasObjectiveOptions = snapshot.options.some(
    (opt) =>
      opt.isCorrect === true ||
      typeof opt.orderIndex === 'number' ||
      (typeof opt.matchTarget === 'string' &&
        opt.matchTarget.trim().length > 0),
  );

  if (
    isDescriptiveType ||
    (snapshot.evaluationMethod !== 'deterministic_auto' &&
      !hasObjectiveOptions &&
      snapshot.questionType !== 'fill_in_blank' &&
      snapshot.questionType !== 'numerical')
  ) {
    return {
      status: 'not_applicable',
      awardedMarks: 0,
      negativeDeduction: 0,
    };
  }

  if (!isAnswerAttempted(snapshot, answer)) {
    return {
      status: 'unattempted',
      awardedMarks: 0,
      negativeDeduction: 0,
    };
  }

  const safeAnswer = answer!;
  let isCorrect = false;

  switch (snapshot.questionType) {
    case 'single_choice_mcq':
    case 'multiple_choice_mcq':
    case 'true_false':
    case 'assertion_reason': {
      const correctIds = snapshot.options
        .filter((opt) => opt.isCorrect === true)
        .map((opt) => opt.id);
      const selectedIds = Array.from(
        new Set(safeAnswer.selectedOptionIds ?? []),
      );
      const correctSet = new Set(correctIds);
      isCorrect =
        correctSet.size > 0 &&
        selectedIds.length === correctSet.size &&
        selectedIds.every((id) => correctSet.has(id));
      break;
    }

    case 'fill_in_blank': {
      const candidateText = (safeAnswer.textAnswer ?? '').trim().toLowerCase();
      const acceptedTokens = (snapshot.answerKeySummary ?? '')
        .split(/[|;]/)
        .map((part) => part.trim().toLowerCase())
        .filter((part) => part.length > 0);
      isCorrect =
        candidateText.length > 0 && acceptedTokens.includes(candidateText);
      break;
    }

    case 'numerical': {
      const spec = parseNumericalAnswerSpec(
        snapshot.answerKeySummary,
        options?.numericalTolerance,
      );
      const candidateNumber = safeAnswer.numericAnswer;
      if (
        spec &&
        typeof candidateNumber === 'number' &&
        Number.isFinite(candidateNumber)
      ) {
        isCorrect =
          Math.abs(candidateNumber - spec.target) <= spec.tolerance + 1e-9;
      }
      break;
    }

    case 'ordering': {
      const expectedOrderedIds = [...snapshot.options]
        .sort((a, b) => {
          const orderA =
            typeof a.orderIndex === 'number' ? a.orderIndex : Number.MAX_SAFE_INTEGER;
          const orderB =
            typeof b.orderIndex === 'number' ? b.orderIndex : Number.MAX_SAFE_INTEGER;
          return orderA - orderB;
        })
        .map((opt) => opt.id);
      const submittedOrder = safeAnswer.orderedIds ?? [];
      isCorrect =
        expectedOrderedIds.length > 0 &&
        submittedOrder.length === expectedOrderedIds.length &&
        submittedOrder.every((id, index) => id === expectedOrderedIds[index]);
      break;
    }

    case 'match_the_following': {
      const expectedPairs = snapshot.options
        .filter(
          (opt) =>
            typeof opt.matchTarget === 'string' &&
            opt.matchTarget.trim().length > 0,
        )
        .map((opt) => ({
          leftId: opt.id,
          rightId: opt.matchTarget!.trim(),
        }));
      const submittedPairs = safeAnswer.matchedPairs ?? [];
      const submittedMap = new Map<string, string>();
      for (const pair of submittedPairs) {
        submittedMap.set(pair.leftId, pair.rightId);
      }
      isCorrect =
        expectedPairs.length > 0 &&
        submittedPairs.length === expectedPairs.length &&
        expectedPairs.every(
          (exp) => submittedMap.get(exp.leftId) === exp.rightId,
        );
      break;
    }

    case 'case_study':
    case 'passage_based':
    case 'media_question': {
      const correctIds = snapshot.options
        .filter((opt) => opt.isCorrect === true)
        .map((opt) => opt.id);
      if (correctIds.length > 0) {
        const selectedIds = Array.from(
          new Set(safeAnswer.selectedOptionIds ?? []),
        );
        const correctSet = new Set(correctIds);
        isCorrect =
          selectedIds.length === correctSet.size &&
          selectedIds.every((id) => correctSet.has(id));
      } else if (
        snapshot.evaluationMethod === 'deterministic_auto' &&
        snapshot.answerKeySummary
      ) {
        const candidateText = (safeAnswer.textAnswer ?? '')
          .trim()
          .toLowerCase();
        const acceptedTokens = snapshot.answerKeySummary
          .split(/[|;]/)
          .map((part) => part.trim().toLowerCase())
          .filter((part) => part.length > 0);
        isCorrect =
          candidateText.length > 0 && acceptedTokens.includes(candidateText);
      } else {
        return {
          status: 'not_applicable',
          awardedMarks: 0,
          negativeDeduction: 0,
        };
      }
      break;
    }
  }

  if (isCorrect) {
    return {
      status: 'correct',
      awardedMarks: normalizeZero(snapshot.marks),
      negativeDeduction: 0,
    };
  }

  const negativeDeduction = normalizeZero(Math.max(0, snapshot.negativeMarks));
  return {
    status: 'incorrect',
    awardedMarks: normalizeZero(-negativeDeduction),
    negativeDeduction,
  };
}

/**
 * Pure priority resolver for a question evaluation entry:
 * 1. Latest `humanReviews` entry (`finalSource: "human_override"`) -> AI NEVER overwrites human marks.
 * 2. Deterministic objective outcome (`finalSource: "deterministic"`).
 * 3. AI-assisted rubric assessment (`finalSource: "ai_pending_approval"`).
 * 4. Ungraded pending human review (`finalSource: "ungraded"`).
 */
export function resolveEffectiveQuestionMarks(input: {
  readonly deterministicOutcome: DeterministicQuestionOutcome | null;
  readonly aiEvaluation: AiQuestionAssessment | null;
  readonly humanReviews: readonly HumanQuestionReview[];
  readonly mandatoryHumanReview: boolean;
  readonly evaluationMethod: QuestionEvaluationMethod;
}): {
  readonly effectiveAwardedMarks: number;
  readonly finalSource: QuestionEvaluationFinalSource;
  readonly needsHumanReview: boolean;
} {
  const {
    deterministicOutcome,
    aiEvaluation,
    humanReviews,
    mandatoryHumanReview,
    evaluationMethod,
  } = input;

  const latestHuman = humanReviews[humanReviews.length - 1];
  if (latestHuman !== undefined) {
    return {
      effectiveAwardedMarks: normalizeZero(latestHuman.awardedMarks),
      finalSource: 'human_override',
      needsHumanReview: !latestHuman.approved,
    };
  }

  if (
    deterministicOutcome !== null &&
    deterministicOutcome.status !== 'not_applicable'
  ) {
    const requiresManualSignOff =
      mandatoryHumanReview && evaluationMethod !== 'deterministic_auto';
    return {
      effectiveAwardedMarks: normalizeZero(deterministicOutcome.awardedMarks),
      finalSource: 'deterministic',
      needsHumanReview: requiresManualSignOff,
    };
  }

  if (aiEvaluation !== null) {
    const needsReview =
      mandatoryHumanReview ||
      evaluationMethod === 'manual_teacher' ||
      aiEvaluation.flaggedForHumanReview ||
      aiEvaluation.confidenceScore < AI_CONFIDENCE_REVIEW_THRESHOLD;
    return {
      effectiveAwardedMarks: normalizeZero(aiEvaluation.suggestedMarks),
      finalSource: 'ai_pending_approval',
      needsHumanReview: needsReview,
    };
  }

  return {
    effectiveAwardedMarks: 0,
    finalSource: 'ungraded',
    needsHumanReview: true,
  };
}

export function computeEvaluationTotals(
  questionEvaluations: readonly QuestionEvaluationEntry[],
  mandatoryHumanReview: boolean,
): {
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly totalNegativeMarks: number;
  readonly accuracyPercent: number;
  readonly completionPercent: number;
  readonly hasPendingHumanReview: boolean;
} {
  let totalObtainedMarks = 0;
  let totalMaxMarks = 0;
  let totalNegativeMarks = 0;
  let attemptedCount = 0;
  let correctEquivalentCount = 0;
  let hasPendingHumanReview = false;

  for (const entry of questionEvaluations) {
    totalObtainedMarks += entry.effectiveAwardedMarks;
    totalMaxMarks += entry.maxMarks;

    if (
      entry.deterministicOutcome &&
      entry.deterministicOutcome.status === 'incorrect' &&
      entry.finalSource === 'deterministic'
    ) {
      totalNegativeMarks += entry.deterministicOutcome.negativeDeduction;
    } else if (entry.effectiveAwardedMarks < 0) {
      totalNegativeMarks += Math.abs(entry.effectiveAwardedMarks);
    }

    const attempted =
      entry.originalAnswerSnapshot !== null &&
      ((Array.isArray(entry.originalAnswerSnapshot.selectedOptionIds) &&
        entry.originalAnswerSnapshot.selectedOptionIds.length > 0) ||
        (typeof entry.originalAnswerSnapshot.textAnswer === 'string' &&
          entry.originalAnswerSnapshot.textAnswer.trim().length > 0) ||
        (typeof entry.originalAnswerSnapshot.numericAnswer === 'number' &&
          Number.isFinite(entry.originalAnswerSnapshot.numericAnswer)) ||
        (Array.isArray(entry.originalAnswerSnapshot.orderedIds) &&
          entry.originalAnswerSnapshot.orderedIds.length > 0) ||
        (Array.isArray(entry.originalAnswerSnapshot.matchedPairs) &&
          entry.originalAnswerSnapshot.matchedPairs.length > 0));

    if (attempted) {
      attemptedCount += 1;
      if (
        entry.deterministicOutcome?.status === 'correct' ||
        (entry.maxMarks > 0 && entry.effectiveAwardedMarks > 0)
      ) {
        correctEquivalentCount += 1;
      }
    }

    if (
      entry.needsHumanReview ||
      (mandatoryHumanReview &&
        entry.evaluationMethod !== 'deterministic_auto' &&
        entry.humanReviews.length === 0)
    ) {
      hasPendingHumanReview = true;
    }
  }

  const totalCount = questionEvaluations.length;
  const accuracyPercent =
    attemptedCount > 0
      ? normalizeZero((correctEquivalentCount / attemptedCount) * 100)
      : 0;
  const completionPercent =
    totalCount > 0 ? normalizeZero((attemptedCount / totalCount) * 100) : 0;

  return {
    totalObtainedMarks: normalizeZero(totalObtainedMarks),
    totalMaxMarks: normalizeZero(totalMaxMarks),
    totalNegativeMarks: normalizeZero(totalNegativeMarks),
    accuracyPercent,
    completionPercent,
    hasPendingHumanReview,
  };
}

/**
 * Pure analytics builder computing section, difficulty, topic, accuracy,
 * completion, negative-marking impact, and time-spent breakdowns.
 */
export function buildAttemptAnalytics(
  evaluation: AttemptEvaluationRecord,
  snapshot: PublishedTestSnapshot,
  topicByQuestionSnapshotId?: Readonly<Record<string, string>>,
): AttemptAnalyticsReport {
  const questionBySnapshotId = new Map<string, ImmutableQuestionSnapshot>();
  for (const section of snapshot.sections) {
    for (const item of section.questions) {
      questionBySnapshotId.set(item.snapshot.snapshotId, item.snapshot);
    }
  }

  const sectionMap = new Map<
    string,
    {
      sectionId: string;
      title: string;
      obtainedMarks: number;
      maxMarks: number;
      negativeMarks: number;
      correctCount: number;
      incorrectCount: number;
      unattemptedCount: number;
    }
  >();

  for (const section of [...snapshot.sections].sort(
    (a, b) => a.order - b.order,
  )) {
    sectionMap.set(section.id, {
      sectionId: section.id,
      title: section.title,
      obtainedMarks: 0,
      maxMarks: 0,
      negativeMarks: 0,
      correctCount: 0,
      incorrectCount: 0,
      unattemptedCount: 0,
    });
  }

  const difficultyMap = new Map<
    string,
    { difficulty: string; obtainedMarks: number; maxMarks: number; count: number }
  >();
  const topicMap = new Map<
    string,
    { topicKey: string; obtainedMarks: number; maxMarks: number; count: number }
  >();

  for (const entry of evaluation.questionEvaluations) {
    const qSnap = questionBySnapshotId.get(entry.questionSnapshotId);
    const secAcc =
      sectionMap.get(entry.sectionId) ??
      (() => {
        const fallback = {
          sectionId: entry.sectionId,
          title: entry.sectionId,
          obtainedMarks: 0,
          maxMarks: 0,
          negativeMarks: 0,
          correctCount: 0,
          incorrectCount: 0,
          unattemptedCount: 0,
        };
        sectionMap.set(entry.sectionId, fallback);
        return fallback;
      })();

    secAcc.obtainedMarks += entry.effectiveAwardedMarks;
    secAcc.maxMarks += entry.maxMarks;

    const negDeduction =
      entry.deterministicOutcome?.status === 'incorrect' &&
      entry.finalSource === 'deterministic'
        ? entry.deterministicOutcome.negativeDeduction
        : entry.effectiveAwardedMarks < 0
          ? Math.abs(entry.effectiveAwardedMarks)
          : 0;
    secAcc.negativeMarks += negDeduction;

    const isAttempted =
      qSnap !== undefined
        ? isAnswerAttempted(qSnap, entry.originalAnswerSnapshot)
        : entry.originalAnswerSnapshot !== null;

    if (!isAttempted) {
      secAcc.unattemptedCount += 1;
    } else if (
      entry.deterministicOutcome?.status === 'correct' ||
      entry.effectiveAwardedMarks > 0
    ) {
      secAcc.correctCount += 1;
    } else {
      secAcc.incorrectCount += 1;
    }

    const difficultyKey = qSnap?.difficulty ?? 'medium';
    const diffAcc = difficultyMap.get(difficultyKey) ?? {
      difficulty: difficultyKey,
      obtainedMarks: 0,
      maxMarks: 0,
      count: 0,
    };
    diffAcc.obtainedMarks = normalizeZero(
      diffAcc.obtainedMarks + entry.effectiveAwardedMarks,
    );
    diffAcc.maxMarks = normalizeZero(diffAcc.maxMarks + entry.maxMarks);
    diffAcc.count += 1;
    difficultyMap.set(difficultyKey, diffAcc);

    const topicKey =
      topicByQuestionSnapshotId?.[entry.questionSnapshotId] ??
      (qSnap?.sourceAttribution && qSnap.sourceAttribution.trim().length > 0
        ? qSnap.sourceAttribution.trim()
        : secAcc.title);
    const topAcc = topicMap.get(topicKey) ?? {
      topicKey,
      obtainedMarks: 0,
      maxMarks: 0,
      count: 0,
    };
    topAcc.obtainedMarks = normalizeZero(
      topAcc.obtainedMarks + entry.effectiveAwardedMarks,
    );
    topAcc.maxMarks = normalizeZero(topAcc.maxMarks + entry.maxMarks);
    topAcc.count += 1;
    topicMap.set(topicKey, topAcc);
  }

  const sections: SectionAnalyticsSummary[] = Array.from(
    sectionMap.values(),
  ).map((sec) => {
    const attemptedInSection = sec.correctCount + sec.incorrectCount;
    return {
      sectionId: sec.sectionId,
      title: sec.title,
      obtainedMarks: normalizeZero(sec.obtainedMarks),
      maxMarks: normalizeZero(sec.maxMarks),
      negativeMarks: normalizeZero(sec.negativeMarks),
      correctCount: sec.correctCount,
      incorrectCount: sec.incorrectCount,
      unattemptedCount: sec.unattemptedCount,
      accuracyPercent:
        attemptedInSection > 0
          ? normalizeZero((sec.correctCount / attemptedInSection) * 100)
          : 0,
    };
  });

  const percentage =
    evaluation.totalMaxMarks > 0
      ? normalizeZero(
          (evaluation.totalObtainedMarks / evaluation.totalMaxMarks) * 100,
        )
      : 0;

  return {
    attemptId: evaluation.attemptId,
    testId: evaluation.testId,
    totalObtainedMarks: evaluation.totalObtainedMarks,
    totalMaxMarks: evaluation.totalMaxMarks,
    percentage,
    accuracyPercent: evaluation.accuracyPercent,
    completionPercent: evaluation.completionPercent,
    negativeMarkingImpact: evaluation.totalNegativeMarks,
    timeSpentSeconds: evaluation.timeSpentSeconds,
    sections,
    difficultyBreakdown: Array.from(difficultyMap.values()),
    topicBreakdown: Array.from(topicMap.values()),
  };
}
