import 'server-only';
import type { EntitlementVisibility } from '@/server/entitlements/types';
import type {
  ImmutableQuestionSnapshot,
  QuestionDifficulty,
  QuestionEvaluationMethod,
  QuestionMediaAttachment,
  QuestionTypeKind,
} from '@/server/question-bank/types';

export type TestScope = 'personal' | 'institution' | 'public';

export type TestVisibility =
  | 'public_discoverable'
  | 'private'
  | 'invite_only'
  | 'unlisted'
  | 'institution_restricted';

export type TestMonetizationKind =
  | 'free'
  | 'paid'
  | 'subscription'
  | 'institution_included';

export type TestStatus = 'draft' | 'published' | 'archived';

export type TestTimingMode = 'overall' | 'sectional' | 'combined';

export type TestEvaluationMode =
  | 'deterministic_auto'
  | 'ai_assisted_rubric'
  | 'manual_teacher'
  | 'hybrid';

export type ResultReleasePolicy =
  | 'immediate_after_submission'
  | 'scheduled_release'
  | 'manual_after_review';

export type RankingVisibility =
  | 'public'
  | 'private'
  | 'anonymous'
  | 'friends_only'
  | 'disabled';

export type LateEntryPolicy =
  | 'disallow'
  | 'allow_without_extension'
  | 'grace_window';

export const VALID_TEST_SCOPES = new Set<TestScope>([
  'personal',
  'institution',
  'public',
]);

export const VALID_TEST_VISIBILITIES = new Set<TestVisibility>([
  'public_discoverable',
  'private',
  'invite_only',
  'unlisted',
  'institution_restricted',
]);

export const VALID_TEST_MONETIZATION_KINDS = new Set<TestMonetizationKind>([
  'free',
  'paid',
  'subscription',
  'institution_included',
]);

export const VALID_TEST_STATUSES = new Set<TestStatus>([
  'draft',
  'published',
  'archived',
]);

export const VALID_TEST_TIMING_MODES = new Set<TestTimingMode>([
  'overall',
  'sectional',
  'combined',
]);

export const VALID_TEST_EVALUATION_MODES = new Set<TestEvaluationMode>([
  'deterministic_auto',
  'ai_assisted_rubric',
  'manual_teacher',
  'hybrid',
]);

export const VALID_RESULT_RELEASE_POLICIES = new Set<ResultReleasePolicy>([
  'immediate_after_submission',
  'scheduled_release',
  'manual_after_review',
]);

export const VALID_RANKING_VISIBILITIES = new Set<RankingVisibility>([
  'public',
  'private',
  'anonymous',
  'friends_only',
  'disabled',
]);

export const VALID_LATE_ENTRY_POLICIES = new Set<LateEntryPolicy>([
  'disallow',
  'allow_without_extension',
  'grace_window',
]);

export interface TestSectionQuestionRef {
  readonly bankId: string;
  readonly questionId: string;
  readonly mandatory: boolean;
  readonly marksOverride?: number | null;
  readonly negativeMarksOverride?: number | null;
}

export interface TestSectionConfig {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly questionRefs: TestSectionQuestionRef[];
  readonly timeLimitMinutes: number | null;
  readonly marksPerQuestionDefault: number;
  readonly negativeMarksDefault: number;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
}

export interface TestDefinitionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: TestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly categoryTag: string;
  readonly subjectTag: string;
  readonly language: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: TestTimingMode;
  readonly overallDurationMinutes: number;
  readonly availabilityStartAt: string | null;
  readonly availabilityEndAt: string | null;
  readonly timezone: string;
  readonly registrationDeadlineAt: string | null;
  readonly lateEntryPolicy: LateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly visibility: TestVisibility;
  readonly monetizationKind: TestMonetizationKind;
  readonly evaluationMode: TestEvaluationMode;
  readonly resultReleasePolicy: ResultReleasePolicy;
  readonly rankingVisibility: RankingVisibility;
  readonly status: TestStatus;
  readonly currentVersionNumber: number;
  readonly latestPublishedSnapshotId: string | null;
  readonly sections: TestSectionConfig[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PublishedTestSectionSnapshot {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly timeLimitMinutes: number | null;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
  readonly questions: ReadonlyArray<{
    readonly mandatory: boolean;
    readonly snapshot: ImmutableQuestionSnapshot;
  }>;
}

export interface PublishedTestSnapshot {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly publishedByUserId: string;
  readonly workspaceScope: TestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: TestTimingMode;
  readonly overallDurationMinutes: number;
  readonly lateEntryPolicy: LateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly visibility: TestVisibility;
  readonly monetizationKind: TestMonetizationKind;
  readonly evaluationMode: TestEvaluationMode;
  readonly resultReleasePolicy: ResultReleasePolicy;
  readonly rankingVisibility: RankingVisibility;
  readonly totalMarks: number;
  readonly totalQuestions: number;
  readonly sections: readonly PublishedTestSectionSnapshot[];
}

export interface CandidateSafeOptionPreview {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly matchTarget?: string | null;
  readonly orderIndex?: number | null;
  readonly mediaRefs?: string[];
}

/**
 * Candidate-safe view of a published question snapshot.
 * Explicitly omits `answerKeySummary`, `acceptedAnswers`, `numericalRange`,
 * `rubricText`, `rubricSummary`, `explanationRichText`, `explanation`,
 * and strips `isCorrect` from every option plus explanation-slot media.
 */
export interface CandidateSafeQuestionPreview {
  readonly snapshotId: string;
  readonly sourceQuestionId: string;
  readonly sourceVersionNumber: number;
  readonly bankId: string;
  readonly questionType: QuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: readonly QuestionMediaAttachment[];
  readonly options: readonly CandidateSafeOptionPreview[];
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: QuestionDifficulty;
  readonly evaluationMethod: QuestionEvaluationMethod;
  readonly mandatory: boolean;
}

export interface CandidateSafeSectionPreview {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly timeLimitMinutes: number | null;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
  readonly questions: readonly CandidateSafeQuestionPreview[];
}

export interface CandidateSafeTestPreview {
  readonly snapshotId: string;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly title: string;
  readonly description: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: TestTimingMode;
  readonly overallDurationMinutes: number;
  readonly lateEntryPolicy: LateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly evaluationMode: TestEvaluationMode;
  readonly resultReleasePolicy: ResultReleasePolicy;
  readonly rankingVisibility: RankingVisibility;
  readonly totalMarks: number;
  readonly totalQuestions: number;
  readonly sections: readonly CandidateSafeSectionPreview[];
}

export type AssessmentErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'TEST_NOT_FOUND'
  | 'SNAPSHOT_NOT_FOUND'
  | 'INVALID_ASSESSMENT_INPUT'
  | 'ASSESSMENT_ACCESS_DENIED'
  | 'ASSESSMENT_STORAGE_ERROR';

export class AssessmentRepositoryError extends Error {
  constructor(
    public readonly code: AssessmentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AssessmentRepositoryError';
  }
}

export function assertValidAssessmentId(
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
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export function defaultVisibilityForTestScope(
  scope: TestScope,
): TestVisibility {
  switch (scope) {
    case 'personal':
      return 'private';
    case 'institution':
      return 'institution_restricted';
    case 'public':
      return 'public_discoverable';
  }
}

export function defaultMonetizationForTestScope(
  scope: TestScope,
): TestMonetizationKind {
  switch (scope) {
    case 'personal':
    case 'public':
      return 'free';
    case 'institution':
      return 'institution_included';
  }
}

/**
 * Maps TestVisibility + TestMonetizationKind to central ADR-0009 EntitlementVisibility.
 * Discoverability is strictly separate from access entitlement:
 * - `public_discoverable` + `free` -> `public_free`
 * - `public_discoverable` + `paid` / `subscription` / `institution_included` -> `public_paid`
 */
export function mapTestToEntitlementVisibility(
  visibility: TestVisibility,
  monetizationKind: TestMonetizationKind,
): EntitlementVisibility {
  switch (visibility) {
    case 'public_discoverable':
      return monetizationKind === 'free' ? 'public_free' : 'public_paid';
    case 'private':
      return 'private';
    case 'invite_only':
      return 'invite_only';
    case 'unlisted':
      return 'unlisted';
    case 'institution_restricted':
      return 'institution_restricted';
  }
}

export interface CreateTestSectionInput {
  readonly id?: string;
  readonly title: string;
  readonly instructions?: string;
  readonly order?: number;
  readonly questionRefs: TestSectionQuestionRef[];
  readonly timeLimitMinutes?: number | null;
  readonly marksPerQuestionDefault?: number;
  readonly negativeMarksDefault?: number;
  readonly shuffleQuestions?: boolean;
  readonly shuffleOptions?: boolean;
  readonly allowRevisit?: boolean;
  readonly lockOnExit?: boolean;
}

export interface CreateTestDraftInput {
  readonly id?: string;
  readonly workspaceScope: TestScope;
  readonly ownerUserId: string;
  readonly tenantId?: string | null;
  readonly title: string;
  readonly description?: string;
  readonly categoryTag?: string;
  readonly subjectTag?: string;
  readonly language?: string;
  readonly instructions?: string;
  readonly waitingLobbyMessage?: string;
  readonly preTestCountdownSeconds?: number;
  readonly timingMode?: TestTimingMode;
  readonly overallDurationMinutes: number;
  readonly availabilityStartAt?: string | null;
  readonly availabilityEndAt?: string | null;
  readonly timezone?: string;
  readonly registrationDeadlineAt?: string | null;
  readonly lateEntryPolicy?: LateEntryPolicy;
  readonly graceWindowMinutes?: number;
  readonly maxAttempts?: number;
  readonly officialRankingFirstAttemptOnly?: boolean;
  readonly visibility?: TestVisibility;
  readonly monetizationKind?: TestMonetizationKind;
  readonly evaluationMode?: TestEvaluationMode;
  readonly resultReleasePolicy?: ResultReleasePolicy;
  readonly rankingVisibility?: RankingVisibility;
  readonly sections: CreateTestSectionInput[];
}

export interface UpdateTestDraftPatch {
  readonly title?: string;
  readonly description?: string;
  readonly categoryTag?: string;
  readonly subjectTag?: string;
  readonly language?: string;
  readonly instructions?: string;
  readonly waitingLobbyMessage?: string;
  readonly preTestCountdownSeconds?: number;
  readonly timingMode?: TestTimingMode;
  readonly overallDurationMinutes?: number;
  readonly availabilityStartAt?: string | null;
  readonly availabilityEndAt?: string | null;
  readonly timezone?: string;
  readonly registrationDeadlineAt?: string | null;
  readonly lateEntryPolicy?: LateEntryPolicy;
  readonly graceWindowMinutes?: number;
  readonly maxAttempts?: number;
  readonly officialRankingFirstAttemptOnly?: boolean;
  readonly visibility?: TestVisibility;
  readonly monetizationKind?: TestMonetizationKind;
  readonly evaluationMode?: TestEvaluationMode;
  readonly resultReleasePolicy?: ResultReleasePolicy;
  readonly rankingVisibility?: RankingVisibility;
  readonly status?: TestStatus;
  readonly sections?: CreateTestSectionInput[];
}

export interface TestListFilter {
  readonly ownerUserId?: string;
  readonly tenantId?: string | null;
  readonly workspaceScope?: TestScope;
  readonly status?: TestStatus;
  readonly visibility?: TestVisibility;
}

export interface AssessmentActorContext {
  readonly userId: string;
  readonly tenantIds?: readonly string[];
}

/**
 * AssessmentRepository port.
 * Notice that `PublishedTestSnapshot` records are strictly append-only (`savePublishedSnapshot`)
 * with NO update or delete methods so published snapshots remain immutable forever.
 */
export interface AssessmentRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createTest(input: CreateTestDraftInput): Promise<TestDefinitionRecord>;
  getTestById(testId: string): Promise<TestDefinitionRecord | null>;
  saveTest(record: TestDefinitionRecord): Promise<TestDefinitionRecord>;
  listTests(filter?: TestListFilter): Promise<TestDefinitionRecord[]>;
  savePublishedSnapshot(
    snapshot: PublishedTestSnapshot,
  ): Promise<PublishedTestSnapshot>;
  getPublishedSnapshotById(
    snapshotId: string,
  ): Promise<PublishedTestSnapshot | null>;
  listPublishedSnapshotsForTest(
    testId: string,
  ): Promise<PublishedTestSnapshot[]>;
}
