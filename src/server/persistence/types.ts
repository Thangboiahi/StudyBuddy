import 'server-only';
import type { ActorContext } from '@/server/auth/types';

/**
 * Explicit data-ownership scopes mandated by Master Blueprint §3 and ADR-0004.
 * Personal records live under `users/{userId}` and remain isolated from `tenants/{tenantId}`.
 */
export type OwnerScope = 'personal' | 'institutional' | 'platform';

export interface PersistedDocumentMetadata {
  readonly schemaVersion: number;
  readonly ownerScope: OwnerScope;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly tenantId?: string;
  readonly sourceId?: string;
  readonly sourceVersion?: number;
  readonly provenance?: string;
}

export interface PageCursor {
  readonly limit: number;
  readonly cursor?: string;
}

export interface PaginatedResult<TItem> {
  readonly items: readonly TItem[];
  readonly nextCursor?: string;
}

export interface TransactionContext {
  readonly transactionId: string;
}

/**
 * Base repository port convention per ADR-0004.
 * Domain services depend on repository ports rather than concrete Firestore/SQL SDKs.
 */
export interface ScopedRepository<TEntity, TId extends string = string> {
  findById(actor: ActorContext, id: TId): Promise<TEntity | null>;
}
