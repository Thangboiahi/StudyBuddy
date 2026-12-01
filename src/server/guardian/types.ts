import 'server-only';

export type GuardianRelationshipType = 'parent' | 'legal_guardian';

export type GuardianLinkStatus =
  | 'pending_verification'
  | 'active'
  | 'paused'
  | 'revoked'
  | 'aged_out';

/**
 * Explicit age-appropriate guardian visibility permissions per ADR-0008.
 * Private learner notes, scratchpads, bookmarks, Error Notebook reflections,
 * and unsubmitted practice drafts are explicitly excluded from this type.
 */
export interface GuardianVisibilityPermissions {
  readonly viewSummaryProgress: boolean;
  readonly viewInstitutionalDeadlines: boolean;
  readonly viewScheduledSessions: boolean;
  readonly viewOfficialTestResults: boolean;
  readonly receiveSafetyAlerts: boolean;
}

export interface GuardianApprovalGates {
  readonly approvePaidPurchases: boolean;
  readonly approvePublicSharing: boolean;
  readonly approveExternalIntegrations: boolean;
}

export type GuardianVisibilityPermissionKey = keyof GuardianVisibilityPermissions;
export type GuardianApprovalGateKey = keyof GuardianApprovalGates;

export type PrivateLearnerDataCategory =
  | 'private_notes'
  | 'scratchpads'
  | 'bookmarks'
  | 'error_notebook_reflections'
  | 'unsubmitted_practice_drafts';

export interface GuardianLink {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly guardianUserId: string;
  readonly learnerUserId: string;
  readonly relationshipType: GuardianRelationshipType;
  readonly jurisdictionCode: string;
  readonly ageBandPolicyKey: string;
  readonly legalReviewSignedOff: boolean;
  readonly status: GuardianLinkStatus;
  readonly consentMethod: string;
  readonly consentVersion: string;
  readonly consentVerifiedAt: string | null;
  readonly visibilityPermissions: GuardianVisibilityPermissions;
  readonly approvalGates: GuardianApprovalGates;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly revokedAt: string | null;
}

export interface CreateGuardianLinkInput {
  readonly id?: string;
  readonly guardianUserId: string;
  readonly learnerUserId: string;
  readonly relationshipType: GuardianRelationshipType;
  readonly jurisdictionCode: string;
  readonly ageBandPolicyKey: string;
  readonly legalReviewSignedOff: boolean;
  readonly status: GuardianLinkStatus;
  readonly consentMethod: string;
  readonly consentVersion: string;
  readonly consentVerifiedAt: string | null;
  readonly visibilityPermissions: GuardianVisibilityPermissions;
  readonly approvalGates: GuardianApprovalGates;
}

export interface GuardianAccessCheckInput {
  readonly guardianUserId: string;
  readonly learnerUserId: string;
  readonly checkType: 'visibility' | 'approval';
  readonly permissionKey:
    | GuardianVisibilityPermissionKey
    | GuardianApprovalGateKey;
  readonly now?: Date;
}

export type GuardianAccessReasonCode =
  | 'GRANTED_GUARDIAN_PERMISSION'
  | 'DENIED_FEATURE_DISABLED'
  | 'DENIED_LEGAL_GATE_PENDING'
  | 'DENIED_NO_ACTIVE_LINK'
  | 'DENIED_LINK_INACTIVE'
  | 'DENIED_PERMISSION_NOT_GRANTED'
  | 'DENIED_PRIVATE_LEARNER_DATA';

export interface GuardianAccessDecision {
  readonly allowed: boolean;
  readonly reasonCode: GuardianAccessReasonCode;
  readonly linkId: string | null;
}

export type GuardianRepositoryErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_GUARDIAN_INPUT'
  | 'GUARDIAN_STORAGE_ERROR';

export class GuardianRepositoryError extends Error {
  constructor(
    public readonly code: GuardianRepositoryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'GuardianRepositoryError';
  }
}

export function assertValidGuardianId(
  value: string,
  fieldName: string,
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new GuardianRepositoryError(
      'INVALID_GUARDIAN_INPUT',
      `Invalid ${fieldName}.`,
    );
  }
  return trimmed;
}

export interface GuardianRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createLink(input: CreateGuardianLinkInput): Promise<GuardianLink>;
  listLinksForGuardian(guardianUserId: string): Promise<GuardianLink[]>;
  listLinksForLearner(learnerUserId: string): Promise<GuardianLink[]>;
  updateLinkStatus(
    linkId: string,
    status: GuardianLinkStatus,
    actorUserId: string,
    nowIso: string,
  ): Promise<GuardianLink | null>;
}
