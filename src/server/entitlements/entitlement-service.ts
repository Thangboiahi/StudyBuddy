import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { FirestoreEntitlementRepository } from './firestore-entitlement-repository';
import type {
  EntitlementCheckInput,
  EntitlementCheckResult,
  EntitlementGrant,
  EntitlementReasonCode,
  EntitlementRepository,
  GrantEntitlementInput,
} from './types';

export const defaultEntitlementRepository: EntitlementRepository =
  new FirestoreEntitlementRepository();

let testingEntitlementRepository: EntitlementRepository | null = null;

export function getActiveEntitlementRepository(): EntitlementRepository {
  if (testingEntitlementRepository) {
    return testingEntitlementRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().entitlements;
  }
  return defaultEntitlementRepository;
}

export function setEntitlementRepositoryForTesting(
  repository: EntitlementRepository | null,
): void {
  testingEntitlementRepository = repository;
}

const DENIAL_PRIORITY: readonly EntitlementReasonCode[] = [
  'DENIED_TENANT_MISMATCH',
  'DENIED_USAGE_LIMIT_REACHED',
  'DENIED_EXPIRED',
  'DENIED_SUSPENDED',
  'DENIED_REVOKED',
];

function selectMostSpecificDenial(
  reasons: readonly EntitlementReasonCode[],
): EntitlementReasonCode {
  for (const candidate of DENIAL_PRIORITY) {
    if (reasons.includes(candidate)) {
      return candidate;
    }
  }
  return reasons[0] ?? 'DENIED_NO_ENTITLEMENT';
}

export async function evaluateAccess(
  input: EntitlementCheckInput,
  repository: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementCheckResult> {
  // 1. Explicit public_free read access (never allowed for institution_restricted or private)
  if (input.resourceVisibility === 'public_free' && input.action === 'read') {
    return {
      allowed: true,
      reasonCode: 'GRANTED_PUBLIC_FREE',
    };
  }

  // 2. Fail closed for unauthenticated principals
  const principalUserId = input.principalUserId?.trim() ?? '';
  if (principalUserId.length === 0) {
    return {
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
    };
  }

  // 2b. Authenticated public_free attempt/adopt access (no paid grant required for public_free resources)
  if (
    input.resourceVisibility === 'public_free' &&
    (input.action === 'attempt' || input.action === 'adopt') &&
    !input.tenantId
  ) {
    return {
      allowed: true,
      reasonCode: 'GRANTED_PUBLIC_FREE',
    };
  }

  // 3. Direct personal owner access (when not scoped to an institutional tenant)
  if (
    input.resourceOwnerUserId &&
    input.resourceOwnerUserId.trim() === principalUserId &&
    !input.tenantId
  ) {
    return {
      allowed: true,
      reasonCode: 'GRANTED_OWNER',
    };
  }

  // 4. Query grants ONLY for exact (principalUserId, resourceType, resourceId) — strict non-transitivity
  const grants = await repository.listGrantsForPrincipal(
    principalUserId,
    input.resourceType,
    input.resourceId,
  );

  if (grants.length === 0) {
    return {
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    };
  }

  const nowMs = (input.now ?? new Date()).getTime();
  const denialReasons: EntitlementReasonCode[] = [];

  for (const grant of grants) {
    if (
      input.tenantId !== undefined &&
      input.tenantId !== null &&
      grant.tenantId !== input.tenantId
    ) {
      denialReasons.push('DENIED_TENANT_MISMATCH');
      continue;
    }

    if (grant.status === 'revoked' || grant.revokedAt !== null) {
      denialReasons.push('DENIED_REVOKED');
      continue;
    }

    if (grant.status === 'suspended') {
      denialReasons.push('DENIED_SUSPENDED');
      continue;
    }

    if (grant.status === 'expired') {
      denialReasons.push('DENIED_EXPIRED');
      continue;
    }

    const startsAtMs = Date.parse(grant.startsAt);
    if (!Number.isNaN(startsAtMs) && startsAtMs > nowMs) {
      denialReasons.push('DENIED_NO_ENTITLEMENT');
      continue;
    }

    if (grant.endsAt) {
      const endsAtMs = Date.parse(grant.endsAt);
      if (!Number.isNaN(endsAtMs) && endsAtMs <= nowMs) {
        denialReasons.push('DENIED_EXPIRED');
        continue;
      }
    }

    if (grant.usageLimit !== null && grant.usageCount >= grant.usageLimit) {
      denialReasons.push('DENIED_USAGE_LIMIT_REACHED');
      continue;
    }

    if (grant.status === 'active') {
      const remainingUsage =
        grant.usageLimit !== null
          ? Math.max(0, grant.usageLimit - grant.usageCount)
          : null;
      return {
        allowed: true,
        reasonCode: 'GRANTED_ENTITLEMENT',
        matchedEntitlementId: grant.id,
        effectiveUntil: grant.endsAt,
        remainingUsage,
      };
    }
  }

  return {
    allowed: false,
    reasonCode: selectMostSpecificDenial(denialReasons),
  };
}

export async function grantEntitlementIdempotent(
  input: GrantEntitlementInput,
  repository: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementGrant> {
  return repository.grantEntitlement(input);
}

export async function revokeEntitlementById(
  entitlementId: string,
  revokedAtIso: string = new Date().toISOString(),
  repository: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementGrant | null> {
  return repository.revokeEntitlement(entitlementId, revokedAtIso);
}

export const EntitlementService = {
  evaluateAccess,
  grantEntitlementIdempotent,
  revokeEntitlementById,
} as const;
