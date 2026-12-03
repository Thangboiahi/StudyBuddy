export type ClientEvaluationStatus =
  | 'pending_review'
  | 'ai_evaluated_needs_review'
  | 'human_reviewed'
  | 'finalized';

export type ClientEvaluationReleaseStatus = 'unreleased' | 'released';

export type ClientEvaluationWorkspaceScope = 'personal' | 'institution';

export type ClientQuestionEvaluationFinalSource =
  | 'deterministic'
  | 'ai_pending_approval'
  | 'human_override'
  | 'ungraded';

export type ClientDeterministicOutcomeStatus =
  | 'correct'
  | 'incorrect'
  | 'unattempted'
  | 'not_applicable';

export type ClientRankingScope =
  | 'overall'
  | 'sectional'
  | 'institution_batch';

export type ClientRankingVisibility =
  | 'public'
  | 'private'
  | 'anonymous'
  | 'friends_only'
  | 'disabled';

export type ClientResultReleasePolicy =
  | 'immediate_after_submission'
  | 'scheduled_release'
  | 'manual_after_review';

export type ClientAttemptMode = 'examination' | 'practice' | 'revision';

export type ClientAttemptStatus =
  | 'waiting_lobby'
  | 'in_progress'
  | 'submitted'
  | 'auto_submitted_expired';

export interface ClientAttemptAnswerValue {
  readonly selectedOptionIds?: string[];
  readonly textAnswer?: string | null;
  readonly numericAnswer?: number | null;
  readonly orderedIds?: string[];
  readonly matchedPairs?: Array<{
    readonly leftId: string;
    readonly rightId: string;
  }>;
  readonly flaggedForReview?: boolean;
  readonly bookmarked?: boolean;
}

export interface ClientDeterministicQuestionOutcome {
  readonly status: ClientDeterministicOutcomeStatus;
  readonly awardedMarks: number;
  readonly negativeDeduction: number;
}

export interface ClientAiQuestionAssessment {
  readonly suggestedMarks: number;
  readonly maxMarks: number;
  readonly confidenceScore: number;
  readonly uncertaintyNote: string | null;
  readonly rubricMatches: string[];
  readonly flaggedForHumanReview: boolean;
  readonly evaluatedAt: string;
  readonly modelMetadata: string;
}

export interface ClientHumanQuestionReview {
  readonly evaluatorUserId: string;
  readonly awardedMarks: number;
  readonly comment: string;
  readonly approved: boolean;
  readonly reviewedAt: string;
}

export interface ClientQuestionEvaluationEntry {
  readonly questionSnapshotId: string;
  readonly sectionId: string;
  readonly questionType: string;
  readonly evaluationMethod: string;
  readonly maxMarks: number;
  readonly negativeMarks: number;
  readonly originalAnswerSnapshot: ClientAttemptAnswerValue | null;
  readonly deterministicOutcome: ClientDeterministicQuestionOutcome | null;
  readonly aiEvaluation: ClientAiQuestionAssessment | null;
  readonly humanReviews: ClientHumanQuestionReview[];
  readonly effectiveAwardedMarks: number;
  readonly finalSource: ClientQuestionEvaluationFinalSource;
  readonly needsHumanReview: boolean;
}

export interface ClientReleasedQuestionResultEntry
  extends ClientQuestionEvaluationEntry {
  readonly answerKeySummary: string | null;
  readonly acceptedAnswers: string[];
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly sourceAttribution: string;
}

export interface ClientRecalculationRecord {
  readonly revisionNumber: number;
  readonly triggeredByUserId: string;
  readonly reason: string;
  readonly previousTotalScore: number;
  readonly newTotalScore: number;
  readonly recalculatedAt: string;
}

export interface ClientAttemptEvaluationRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: ClientEvaluationWorkspaceScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: ClientAttemptMode;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly mandatoryHumanReview: boolean;
  readonly evaluationStatus: ClientEvaluationStatus;
  readonly releaseStatus: ClientEvaluationReleaseStatus;
  readonly releasedAt: string | null;
  readonly releasedByUserId: string | null;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly totalNegativeMarks: number;
  readonly accuracyPercent: number;
  readonly completionPercent: number;
  readonly timeSpentSeconds: number;
  readonly questionEvaluations: ClientQuestionEvaluationEntry[];
  readonly recalculationHistory: ClientRecalculationRecord[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientSectionAnalyticsSummary {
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

export interface ClientAttemptAnalyticsReport {
  readonly attemptId: string;
  readonly testId: string;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly percentage: number;
  readonly accuracyPercent: number;
  readonly completionPercent: number;
  readonly negativeMarkingImpact: number;
  readonly timeSpentSeconds: number;
  readonly sections: ClientSectionAnalyticsSummary[];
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

export interface ClientCandidateResultView {
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: ClientAttemptMode;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly evaluationStatus: ClientEvaluationStatus;
  readonly releaseStatus: ClientEvaluationReleaseStatus;
  readonly resultReleasePolicy: ClientResultReleasePolicy;
  readonly releasedAt: string | null;
  readonly totalMaxMarks: number;
  readonly timeSpentSeconds: number;
  readonly completionPercent: number;
  readonly totalObtainedMarks?: number;
  readonly totalNegativeMarks?: number;
  readonly accuracyPercent?: number;
  readonly analytics?: ClientAttemptAnalyticsReport;
  readonly questionEvaluations?: ClientQuestionEvaluationEntry[];
  readonly releasedQuestions?: ClientReleasedQuestionResultEntry[];
  readonly recalculationHistory?: ClientRecalculationRecord[];
}

export interface ClientRankingEntry {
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

export interface ClientRankingBoardView {
  readonly testId: string;
  readonly scope: ClientRankingScope;
  readonly sectionId?: string | null;
  readonly tenantId?: string | null;
  readonly visibility: ClientRankingVisibility;
  readonly participantCount: number;
  readonly minimumParticipantThreshold: number;
  readonly thresholdMet: boolean;
  readonly tieBreakerRule: 'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission';
  readonly entries: ClientRankingEntry[];
}

export interface ClientSubmittedAttemptSummary {
  readonly attemptId: string;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: ClientAttemptMode;
  readonly status: ClientAttemptStatus;
  readonly attemptNumber: number;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly startedAt: string | null;
  readonly submittedAt: string | null;
  readonly hasEvaluation: boolean;
}

export interface ClientResultsTestSummary {
  readonly testId: string;
  readonly snapshotId: string;
  readonly title: string;
  readonly versionNumber: number;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly rankingVisibility: ClientRankingVisibility;
  readonly resultReleasePolicy: ClientResultReleasePolicy;
  readonly isOwnedByCurrentUser: boolean;
  readonly sections: Array<{
    readonly id: string;
    readonly title: string;
  }>;
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0m 0s';
  }
  const safe = Math.round(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${secs}s`;
}

export function formatAnswerSummary(
  answer: ClientAttemptAnswerValue | null,
): string {
  if (!answer) {
    return 'Unattempted (no response saved)';
  }
  if (answer.selectedOptionIds && answer.selectedOptionIds.length > 0) {
    return `Selected options: ${answer.selectedOptionIds.join(', ')}`;
  }
  if (typeof answer.numericAnswer === 'number') {
    return `Numerical answer: ${answer.numericAnswer}`;
  }
  if (answer.orderedIds && answer.orderedIds.length > 0) {
    return `Ordered sequence: ${answer.orderedIds.join(' -> ')}`;
  }
  if (answer.matchedPairs && answer.matchedPairs.length > 0) {
    return `Matched pairs: ${answer.matchedPairs
      .map((pair) => `${pair.leftId} = ${pair.rightId}`)
      .join('; ')}`;
  }
  if (typeof answer.textAnswer === 'string' && answer.textAnswer.trim().length > 0) {
    return answer.textAnswer.trim();
  }
  return 'Unattempted (no response saved)';
}

export function formatReleasePolicyLabel(
  policy: ClientResultReleasePolicy,
): string {
  switch (policy) {
    case 'immediate_after_submission':
      return 'Immediate after submission';
    case 'scheduled_release':
      return 'Scheduled release window';
    case 'manual_after_review':
      return 'Manual release after examiner review';
  }
}

export function formatEvaluationStatusLabel(
  status: ClientEvaluationStatus,
): string {
  switch (status) {
    case 'pending_review':
      return 'Pending Review';
    case 'ai_evaluated_needs_review':
      return 'AI Evaluated (Review Required)';
    case 'human_reviewed':
      return 'Human Reviewed (In Progress)';
    case 'finalized':
      return 'Finalized';
  }
}

export function formatRankingVisibilityLabel(
  visibility: ClientRankingVisibility,
): string {
  switch (visibility) {
    case 'public':
      return 'Public Leaderboard';
    case 'anonymous':
      return 'Anonymous Masked Leaderboard';
    case 'private':
      return 'Private (Author Only)';
    case 'friends_only':
      return 'Friends & Study Circle Only';
    case 'disabled':
      return 'Rankings Disabled';
  }
}

export function formatTieBreakerLabel(
  rule: ClientRankingBoardView['tieBreakerRule'],
): string {
  if (
    rule ===
    'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission'
  ) {
    return 'Higher Marks -> Higher Accuracy % -> Faster Time -> Earlier Submission';
  }
  return rule;
}
