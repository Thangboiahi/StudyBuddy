import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  CalendarSyncError,
  VALID_CALENDAR_PROVIDERS,
  VALID_CONFLICT_STATUSES,
  assertValidCalendarId,
  assertValidIsoTimestamp,
  type CalendarProviderId,
  type CalendarSyncConflictStatus,
  type CalendarSyncRepository,
  type SyncedCalendarBinding,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeBinding(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): SyncedCalendarBinding | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const internalItemId = asNonEmptyString(data.internalItemId, '');
  const externalEventId = asNonEmptyString(data.externalEventId, '');
  const externalCalendarId = asNonEmptyString(data.externalCalendarId, '');
  if (!ownerUserId || !internalItemId || !externalEventId || !externalCalendarId) {
    return null;
  }

  const provider: CalendarProviderId =
    typeof data.provider === 'string' &&
    VALID_CALENDAR_PROVIDERS.has(data.provider as CalendarProviderId)
      ? (data.provider as CalendarProviderId)
      : 'google_calendar';

  const syncStatus: CalendarSyncConflictStatus =
    typeof data.syncStatus === 'string' &&
    VALID_CONFLICT_STATUSES.has(data.syncStatus as CalendarSyncConflictStatus)
      ? (data.syncStatus as CalendarSyncConflictStatus)
      : 'none';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    provider,
    internalItemId,
    externalEventId,
    externalCalendarId,
    lastSyncedAt: asNonEmptyString(data.lastSyncedAt, nowIso),
    syncStatus,
    lastError: asNullableString(data.lastError),
  };
}

export class FirestoreCalendarSyncRepository implements CalendarSyncRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new CalendarSyncError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Calendar sync persistence is not configured.',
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

  private deterministicDocId(
    ownerUserId: string,
    provider: CalendarProviderId,
    internalItemId: string,
  ): string {
    return `${ownerUserId}__${provider}__${internalItemId}`;
  }

  async listBindingsByOwner(
    ownerUserId: string,
    provider?: CalendarProviderId,
  ): Promise<SyncedCalendarBinding[]> {
    const safeOwner = assertValidCalendarId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db
        .collection('syncedCalendarBindings')
        .where('ownerUserId', '==', safeOwner);
      if (provider !== undefined) {
        if (!VALID_CALENDAR_PROVIDERS.has(provider)) {
          throw new CalendarSyncError('INVALID_SYNC_INPUT', 'Invalid calendar provider.');
        }
        query = query.where('provider', '==', provider);
      }

      const snapshot = await query.get();
      const results: SyncedCalendarBinding[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeBinding(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof CalendarSyncError) throw error;
      throw new CalendarSyncError(
        'CALENDAR_SYNC_ERROR',
        'Failed to list calendar sync bindings.',
      );
    }
  }

  async getBindingByInternalItem(
    ownerUserId: string,
    provider: CalendarProviderId,
    internalItemId: string,
  ): Promise<SyncedCalendarBinding | null> {
    const safeOwner = assertValidCalendarId(ownerUserId, 'ownerUserId');
    const safeItemId = assertValidCalendarId(internalItemId, 'internalItemId');
    if (!VALID_CALENDAR_PROVIDERS.has(provider)) {
      throw new CalendarSyncError('INVALID_SYNC_INPUT', 'Invalid calendar provider.');
    }
    const db = this.getFirestoreOrThrow();
    const docId = this.deterministicDocId(safeOwner, provider, safeItemId);

    try {
      const doc = await db.collection('syncedCalendarBindings').doc(docId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeBinding(doc.id, data, new Date().toISOString());
    } catch (error) {
      if (error instanceof CalendarSyncError) throw error;
      throw new CalendarSyncError(
        'CALENDAR_SYNC_ERROR',
        `Failed to retrieve binding for item "${safeItemId}".`,
      );
    }
  }

  async saveBinding(
    binding: SyncedCalendarBinding,
  ): Promise<SyncedCalendarBinding> {
    const ownerUserId = assertValidCalendarId(binding.ownerUserId, 'ownerUserId');
    const internalItemId = assertValidCalendarId(
      binding.internalItemId,
      'internalItemId',
    );
    const externalEventId = assertValidCalendarId(
      binding.externalEventId,
      'externalEventId',
    );
    const externalCalendarId = assertValidCalendarId(
      binding.externalCalendarId,
      'externalCalendarId',
    );
    if (!VALID_CALENDAR_PROVIDERS.has(binding.provider)) {
      throw new CalendarSyncError('INVALID_SYNC_INPUT', 'Invalid calendar provider.');
    }
    if (!VALID_CONFLICT_STATUSES.has(binding.syncStatus)) {
      throw new CalendarSyncError('INVALID_SYNC_INPUT', 'Invalid sync status.');
    }
    const lastSyncedAt = assertValidIsoTimestamp(
      binding.lastSyncedAt,
      'lastSyncedAt',
    );

    const db = this.getFirestoreOrThrow();
    const docId = this.deterministicDocId(
      ownerUserId,
      binding.provider,
      internalItemId,
    );

    const normalized: SyncedCalendarBinding = {
      id: docId,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId,
      provider: binding.provider,
      internalItemId,
      externalEventId,
      externalCalendarId,
      lastSyncedAt,
      syncStatus: binding.syncStatus,
      lastError: binding.lastError?.trim() || null,
    };

    try {
      await db.collection('syncedCalendarBindings').doc(docId).set(normalized);
      return { ...normalized };
    } catch (error) {
      if (error instanceof CalendarSyncError) throw error;
      throw new CalendarSyncError(
        'CALENDAR_SYNC_ERROR',
        `Failed to save calendar binding "${docId}".`,
      );
    }
  }

  async deleteBinding(bindingId: string): Promise<boolean> {
    const safeId = assertValidCalendarId(bindingId, 'bindingId');
    const db = this.getFirestoreOrThrow();

    try {
      const docRef = db.collection('syncedCalendarBindings').doc(safeId);
      const existing = await docRef.get();
      if (!existing.exists) return false;
      await docRef.delete();
      return true;
    } catch (error) {
      if (error instanceof CalendarSyncError) throw error;
      throw new CalendarSyncError(
        'CALENDAR_SYNC_ERROR',
        `Failed to delete calendar binding "${safeId}".`,
      );
    }
  }
}
