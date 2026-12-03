export type InstitutionRoleClient =
  | 'institution_admin'
  | 'teacher'
  | 'evaluator'
  | 'student'
  | 'guardian_observer';

export type InstitutionMembershipStatusClient =
  | 'active'
  | 'invited'
  | 'suspended'
  | 'left';

export interface InstitutionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly status: 'active' | 'archived';
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InstitutionMembershipClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly userId: string;
  readonly roles: InstitutionRoleClient[];
  readonly status: InstitutionMembershipStatusClient;
  readonly invitedByUserId: string | null;
  readonly joinedAt: string | null;
  readonly leftAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UserInstitutionSummaryClient {
  readonly institution: InstitutionClient;
  readonly membership: InstitutionMembershipClient;
}

export type CohortStructureKindClient = 'class' | 'course' | 'batch' | 'group';

export interface InstitutionCohortClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly kind: CohortStructureKindClient;
  readonly name: string;
  readonly code: string;
  readonly description: string;
  readonly academicTerm: string;
  readonly teacherUserIds: string[];
  readonly studentUserIds: string[];
  readonly status: 'active' | 'archived';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type AssignmentReferenceKindClient =
  | 'test'
  | 'practice'
  | 'study_plan'
  | 'topic'
  | 'document'
  | 'live_class'
  | 'external_resource'
  | 'custom_task';

export type AssignmentCompletionMethodClient =
  | 'test_attempt'
  | 'pdf_upload_ref'
  | 'written_response'
  | 'project_link'
  | 'attendance'
  | 'practice_set'
  | 'other';

export type AssignmentStatusClient = 'draft' | 'distributed' | 'closed' | 'archived';

export interface AssignmentDistributionTargetClient {
  readonly scope: 'cohort' | 'selected_learners';
  readonly cohortIds: string[];
  readonly learnerUserIds: string[];
}

export interface AcademicAssignmentClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly cohortId: string | null;
  readonly assignedByUserId: string;
  readonly evaluatorUserIds: string[];
  readonly title: string;
  readonly instructions: string;
  readonly referenceKind: AssignmentReferenceKindClient;
  readonly referenceResourceId: string | null;
  readonly externalResourceUrl: string | null;
  readonly permittedCompletionMethods: AssignmentCompletionMethodClient[];
  readonly dueAt: string | null;
  readonly lateSubmissionAllowed: boolean;
  readonly maxPoints: number | null;
  readonly distributionTarget: AssignmentDistributionTargetClient;
  readonly status: AssignmentStatusClient;
  readonly distributedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type AssignmentSubmissionStatusClient =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'evaluated'
  | 'returned';

export interface AssignmentSubmissionHistoryEntryClient {
  readonly action: 'created' | 'updated' | 'submitted' | 'evaluated' | 'returned';
  readonly actorUserId: string;
  readonly timestamp: string;
  readonly note?: string;
}

export interface AssignmentSubmissionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly learnerUserId: string;
  readonly completionMethod: AssignmentCompletionMethodClient;
  readonly linkedAttemptId: string | null;
  readonly writtenResponse: string | null;
  readonly artifactRef: string | null;
  readonly status: AssignmentSubmissionStatusClient;
  readonly submittedAt: string | null;
  readonly evaluatorUserId: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatorFeedback: string | null;
  readonly evaluatedAt: string | null;
  readonly history: AssignmentSubmissionHistoryEntryClient[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type InstitutionalDistributionResourceKindClient =
  | 'notice'
  | 'syllabus_ref'
  | 'resource_ref'
  | 'schedule_notice';

export interface InstitutionalDistributionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly publishedByUserId: string;
  readonly title: string;
  readonly body: string;
  readonly resourceKind: InstitutionalDistributionResourceKindClient;
  readonly referenceResourceId: string | null;
  readonly target: AssignmentDistributionTargetClient;
  readonly publishedAt: string;
  readonly createdAt: string;
}

export type PersonalShareConsentScopeClient =
  | 'topic_mastery_summary'
  | 'study_plan_progress'
  | 'practice_summary';

export interface PersonalShareConsentClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly scope: PersonalShareConsentScopeClient;
  readonly status: 'active' | 'revoked';
  readonly grantedAt: string;
  readonly revokedAt: string | null;
  readonly updatedAt: string;
}

export interface TeacherAuthorisedReportSubmissionRowClient {
  readonly submissionId: string;
  readonly learnerUserId: string;
  readonly completionMethod: AssignmentCompletionMethodClient;
  readonly status: AssignmentSubmissionStatusClient;
  readonly submittedAt: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatedAt: string | null;
  readonly consentedScopes: PersonalShareConsentScopeClient[];
}

export interface TeacherAuthorisedReportViewClient {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly assignmentTitle: string;
  readonly targetedLearnerCount: number;
  readonly submittedCount: number;
  readonly evaluatedCount: number;
  readonly submissions: TeacherAuthorisedReportSubmissionRowClient[];
  readonly personalDataBoundaryNote: string;
}

export const ALL_INSTITUTION_ROLES: readonly InstitutionRoleClient[] = [
  'institution_admin',
  'teacher',
  'evaluator',
  'student',
  'guardian_observer',
];

export const PERSONAL_SHARE_CONSENT_SCOPE_DEFINITIONS: readonly {
  readonly scope: PersonalShareConsentScopeClient;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    scope: 'topic_mastery_summary',
    label: 'Topic Mastery Summary',
    description:
      'Allow authorised teachers in this institution to view high-level mastery readiness summaries without exposing raw personal notes.',
  },
  {
    scope: 'study_plan_progress',
    label: 'Study Plan Progress',
    description:
      'Share derived completion percentage milestones while keeping your personal study schedule editable only by you.',
  },
  {
    scope: 'practice_summary',
    label: 'Practice Volume Summary',
    description:
      'Share aggregate personal practice consistency indicators without sharing private personal exam attempts.',
  },
];

export function formatInstitutionRoleLabel(role: InstitutionRoleClient): string {
  switch (role) {
    case 'institution_admin':
      return 'Institution Admin';
    case 'teacher':
      return 'Teacher';
    case 'evaluator':
      return 'Evaluator';
    case 'student':
      return 'Student';
    case 'guardian_observer':
      return 'Guardian Observer';
  }
}

export function formatReferenceKindLabel(kind: AssignmentReferenceKindClient): string {
  switch (kind) {
    case 'test':
      return 'Published Test';
    case 'practice':
      return 'Practice Set';
    case 'study_plan':
      return 'Study Plan Reference';
    case 'topic':
      return 'Syllabus Topic';
    case 'document':
      return 'Document / PDF';
    case 'live_class':
      return 'Live Class Session';
    case 'external_resource':
      return 'External Resource';
    case 'custom_task':
      return 'Custom Task';
  }
}

export function formatCompletionMethodLabel(
  method: AssignmentCompletionMethodClient,
): string {
  switch (method) {
    case 'test_attempt':
      return 'Linked Test Attempt';
    case 'pdf_upload_ref':
      return 'PDF / Document Reference';
    case 'written_response':
      return 'Written Response';
    case 'project_link':
      return 'Project Link';
    case 'attendance':
      return 'Attendance Confirmation';
    case 'practice_set':
      return 'Practice Set Reference';
    case 'other':
      return 'Other Artifact / Note';
  }
}

export function formatConsentScopeLabel(
  scope: PersonalShareConsentScopeClient,
): string {
  switch (scope) {
    case 'topic_mastery_summary':
      return 'Topic Mastery Summary';
    case 'study_plan_progress':
      return 'Study Plan Progress';
    case 'practice_summary':
      return 'Practice Volume Summary';
  }
}
