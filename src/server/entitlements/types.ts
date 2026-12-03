import 'server-only';

export type EntitlementResourceType =
  | 'study_plan'
  | 'syllabus'
  | 'resource'
  | 'question_bank'
  | 'test'
  | 'test_series'
  | 'revision_package'
  | 'course'
  | 'live_class'
  | 'live_session'
  | 'file';

export type EntitlementAction =
  | 'read'
  | 'attempt'
  | 'download'
  | 'adopt'
  | 'join';

export type EntitlementVisibility =
  | 'public_free'
  | 'public_paid'
  | 'private'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export type EntitlementGrantSource =
  | 'purchase'
  | 'bundle'
  | 'subscription'
  | 'institution_enrolment'
  | 'author_invitation'
  | 'complimentary_promo';

export type EntitlementStatus =
  | 'active'
  | 'expired'
  | 'revoked'
  | 'suspended';

export interface EntitlementGrant {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly principalUserId: string;
  readonly resourceType: EntitlementResourceType;
  readonly resourceId: string;
  readonly grantSource: EntitlementGrantSource;
  readonly grantedBy: string;
  readonly tenantId: string | null;
  readonly status: EntitlementStatus;
  readonly startsAt: string;
  readonly endsAt: string | null;
  readonly usageLimit: number | null;
  readonly usageCount: number;
  readonly idempotencyKey: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly revokedAt: string | null;
}

export interface EntitlementCheckInput {
  readonly principalUserId: string | null;
  readonly resourceType: EntitlementResourceType;
  readonly resourceId: string;
  readonly action: EntitlementAction;
  readonly tenantId?: string | null;
  readonly resourceOwnerUserId?: string | null;
  readonly resourceVisibility?: EntitlementVisibility;
  readonly now?: Date;
}

export type EntitlementReasonCode =
  | 'GRANTED_OWNER'
  | 'GRANTED_PUBLIC_FREE'
  | 'GRANTED_ENTITLEMENT'
  | 'DENIED_UNAUTHENTICATED'
  | 'DENIED_NO_ENTITLEMENT'
  | 'DENIED_EXPIRED'
  | 'DENIED_REVOKED'
  | 'DENIED_SUSPENDED'
  | 'DENIED_USAGE_LIMIT_REACHED'
  | 'DENIED_TENANT_MISMATCH';

export interface EntitlementCheckResult {
  readonly allowed: boolean;
  readonly reasonCode: EntitlementReasonCode;
  readonly matchedEntitlementId?: string;
  readonly effectiveUntil?: string | null;
  readonly remainingUsage?: number | null;
}

export type GrantEntitlementInput = Omit<
  EntitlementGrant,
  'id' | 'schemaVersion' | 'createdAt' | 'updatedAt' | 'revokedAt' | 'usageCount'
> & {
  readonly usageCount?: number;
};

export type EntitlementErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_ENTITLEMENT_INPUT'
  | 'ENTITLEMENT_STORAGE_ERROR';

export class EntitlementRepositoryError extends Error {
  constructor(
    public readonly code: EntitlementErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'EntitlementRepositoryError';
  }
}

export interface EntitlementRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  listGrantsForPrincipal(
    principalUserId: string,
    resourceType: EntitlementResourceType,
    resourceId: string,
  ): Promise<EntitlementGrant[]>;
  grantEntitlement(input: GrantEntitlementInput): Promise<EntitlementGrant>;
  revokeEntitlement(
    entitlementId: string,
    revokedAtIso: string,
  ): Promise<EntitlementGrant | null>;
}

export function assertValidEntitlementId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new EntitlementRepositoryError(
      'INVALID_ENTITLEMENT_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}
