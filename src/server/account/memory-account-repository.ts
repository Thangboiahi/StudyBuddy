import 'server-only';
import type { ThemePreferenceDocument } from '@/lib/theme';
import type { VerifiedIdentity } from '@/server/auth/provider';
import {
  AccountRepositoryError,
  assertValidUserId,
  type AccountProfile,
  type AccountRepository,
  type PersonalThemePreference,
  type UpdateAccountProfileInput,
} from './types';

function cloneProfile(profile: AccountProfile): AccountProfile {
  return {
    ...profile,
    institutionIds: [...profile.institutionIds],
  };
}

function cloneThemePreference(
  record: PersonalThemePreference,
): PersonalThemePreference {
  return {
    ...record,
    preference: {
      ...record.preference,
      channels: { ...record.preference.channels },
    },
  };
}

/**
 * Isolated in-memory AccountRepository for deterministic unit and API integration tests.
 * Never used silently as a production fallback when Firestore credentials are missing.
 */
export class MemoryAccountRepository implements AccountRepository {
  readonly providerName = 'memory';
  private readonly profiles = new Map<string, AccountProfile>();
  private readonly themePreferences = new Map<string, PersonalThemePreference>();

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.profiles.clear();
    this.themePreferences.clear();
  }

  async getOrCreateProfile(identity: VerifiedIdentity): Promise<AccountProfile> {
    const userId = assertValidUserId(identity.uid);
    const now = new Date().toISOString();
    const existing = this.profiles.get(userId);

    if (existing) {
      const emailChanged = existing.email !== identity.email;
      const verifiedChanged = existing.emailVerified !== identity.emailVerified;

      if (!emailChanged && !verifiedChanged) {
        return cloneProfile(existing);
      }

      const refreshed: AccountProfile = {
        ...existing,
        email: identity.email,
        emailVerified: identity.emailVerified,
        updatedAt: now,
        updatedBy: userId,
      };
      this.profiles.set(userId, refreshed);
      return cloneProfile(refreshed);
    }

    const created: AccountProfile = {
      id: userId,
      userId,
      ownerUserId: userId,
      workspaceScope: 'personal',
      ownerScope: 'personal',
      schemaVersion: 1,
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: identity.displayName,
      preferredLocale: 'en',
      timezone: 'UTC',
      institutionIds: [],
      createdAt: now,
      updatedAt: now,
      createdBy: userId,
      updatedBy: userId,
      deletedAt: null,
    };
    this.profiles.set(userId, created);
    return cloneProfile(created);
  }

  async getProfile(userId: string): Promise<AccountProfile | null> {
    const safeUserId = assertValidUserId(userId);
    const found = this.profiles.get(safeUserId);
    if (!found || found.ownerUserId !== safeUserId || found.workspaceScope !== 'personal') {
      return null;
    }
    return cloneProfile(found);
  }

  async updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<AccountProfile> {
    const safeUserId = assertValidUserId(userId);
    const existing = this.profiles.get(safeUserId);
    if (!existing) {
      throw new AccountRepositoryError(
        'ACCOUNT_ACCESS_DENIED',
        'Account profile must exist before updating.',
      );
    }

    const now = new Date().toISOString();
    const updated: AccountProfile = {
      ...existing,
      displayName:
        input.displayName !== undefined
          ? input.displayName
          : existing.displayName,
      preferredLocale:
        input.preferredLocale !== undefined
          ? input.preferredLocale
          : existing.preferredLocale,
      timezone: input.timezone !== undefined ? input.timezone : existing.timezone,
      updatedAt: now,
      updatedBy: safeUserId,
    };

    this.profiles.set(safeUserId, updated);
    return cloneProfile(updated);
  }

  async getThemePreference(
    userId: string,
  ): Promise<PersonalThemePreference | null> {
    const safeUserId = assertValidUserId(userId);
    const found = this.themePreferences.get(safeUserId);
    if (!found || found.ownerUserId !== safeUserId || found.workspaceScope !== 'personal') {
      return null;
    }
    return cloneThemePreference(found);
  }

  async saveThemePreference(
    userId: string,
    preference: ThemePreferenceDocument,
  ): Promise<PersonalThemePreference> {
    const safeUserId = assertValidUserId(userId);
    const now = new Date().toISOString();
    const existing = this.themePreferences.get(safeUserId);

    const record: PersonalThemePreference = {
      id: 'theme',
      userId: safeUserId,
      ownerUserId: safeUserId,
      workspaceScope: 'personal',
      ownerScope: 'personal',
      schemaVersion: 1,
      preference: {
        schemaVersion: 1,
        mode: preference.mode,
        presetId: preference.presetId,
        channels: {
          primary: preference.channels.primary.toUpperCase(),
          secondary: preference.channels.secondary.toUpperCase(),
          accent: preference.channels.accent.toUpperCase(),
        },
        updatedAt: now,
      },
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      createdBy: existing?.createdBy ?? safeUserId,
      updatedBy: safeUserId,
      deletedAt: null,
    };

    this.themePreferences.set(safeUserId, record);
    return cloneThemePreference(record);
  }
}
