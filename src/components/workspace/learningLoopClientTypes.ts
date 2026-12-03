export type ClientLinkedActivityKind =
  | 'practice'
  | 'examination'
  | 'revision'
  | 'assignment_ref';

export type ClientScheduleItemStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'partially_completed'
  | 'skipped'
  | 'rescheduled';

export type ClientAttemptStatus =
  | 'waiting_lobby'
  | 'in_progress'
  | 'paused'
  | 'submitted'
  | 'auto_submitted_expired';

export type ClientAttemptMode = 'examination' | 'practice' | 'revision';

export type ClientErrorNotebookCategory =
  | 'conceptual'
  | 'factual'
  | 'recall'
  | 'application'
  | 'calculation'
  | 'carelessness'
  | 'time_management';

export type ClientTestVisibility =
  | 'public_discoverable'
  | 'private'
  | 'invite_only'
  | 'unlisted'
  | 'institution_restricted';

export type ClientTestMonetizationKind =
  | 'free'
  | 'paid'
  | 'subscription'
  | 'institution_included';

export const CLIENT_WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT = 70;

export const CLIENT_ERROR_CATEGORY_ORDER: readonly ClientErrorNotebookCategory[] =
  [
    'conceptual',
    'factual',
    'recall',
    'application',
    'calculation',
    'carelessness',
    'time_management',
  ];

export interface ClientPlanActivityAssessmentLink {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly instanceId: string;
  readonly scheduleItemId: string;
  readonly kind: ClientLinkedActivityKind;
  readonly testId: string | null;
  readonly publishedSnapshotId: string | null;
  readonly externalAssignmentRef: string | null;
  readonly titleSnapshot: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientTopicMasteryRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly topicKey: string;
  readonly syllabusId: string | null;
  readonly subjectId: string | null;
  readonly selfReportedCoveragePercent: number;
  readonly measuredAssessmentMasteryPercent: number;
  readonly assessedQuestionCount: number;
  readonly correctQuestionCount: number;
  readonly practiceAccuracyPercent: number | null;
  readonly examinationAccuracyPercent: number | null;
  readonly syncedEvaluationIds: readonly string[];
  readonly lastAssessedAt: string | null;
  readonly updatedAt: string;
}

export interface ClientLearningLoopSyncOutcome {
  readonly evaluationId: string;
  readonly updatedTopics: readonly ClientTopicMasteryRecord[];
  readonly createdErrorEntriesCount: number;
  readonly createdErrorEntryIds: readonly string[];
  readonly stagedProposalIds: readonly string[];
  readonly alreadySynced: boolean;
}

export interface ClientLinkedActivityStatusView {
  readonly link: ClientPlanActivityAssessmentLink;
  readonly scheduleItemTitle: string;
  readonly scheduledDate: string;
  readonly scheduleStatus: ClientScheduleItemStatus;
  readonly entitlementAllowed: boolean;
  readonly entitlementReason: string;
  readonly latestAttemptId: string | null;
  readonly latestAttemptStatus: ClientAttemptStatus | null;
  readonly latestReleasedScorePercent: number | null;
}

export interface ClientLearnerLearningLoopSummary {
  readonly userId: string;
  readonly generatedAt: string;
  readonly activePlanCount: number;
  readonly averageScheduleCoveragePercent: number;
  readonly averageMeasuredMasteryPercent: number;
  readonly masteryCoverageGapPercent: number;
  readonly linkedActivities: readonly ClientLinkedActivityStatusView[];
  readonly topicMastery: readonly ClientTopicMasteryRecord[];
  readonly weakTopics: readonly ClientTopicMasteryRecord[];
  readonly unresolvedErrorCount: number;
  readonly errorCountsByCategory: Record<ClientErrorNotebookCategory, number>;
  readonly pendingProposalCount: number;
  readonly releasedEvaluationCount: number;
}

export interface ClientLearningLoopScheduleItemPicker {
  readonly id: string;
  readonly title: string;
  readonly topicId: string | null;
  readonly scheduledDate: string;
  readonly status: ClientScheduleItemStatus;
}

export interface ClientLearningLoopPlanInstancePicker {
  readonly id: string;
  readonly title: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly items: readonly ClientLearningLoopScheduleItemPicker[];
}

export interface ClientLearningLoopAccessibleTestPicker {
  readonly testId: string;
  readonly snapshotId: string;
  readonly title: string;
  readonly versionNumber: number;
  readonly visibility: ClientTestVisibility;
  readonly monetizationKind: ClientTestMonetizationKind;
}

export interface ClientLearningLoopReleasedEvaluationPicker {
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly testTitle: string;
  readonly mode: ClientAttemptMode;
  readonly totalObtainedMarks: number;
  readonly totalMaxMarks: number;
  readonly scorePercent: number;
  readonly releasedAt: string;
  readonly alreadySynced: boolean;
}

export function formatLinkedActivityKindLabel(
  kind: ClientLinkedActivityKind,
): string {
  switch (kind) {
    case 'practice':
      return 'Practice';
    case 'examination':
      return 'Examination';
    case 'revision':
      return 'Revision';
    case 'assignment_ref':
      return 'Assignment Ref';
  }
}

export function formatScheduleItemStatusLabel(
  status: ClientScheduleItemStatus,
): string {
  switch (status) {
    case 'not_started':
      return 'Not started';
    case 'in_progress':
      return 'In progress';
    case 'completed':
      return 'Completed';
    case 'partially_completed':
      return 'Partially completed';
    case 'skipped':
      return 'Skipped';
    case 'rescheduled':
      return 'Rescheduled';
  }
}

export function formatAttemptStatusLabel(
  status: ClientAttemptStatus | null,
): string {
  if (!status) {
    return 'No attempts yet';
  }
  switch (status) {
    case 'waiting_lobby':
      return 'Waiting lobby';
    case 'in_progress':
      return 'In progress';
    case 'paused':
      return 'Paused';
    case 'submitted':
      return 'Submitted';
    case 'auto_submitted_expired':
      return 'Auto-submitted (expired)';
  }
}

export function formatErrorCategoryLabel(
  category: ClientErrorNotebookCategory,
): string {
  switch (category) {
    case 'conceptual':
      return 'Conceptual';
    case 'factual':
      return 'Factual';
    case 'recall':
      return 'Recall';
    case 'application':
      return 'Application';
    case 'calculation':
      return 'Calculation';
    case 'carelessness':
      return 'Carelessness';
    case 'time_management':
      return 'Time Management';
  }
}
