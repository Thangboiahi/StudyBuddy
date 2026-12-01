import 'server-only';
import type { ThemePreferenceDocument } from '@/lib/theme';
import type { VerifiedIdentity } from '@/server/auth/provider';
import type { ActorContext } from '@/server/auth/types';
import type { OwnerScope } from '@/server/persistence/types';

export type AccountErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_ACCOUNT_INPUT'
  | 'ACCOUNT_ACCESS_DENIED'
  | 'ACCOUNT_STORAGE_ERROR';

export class AccountRepositoryError extends Error {
  constructor(
    public readonly code: AccountErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AccountRepositoryError';
  }
}

/**
 * Universal personal learner account record stored at `users/{userId}`.
 * Always strictly isolated under `workspaceScope: 'personal'` and `ownerUserId: userId`
 * per Master Blueprint §3, ADR-0004, and DATA_MODEL.md.
 */
export interface AccountProfile {
  readonly id: string;
  readonly userId: string;
  readonly ownerUserId: string;
  readonly workspaceScope: 'personal';
  readonly ownerScope: Extract<OwnerScope, 'personal'>;
  readonly schemaVersion: 1;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly displayName: string | null;
  readonly preferredLocale: string;
  readonly timezone: string;
  readonly institutionIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: string | null;
}

export interface UpdateAccountProfileInput {
  readonly displayName?: string | null;
  readonly preferredLocale?: string;
  readonly timezone?: string;
}

/**
 * Server-persisted personal theme preference stored at `users/{userId}/preferences/theme`.
 */
export interface PersonalThemePreference {
  readonly id: 'theme';
  readonly userId: string;
  readonly ownerUserId: string;
  readonly workspaceScope: 'personal';
  readonly ownerScope: Extract<OwnerScope, 'personal'>;
  readonly schemaVersion: 1;
  readonly preference: ThemePreferenceDocument;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: string | null;
}

export interface AccountWorkspaceData {
  readonly profile: AccountProfile;
  readonly themePreference: PersonalThemePreference | null;
}

export interface AccountRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  getOrCreateProfile(identity: VerifiedIdentity): Promise<AccountProfile>;
  getProfile(userId: string): Promise<AccountProfile | null>;
  updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<AccountProfile>;
  getThemePreference(userId: string): Promise<PersonalThemePreference | null>;
  saveThemePreference(
    userId: string,
    preference: ThemePreferenceDocument,
  ): Promise<PersonalThemePreference>;
}

export function assertValidUserId(userId: string): string {
  const trimmed = userId.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new AccountRepositoryError(
      'INVALID_ACCOUNT_INPUT',
      'Invalid universal account identifier.',
    );
  }
  return trimmed;
}

export function toVerifiedIdentityFromActor(actor: ActorContext): VerifiedIdentity {
  const issuedMs = Date.parse(actor.sessionIssuedAt);
  const expiresMs = actor.expiresAt ? Date.parse(actor.expiresAt) : NaN;
  const nowSeconds = Math.floor(Date.now() / 1000);

  return {
    uid: actor.userId,
    email: actor.email ?? null,
    emailVerified: Boolean(actor.emailVerified),
    displayName: actor.displayName ?? null,
    photoURL: null,
    authTime: Number.isNaN(issuedMs) ? nowSeconds : Math.floor(issuedMs / 1000),
    expiresAt: Number.isNaN(expiresMs) ? nowSeconds + 3600 : Math.floor(expiresMs / 1000),
  };
}
