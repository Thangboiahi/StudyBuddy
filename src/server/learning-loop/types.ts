import 'server-only';
import type { ErrorNotebookCategory } from '@/server/adaptive-planning/types';
import type { AttemptStatus } from '@/server/exam-delivery/types';
import type { ScheduleItemStatus } from '@/server/learning-planner/types';

export type LinkedActivityKind =
  | 'practice'
  | 'examination'
  | 'revision'
  | 'assignment_ref';

export const VALID_LINKED_ACTIVITY_KINDS = new Set<LinkedActivityKind>([
  'practice',
  'examination',
  'revision',
  'assignment_ref',
]);

export const WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT = 70;

export interface PlanActivityAssessmentLink {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly instanceId: string;
  readonly scheduleItemId: string;
  readonly kind: LinkedActivityKind;
  readonly testId: string | null;
  readonly publishedSnapshotId: string | null;
  readonly externalAssignmentRef: string | null;
  readonly titleSnapshot: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TopicMasteryRecord {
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
  readonly syncedEvaluationIds: string[];
  readonly lastAssessedAt: string | null;
  readonly updatedAt: string;
}

export interface LearningLoopSyncOutcome {
  readonly evaluationId: string;
  readonly updatedTopics: TopicMasteryRecord[];
  readonly createdErrorEntriesCount: number;
  readonly createdErrorEntryIds: string[];
  readonly stagedProposalIds: string[];
  readonly alreadySynced: boolean;
}

export interface LinkedActivityStatusView {
  readonly link: PlanActivityAssessmentLink;
  readonly scheduleItemTitle: string;
  readonly scheduledDate: string;
  readonly scheduleStatus: ScheduleItemStatus;
  readonly entitlementAllowed: boolean;
  readonly entitlementReason: string;
  readonly latestAttemptId: string | null;
  readonly latestAttemptStatus: AttemptStatus | null;
  readonly latestReleasedScorePercent: number | null;
}

export interface LearnerLearningLoopSummary {
  readonly userId: string;
  readonly generatedAt: string;
  readonly activePlanCount: number;
  readonly averageScheduleCoveragePercent: number;
  readonly averageMeasuredMasteryPercent: number;
  readonly masteryCoverageGapPercent: number;
  readonly linkedActivities: LinkedActivityStatusView[];
  readonly topicMastery: TopicMasteryRecord[];
  readonly weakTopics: TopicMasteryRecord[];
  readonly unresolvedErrorCount: number;
  readonly errorCountsByCategory: Record<ErrorNotebookCategory, number>;
  readonly pendingProposalCount: number;
  readonly releasedEvaluationCount: number;
}

export type LearningLoopErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'EVALUATION_NOT_RELEASED'
  | 'LEARNING_LOOP_STORAGE_ERROR';

export class LearningLoopRepositoryError extends Error {
  constructor(
    public readonly code: LearningLoopErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LearningLoopRepositoryError';
  }
}

export function assertValidLearningLoopId(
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
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      `Invalid learning loop ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidTopicKey(value: string): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length === 0 || trimmed.length > 160) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'Topic key must be between 1 and 160 characters.',
    );
  }
  return trimmed;
}

export function buildTopicMasteryRecordId(
  ownerUserId: string,
  topicKey: string,
): string {
  const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
  const safeTopic = assertValidTopicKey(topicKey);
  const slug = safeTopic
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return `tm_${safeOwner}_${slug || 'topic'}`.slice(0, 128);
}

export interface LinkScheduleItemToAssessmentInput {
  readonly id?: string;
  readonly instanceId: string;
  readonly scheduleItemId: string;
  readonly kind: LinkedActivityKind;
  readonly testId?: string | null;
  readonly publishedSnapshotId?: string | null;
  readonly externalAssignmentRef?: string | null;
  readonly titleSnapshot?: string | null;
  readonly tenantId?: string | null;
  readonly now?: Date;
}

export interface SyncReleasedEvaluationInput {
  readonly evaluationId: string;
  readonly instanceId?: string | null;
  readonly now?: Date;
}

export interface BuildLearnerSummaryOptions {
  readonly tenantId?: string | null;
  readonly now?: Date;
}

export interface LearningLoopRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  saveLink(
    link: PlanActivityAssessmentLink,
  ): Promise<PlanActivityAssessmentLink>;
  getLinkById(linkId: string): Promise<PlanActivityAssessmentLink | null>;
  listLinksByOwner(
    ownerUserId: string,
    instanceId?: string,
  ): Promise<PlanActivityAssessmentLink[]>;
  deleteLink(linkId: string): Promise<void>;
  upsertTopicMastery(
    record: TopicMasteryRecord,
  ): Promise<TopicMasteryRecord>;
  getTopicMasteryByOwnerAndTopic(
    ownerUserId: string,
    topicKey: string,
  ): Promise<TopicMasteryRecord | null>;
  listTopicMasteryByOwner(ownerUserId: string): Promise<TopicMasteryRecord[]>;
}
