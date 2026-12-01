import 'server-only';
import {
  EntitlementRepositoryError,
  assertValidEntitlementId,
  type EntitlementGrant,
  type EntitlementRepository,
  type EntitlementResourceType,
  type GrantEntitlementInput,
} from './types';

function cloneGrant(grant: EntitlementGrant): EntitlementGrant {
  return { ...grant };
}

/**
 * Deterministic in-memory EntitlementRepository for ADR-0009 tests.
 */
export class MemoryEntitlementRepository implements EntitlementRepository {
  readonly providerName = 'memory';
  private readonly grants = new Map<string, EntitlementGrant>();
  private readonly idempotencyIndex = new Map<string, string>();
  private nextSeq = 1;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.grants.clear();
    this.idempotencyIndex.clear();
    this.nextSeq = 1;
  }

  async listGrantsForPrincipal(
    principalUserId: string,
    resourceType: EntitlementResourceType,
    resourceId: string,
  ): Promise<EntitlementGrant[]> {
    const safePrincipal = assertValidEntitlementId(
      principalUserId,
      'principalUserId',
    );
    const safeResourceId = assertValidEntitlementId(resourceId, 'resourceId');
    const results: EntitlementGrant[] = [];

    for (const grant of this.grants.values()) {
      if (
        grant.principalUserId === safePrincipal &&
        grant.resourceType === resourceType &&
        grant.resourceId === safeResourceId
      ) {
        results.push(cloneGrant(grant));
      }
    }

    return results;
  }

  async grantEntitlement(
    input: GrantEntitlementInput,
  ): Promise<EntitlementGrant> {
    const principalUserId = assertValidEntitlementId(
      input.principalUserId,
      'principalUserId',
    );
    const resourceId = assertValidEntitlementId(input.resourceId, 'resourceId');
    const grantedBy = assertValidEntitlementId(input.grantedBy, 'grantedBy');
    const idempotencyKey = assertValidEntitlementId(
      input.idempotencyKey,
      'idempotencyKey',
    );
    const tenantId =
      input.tenantId !== null
        ? assertValidEntitlementId(input.tenantId, 'tenantId')
        : null;

    const existingId = this.idempotencyIndex.get(idempotencyKey);
    if (existingId) {
      const existingGrant = this.grants.get(existingId);
      if (existingGrant) {
        return cloneGrant(existingGrant);
      }
    }

    const usageCount = input.usageCount ?? 0;
    if (usageCount < 0 || !Number.isInteger(usageCount)) {
      throw new EntitlementRepositoryError(
        'INVALID_ENTITLEMENT_INPUT',
        'Invalid usageCount.',
      );
    }
    if (
      input.usageLimit !== null &&
      (input.usageLimit < 0 || !Number.isInteger(input.usageLimit))
    ) {
      throw new EntitlementRepositoryError(
        'INVALID_ENTITLEMENT_INPUT',
        'Invalid usageLimit.',
      );
    }

    const nowIso = new Date().toISOString();
    const id = `ent_${this.nextSeq++}`;

    const record: EntitlementGrant = {
      id,
      schemaVersion: 1,
      principalUserId,
      resourceType: input.resourceType,
      resourceId,
      grantSource: input.grantSource,
      grantedBy,
      tenantId,
      status: input.status,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      usageLimit: input.usageLimit,
      usageCount,
      idempotencyKey,
      createdAt: nowIso,
      updatedAt: nowIso,
      revokedAt: input.status === 'revoked' ? nowIso : null,
    };

    this.grants.set(id, record);
    this.idempotencyIndex.set(idempotencyKey, id);
    return cloneGrant(record);
  }

  async revokeEntitlement(
    entitlementId: string,
    revokedAtIso: string,
  ): Promise<EntitlementGrant | null> {
    const safeId = assertValidEntitlementId(entitlementId, 'entitlementId');
    const existing = this.grants.get(safeId);
    if (!existing) {
      return null;
    }

    const updated: EntitlementGrant = {
      ...existing,
      status: 'revoked',
      revokedAt: revokedAtIso,
      updatedAt: revokedAtIso,
    };
    this.grants.set(safeId, updated);
    return cloneGrant(updated);
  }
}
