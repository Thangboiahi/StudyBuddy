import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import {
  AuditEventLogger,
  getActiveAuditRepository,
} from '@/server/audit/audit-service';
import type { AuditEventRepository } from '@/server/audit/types';
import { isGuardianSupervisionEnabled } from '@/server/config/env';
import { FirestoreGuardianRepository } from './firestore-guardian-repository';
import type {
  GuardianAccessCheckInput,
  GuardianAccessDecision,
  GuardianApprovalGateKey,
  GuardianRepository,
  GuardianVisibilityPermissionKey,
  PrivateLearnerDataCategory,
} from './types';

export const defaultGuardianRepository: GuardianRepository =
  new FirestoreGuardianRepository();

let testingGuardianRepository: GuardianRepository | null = null;

export function getActiveGuardianRepository(): GuardianRepository {
  if (testingGuardianRepository) {
    return testingGuardianRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().guardian;
  }
  return defaultGuardianRepository;
}

export function setGuardianRepositoryForTesting(
  repository: GuardianRepository | null,
): void {
  testingGuardianRepository = repository;
}

const VISIBILITY_PERMISSION_KEYS: ReadonlySet<GuardianVisibilityPermissionKey> =
  new Set([
    'viewSummaryProgress',
    'viewInstitutionalDeadlines',
    'viewScheduledSessions',
    'viewOfficialTestResults',
    'receiveSafetyAlerts',
  ]);

const APPROVAL_GATE_KEYS: ReadonlySet<GuardianApprovalGateKey> = new Set([
  'approvePaidPurchases',
  'approvePublicSharing',
  'approveExternalIntegrations',
]);

/**
 * Unconditionally excludes private personal study records from guardian access (ADR-0008).
 */
export function assertGuardianExcludedFromPrivateData(
  dataCategory: PrivateLearnerDataCategory,
): GuardianAccessDecision {
  void dataCategory;
  return {
    allowed: false,
    reasonCode: 'DENIED_PRIVATE_LEARNER_DATA',
    linkId: null,
  };
}

/**
 * Central server-side evaluator for parent/guardian visibility and approval gates (ADR-0008).
 * Fails closed whenever ENABLE_GUARDIAN_SUPERVISION is off or legalReviewSignedOff is false.
 */
export async function evaluateGuardianAccess(
  input: GuardianAccessCheckInput,
  options?: {
    readonly featureEnabled?: boolean;
    readonly repository?: GuardianRepository;
  },
): Promise<GuardianAccessDecision> {
  const featureEnabled =
    options?.featureEnabled ?? isGuardianSupervisionEnabled();

  if (!featureEnabled) {
    return {
      allowed: false,
      reasonCode: 'DENIED_FEATURE_DISABLED',
      linkId: null,
    };
  }

  const guardianUserId = input.guardianUserId.trim();
  const learnerUserId = input.learnerUserId.trim();

  if (
    guardianUserId.length === 0 ||
    learnerUserId.length === 0 ||
    guardianUserId === learnerUserId
  ) {
    return {
      allowed: false,
      reasonCode: 'DENIED_NO_ACTIVE_LINK',
      linkId: null,
    };
  }

  const repository = options?.repository ?? getActiveGuardianRepository();
  const links = (await repository.listLinksForGuardian(guardianUserId)).filter(
    (link) => link.learnerUserId === learnerUserId,
  );

  if (links.length === 0) {
    return {
      allowed: false,
      reasonCode: 'DENIED_NO_ACTIVE_LINK',
      linkId: null,
    };
  }

  const activeLink = links.find((link) => link.status === 'active');
  if (!activeLink) {
    return {
      allowed: false,
      reasonCode: 'DENIED_LINK_INACTIVE',
      linkId: links[0]?.id ?? null,
    };
  }

  if (!activeLink.legalReviewSignedOff) {
    return {
      allowed: false,
      reasonCode: 'DENIED_LEGAL_GATE_PENDING',
      linkId: activeLink.id,
    };
  }

  if (
    activeLink.consentVerifiedAt === null ||
    activeLink.consentVerifiedAt.trim().length === 0
  ) {
    return {
      allowed: false,
      reasonCode: 'DENIED_LINK_INACTIVE',
      linkId: activeLink.id,
    };
  }

  if (input.checkType === 'visibility') {
    const key = input.permissionKey as GuardianVisibilityPermissionKey;
    if (
      !VISIBILITY_PERMISSION_KEYS.has(key) ||
      activeLink.visibilityPermissions[key] !== true
    ) {
      return {
        allowed: false,
        reasonCode: 'DENIED_PERMISSION_NOT_GRANTED',
        linkId: activeLink.id,
      };
    }

    return {
      allowed: true,
      reasonCode: 'GRANTED_GUARDIAN_PERMISSION',
      linkId: activeLink.id,
    };
  }

  const key = input.permissionKey as GuardianApprovalGateKey;
  if (
    !APPROVAL_GATE_KEYS.has(key) ||
    activeLink.approvalGates[key] !== true
  ) {
    return {
      allowed: false,
      reasonCode: 'DENIED_PERMISSION_NOT_GRANTED',
      linkId: activeLink.id,
    };
  }

  return {
    allowed: true,
    reasonCode: 'GRANTED_GUARDIAN_PERMISSION',
    linkId: activeLink.id,
  };
}

export interface RevokeGuardianLinkParams {
  readonly linkId: string;
  readonly actorUserId: string;
  readonly actorRoleContext?: string;
  readonly reason?: string;
  readonly requestId?: string;
  readonly now?: Date;
  readonly repository?: GuardianRepository;
  readonly auditRepository?: AuditEventRepository;
}

/**
 * Revokes a GuardianLink server-side and appends a redacted ADR-0010 audit event.
 */
export async function revokeGuardianLinkWithAudit(
  params: RevokeGuardianLinkParams,
) {
  const repository = params.repository ?? getActiveGuardianRepository();
  const auditRepo = params.auditRepository ?? getActiveAuditRepository();
  const nowIso = (params.now ?? new Date()).toISOString();

  const updated = await repository.updateLinkStatus(
    params.linkId,
    'revoked',
    params.actorUserId,
    nowIso,
  );

  await AuditEventLogger.logEventBestEffort(
    {
      eventType: 'guardian.link.revoked',
      actorUserId: params.actorUserId,
      actorRoleContext: params.actorRoleContext ?? 'guardian_or_learner',
      tenantId: null,
      targetResourceType: 'guardian_link',
      targetResourceId: params.linkId,
      outcome: updated ? 'success' : 'failure',
      reasonCode: updated ? 'GUARDIAN_LINK_REVOKED' : 'GUARDIAN_LINK_NOT_FOUND',
      requestId: params.requestId ?? `guardian-revoke-${Date.now()}`,
      metadata: {
        relationshipType: updated?.relationshipType ?? null,
        jurisdictionCode: updated?.jurisdictionCode ?? null,
        ageBandPolicyKey: updated?.ageBandPolicyKey ?? null,
        consentVersion: updated?.consentVersion ?? null,
        reason: params.reason ?? 'user_revoked',
      },
    },
    auditRepo,
  );

  return updated;
}
