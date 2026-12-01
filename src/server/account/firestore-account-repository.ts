import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { importThemeJson, type ThemePreferenceDocument } from '@/lib/theme';
import type { VerifiedIdentity } from '@/server/auth/provider';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  AccountRepositoryError,
  assertValidUserId,
  type AccountProfile,
  type AccountRepository,
  type PersonalThemePreference,
  type UpdateAccountProfileInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function normalizeProfileDoc(
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): AccountProfile {
  return {
    id: userId,
    userId,
    ownerUserId: userId,
    workspaceScope: 'personal',
    ownerScope: 'personal',
    schemaVersion: 1,
    email: asNullableString(data.email),
    emailVerified: Boolean(data.emailVerified),
    displayName: asNullableString(data.displayName),
    preferredLocale: asNonEmptyString(data.preferredLocale, 'en'),
    timezone: asNonEmptyString(data.timezone, 'UTC'),
    institutionIds: asStringArray(data.institutionIds),
    createdAt: asNonEmptyString(data.createdAt, nowFallback),
    updatedAt: asNonEmptyString(data.updatedAt, nowFallback),
    createdBy: asNonEmptyString(data.createdBy, userId),
    updatedBy: asNonEmptyString(data.updatedBy, userId),
    deletedAt: asNullableString(data.deletedAt),
  };
}

function normalizeThemeDoc(
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalThemePreference | null {
  if (!isRecord(data.preference)) {
    return null;
  }

  const parsed = importThemeJson(JSON.stringify(data.preference));
  if (!parsed.ok) {
    return null;
  }

  const updatedAt = asNonEmptyString(
    data.updatedAt,
    typeof data.preference.updatedAt === 'string'
      ? data.preference.updatedAt
      : nowFallback,
  );

  return {
    id: 'theme',
    userId,
    ownerUserId: userId,
    workspaceScope: 'personal',
    ownerScope: 'personal',
    schemaVersion: 1,
    preference: {
      ...parsed.preference,
      updatedAt,
    },
    createdAt: asNonEmptyString(data.createdAt, updatedAt),
    updatedAt,
    createdBy: asNonEmptyString(data.createdBy, userId),
    updatedBy: asNonEmptyString(data.updatedBy, userId),
    deletedAt: asNullableString(data.deletedAt),
  };
}

/**
 * Server-side Firestore AccountRepository using `firebase-admin/firestore`.
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` whenever Firebase Admin env vars are absent.
 */
export class FirestoreAccountRepository implements AccountRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new AccountRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore persistence is not configured.',
      );
    }

    let app: App | undefined = getApps().find(
      (candidate) => candidate.name === FIREBASE_ADMIN_APP_NAME,
    );

    if (!app) {
      app = initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_ADMIN_APP_NAME,
      );
    }

    return getFirestore(app);
  }

  async getOrCreateProfile(identity: VerifiedIdentity): Promise<AccountProfile> {
    const userId = assertValidUserId(identity.uid);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('users').doc(userId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(docRef);
        if (!snapshot.exists) {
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
          tx.set(docRef, created);
          return created;
        }

        const raw = snapshot.data();
        const existing = normalizeProfileDoc(userId, isRecord(raw) ? raw : {}, now);

        if (
          existing.email === identity.email &&
          existing.emailVerified === identity.emailVerified
        ) {
          return existing;
        }

        const refreshed: AccountProfile = {
          ...existing,
          email: identity.email,
          emailVerified: identity.emailVerified,
          updatedAt: now,
          updatedBy: userId,
        };
        tx.set(
          docRef,
          {
            email: refreshed.email,
            emailVerified: refreshed.emailVerified,
            updatedAt: refreshed.updatedAt,
            updatedBy: refreshed.updatedBy,
          },
          { merge: true },
        );
        return refreshed;
      });
    } catch (error) {
      if (error instanceof AccountRepositoryError) {
        throw error;
      }
      throw new AccountRepositoryError(
        'ACCOUNT_STORAGE_ERROR',
        'Unable to load or initialize universal account profile.',
      );
    }
  }

  async getProfile(userId: string): Promise<AccountProfile | null> {
    const safeUserId = assertValidUserId(userId);
    const db = this.getFirestoreOrThrow();

    try {
      const snapshot = await db.collection('users').doc(safeUserId).get();
      if (!snapshot.exists) {
        return null;
      }
      const raw = snapshot.data();
      if (!isRecord(raw)) {
        return null;
      }
      return normalizeProfileDoc(safeUserId, raw, new Date().toISOString());
    } catch (error) {
      if (error instanceof AccountRepositoryError) {
        throw error;
      }
      throw new AccountRepositoryError(
        'ACCOUNT_STORAGE_ERROR',
        'Unable to read universal account profile.',
      );
    }
  }

  async updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<AccountProfile> {
    const safeUserId = assertValidUserId(userId);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(docRef);
        if (!snapshot.exists) {
          throw new AccountRepositoryError(
            'ACCOUNT_ACCESS_DENIED',
            'Account profile must exist before updating.',
          );
        }

        const raw = snapshot.data();
        const existing = normalizeProfileDoc(
          safeUserId,
          isRecord(raw) ? raw : {},
          now,
        );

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
          timezone:
            input.timezone !== undefined ? input.timezone : existing.timezone,
          updatedAt: now,
          updatedBy: safeUserId,
        };

        tx.set(
          docRef,
          {
            displayName: updated.displayName,
            preferredLocale: updated.preferredLocale,
            timezone: updated.timezone,
            updatedAt: updated.updatedAt,
            updatedBy: updated.updatedBy,
          },
          { merge: true },
        );
        return updated;
      });
    } catch (error) {
      if (error instanceof AccountRepositoryError) {
        throw error;
      }
      throw new AccountRepositoryError(
        'ACCOUNT_STORAGE_ERROR',
        'Unable to update universal account profile.',
      );
    }
  }

  async getThemePreference(
    userId: string,
  ): Promise<PersonalThemePreference | null> {
    const safeUserId = assertValidUserId(userId);
    const db = this.getFirestoreOrThrow();

    try {
      const snapshot = await db
        .collection('users')
        .doc(safeUserId)
        .collection('preferences')
        .doc('theme')
        .get();

      if (!snapshot.exists) {
        return null;
      }
      const raw = snapshot.data();
      if (!isRecord(raw)) {
        return null;
      }
      return normalizeThemeDoc(safeUserId, raw, new Date().toISOString());
    } catch (error) {
      if (error instanceof AccountRepositoryError) {
        throw error;
      }
      throw new AccountRepositoryError(
        'ACCOUNT_STORAGE_ERROR',
        'Unable to read personal theme preference.',
      );
    }
  }

  async saveThemePreference(
    userId: string,
    preference: ThemePreferenceDocument,
  ): Promise<PersonalThemePreference> {
    const safeUserId = assertValidUserId(userId);
    const db = this.getFirestoreOrThrow();
    const docRef = db
      .collection('users')
      .doc(safeUserId)
      .collection('preferences')
      .doc('theme');
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(docRef);
        const raw = snapshot.exists ? snapshot.data() : undefined;
        const createdAt =
          isRecord(raw) && typeof raw.createdAt === 'string'
            ? raw.createdAt
            : now;
        const createdBy =
          isRecord(raw) && typeof raw.createdBy === 'string'
            ? raw.createdBy
            : safeUserId;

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
          createdAt,
          updatedAt: now,
          createdBy,
          updatedBy: safeUserId,
          deletedAt: null,
        };

        tx.set(docRef, record);
        return record;
      });
    } catch (error) {
      if (error instanceof AccountRepositoryError) {
        throw error;
      }
      throw new AccountRepositoryError(
        'ACCOUNT_STORAGE_ERROR',
        'Unable to persist personal theme preference.',
      );
    }
  }
}
