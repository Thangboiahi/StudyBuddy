import 'server-only';
import type {
  RankingVisibility,
  ResultReleasePolicy,
} from '@/server/assessments/types';
import type {
  AttemptAnswerValue,
  AttemptMode,
} from '@/server/exam-delivery/types';
import type {
  QuestionEvaluationMethod,
  QuestionTypeKind,
} from '@/server/question-bank/types';

export type EvaluationStatus =
  | 'pending_review'
  | 'ai_evaluated_needs_review'
  | 'human_reviewed'
  | 'finalized';

export type EvaluationReleaseStatus = 'unreleased' | 'released';

export type EvaluationWorkspaceScope = 'personal' | 'institution';

export type QuestionEvaluationFinalSource =
  | 'deterministic'
  | 'ai_pending_approval'
  | 'human_override'
  | 'ungraded';

export type DeterministicOutcomeStatus =
  | 'correct'
  | 'incorrect'
  | 'unattempted'
  | 'not_applicable';

export type RankingScope = 'overall' | 'sectional' | 'institution_batch';

export const VALID_EVALUATION_STATUSES = new Set<EvaluationStatus>([
  'pending_review',
  'ai_evaluated_needs_review',
  'human_reviewed',
  'finalized',
]);

export const VALID_EVALUATION_RELEASE_STATUSES =
  new Set<EvaluationReleaseStatus>(['unreleased', 'released']);

export const VALID_EVALUATION_WORKSPACE_SCOPES =
  new Set<EvaluationWorkspaceScope>(['personal', 'institution']);

export const VALID_QUESTION_EVALUATION_FINAL_SOURCES =
  new Set<QuestionEvaluationFinalSource>([
    'deterministic',
    'ai_pending_approval',
    'human_override',
    'ungraded',
  ]);

export const VALID_RANKING_SCOPES = new Set<RankingScope>([
  'overall',
  'sectional',
  'institution_batch',
]);

export const AI_CONFIDENCE_REVIEW_THRESHOLD = 0.75;

export interface DeterministicQuestionOutcome {
  readonly status: DeterministicOutcomeStatus;
  readonly awardedMarks: number;
  readonly negativeDeduction: number;
}

export interface AiQuestionAssessment {
  readonly suggestedMarks: number;
  readonly maxMarks: number;
  readonly confidenceScore: number;
  readonly uncertaintyNote: string | null;
  readonly rubricMatches: string[];
  readonly flaggedForHumanReview: boolean;
  readonly evaluatedAt: string;
  readonly modelMetadata: string;
}

export interface HumanQuestionReview {
  readonly evaluatorUserId: string;
  readonly awardedMarks: number;
  readonly comment: string;
  readonly approved: boolean;
  readonly reviewedAt: string;
}

export interface QuestionEvaluationEntry {
  readonly questionSnapshotId: string;
  readonly sectionId: string;
  readonly questionType: QuestionTypeKind;
  readonly evaluationMethod: QuestionEvaluationMethod;
  readonly maxMarks: number;
  readonly negativeMarks: number;
  readonly originalAnswerSnapshot: AttemptAnswerValue | null;
  readonly deterministicOutcome: DeterministicQuestionOutcome | null;
  readonly aiEvaluation: AiQuestionAssessment | null;
  readonly humanReviews: HumanQuestionReview[];
  readonly effectiveAwardedMarks: number;
  readonly finalSource: QuestionEvaluationFinalSource;
  readonly needsHumanReview: boolean;
}

export interface RecalculationRecord {
  readonly revisionNumber: number;
  readonly triggeredByUserId: string;
  readonly reason: string;
  readonly previousTotalScore: number;
  readonly newTotalScore: number;
  readonly recalculatedAt: string;
}

export interface AttemptEvaluationRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: EvaluationWorkspaceScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: AttemptMode;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly mandatoryHumanReview: boolean;
  readonly evaluationStatus: EvaluationStatus;
  readonly releaseStatus: EvaluationReleaseStatus;
  readonly releasedAt: string | null;
  readonly releasedByUserId: string | null;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly totalNegativeMarks: number;
  readonly accuracyPercent: number;
  readonly completionPercent: number;
  readonly timeSpentSeconds: number;
  readonly questionEvaluations: QuestionEvaluationEntry[];
  readonly recalculationHistory: RecalculationRecord[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SectionAnalyticsSummary {
  readonly sectionId: string;
  readonly title: string;
  readonly obtainedMarks: number;
  readonly maxMarks: number;
  readonly negativeMarks: number;
  readonly correctCount: number;
  readonly incorrectCount: number;
  readonly unattemptedCount: number;
  readonly accuracyPercent: number;
}

export interface AttemptAnalyticsReport {
  readonly attemptId: string;
  readonly testId: string;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly percentage: number;
  readonly accuracyPercent: number;
  readonly completionPercent: number;
  readonly negativeMarkingImpact: number;
  readonly timeSpentSeconds: number;
  readonly sections: SectionAnalyticsSummary[];
  readonly difficultyBreakdown: Array<{
    readonly difficulty: string;
    readonly obtainedMarks: number;
    readonly maxMarks: number;
    readonly count: number;
  }>;
  readonly topicBreakdown: Array<{
    readonly topicKey: string;
    readonly obtainedMarks: number;
    readonly maxMarks: number;
    readonly count: number;
  }>;
}

export interface ReleasedQuestionResultEntry {
  readonly questionSnapshotId: string;
  readonly sectionId: string;
  readonly questionType: QuestionTypeKind;
  readonly evaluationMethod: QuestionEvaluationMethod;
  readonly maxMarks: number;
  readonly negativeMarks: number;
  readonly originalAnswerSnapshot: AttemptAnswerValue | null;
  readonly deterministicOutcome: DeterministicQuestionOutcome | null;
  readonly aiEvaluation: AiQuestionAssessment | null;
  readonly humanReviews: HumanQuestionReview[];
  readonly effectiveAwardedMarks: number;
  readonly finalSource: QuestionEvaluationFinalSource;
  readonly needsHumanReview: boolean;
  readonly answerKeySummary: string | null;
  readonly acceptedAnswers: string[];
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly sourceAttribution: string;
}

/**
 * Gated projection of AttemptEvaluationRecord + AttemptAnalyticsReport.
 * When `releaseStatus !== "released"`, omits `questionEvaluations`, `releasedQuestions`,
 * `analytics`, `totalObtainedMarks`, `totalNegativeMarks`, `accuracyPercent`,
 * answer keys, explanations, rubrics, and marks breakdown, returning ONLY
 * safe release-pending metadata.
 */
export interface CandidateResultView {
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: AttemptMode;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly evaluationStatus: EvaluationStatus;
  readonly releaseStatus: EvaluationReleaseStatus;
  readonly resultReleasePolicy: ResultReleasePolicy;
  readonly releasedAt: string | null;
  readonly totalMaxMarks: number;
  readonly timeSpentSeconds: number;
  readonly completionPercent: number;
  readonly totalObtainedMarks?: number;
  readonly totalNegativeMarks?: number;
  readonly accuracyPercent?: number;
  readonly analytics?: AttemptAnalyticsReport;
  readonly questionEvaluations?: QuestionEvaluationEntry[];
  readonly releasedQuestions?: ReleasedQuestionResultEntry[];
  readonly recalculationHistory?: RecalculationRecord[];
}

export interface RankingEntry {
  readonly rank: number;
  readonly displayLabel: string;
  readonly participantUserId: string | null;
  readonly attemptId: string;
  readonly obtainedMarks: number;
  readonly maxMarks: number;
  readonly accuracyPercent: number;
  readonly timeSpentSeconds: number;
  readonly isCurrentUser: boolean;
}

export interface RankingBoardView {
  readonly testId: string;
  readonly scope: RankingScope;
  readonly sectionId?: string | null;
  readonly tenantId?: string | null;
  readonly visibility: RankingVisibility;
  readonly participantCount: number;
  readonly minimumParticipantThreshold: number;
  readonly thresholdMet: boolean;
  readonly tieBreakerRule: 'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission';
  readonly entries: RankingEntry[];
}

export type EvaluationErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'ATTEMPT_NOT_SUBMITTED'
  | 'REVIEW_REQUIRED'
  | 'RANKING_VISIBILITY_DENIED'
  | 'EVALUATION_STORAGE_ERROR';

export class EvaluationRepositoryError extends Error {
  constructor(
    public readonly code: EvaluationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'EvaluationRepositoryError';
  }
}

export function assertValidEvaluationId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export interface EvaluationActorContext {
  readonly userId: string;
  readonly tenantIds?: readonly string[];
  readonly isAuthorizedExaminer?: boolean;
}

export interface EvaluateSubmittedAttemptInput {
  readonly id?: string;
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly mandatoryHumanReview?: boolean;
  readonly numericalToleranceMap?: Readonly<Record<string, number>>;
  readonly now?: Date;
}

export interface RecordAiRubricEvaluationInput {
  readonly evaluationId: string;
  readonly questionSnapshotId: string;
  readonly actorUserId: string;
  readonly tenantIds?: readonly string[];
  readonly isAuthorizedExaminer?: boolean;
  readonly suggestedMarks: number;
  readonly confidenceScore: number;
  readonly uncertaintyNote?: string | null;
  readonly rubricMatches?: readonly string[];
  readonly flaggedForHumanReview?: boolean;
  readonly modelMetadata?: string;
  readonly now?: Date;
}

export interface RecordHumanEvaluationReviewInput {
  readonly evaluationId: string;
  readonly questionSnapshotId: string;
  readonly actor: string | EvaluationActorContext;
  readonly awardedMarks: number;
  readonly comment: string;
  readonly approved?: boolean;
  readonly now?: Date;
}

export interface ReleaseEvaluationResultInput {
  readonly evaluationId: string;
  readonly actor: string | EvaluationActorContext;
  readonly now?: Date;
}

export interface RecalculateAttemptEvaluationInput {
  readonly evaluationId: string;
  readonly actor: string | EvaluationActorContext;
  readonly reason: string;
  readonly numericalToleranceMap?: Readonly<Record<string, number>>;
  readonly now?: Date;
}

export interface GetCandidateResultViewInput {
  readonly attemptId?: string;
  readonly evaluationId?: string;
  readonly actorUserId: string;
}

export interface ComputeOfficialRankingBoardInput {
  readonly testId: string;
  readonly actorUserId: string;
  readonly scope?: RankingScope;
  readonly sectionId?: string | null;
  readonly tenantId?: string | null;
  readonly minimumParticipantThreshold?: number;
  readonly friendUserIds?: readonly string[];
  readonly displayNamesByUserId?: Readonly<Record<string, string>>;
}

export interface EvaluationListFilter {
  readonly ownerUserId?: string;
  readonly testId?: string;
  readonly attemptId?: string;
  readonly publishedSnapshotId?: string;
  readonly mode?: AttemptMode;
  readonly releaseStatus?: EvaluationReleaseStatus;
  readonly evaluationStatus?: EvaluationStatus;
  readonly tenantId?: string | null;
}

export interface EvaluationRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord>;
  getEvaluationById(
    evaluationId: string,
  ): Promise<AttemptEvaluationRecord | null>;
  getEvaluationByAttemptId(
    attemptId: string,
  ): Promise<AttemptEvaluationRecord | null>;
  saveEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord>;
  listEvaluations(
    filter?: EvaluationListFilter,
  ): Promise<AttemptEvaluationRecord[]>;
}
