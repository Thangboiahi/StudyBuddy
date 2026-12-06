import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type {
  PersonalPlanInstance,
  ScheduleActivityItem,
} from '@/server/learning-planner/types';
import { FirestoreCalendarSyncRepository } from './firestore-calendar-sync-repository';
import { GoogleCalendarAdapter } from './google-calendar-adapter';
import {
  CalendarSyncError,
  assertValidCalendarId,
  type CalendarProviderAdapter,
  type CalendarProviderId,
  type CalendarSyncConflictStatus,
  type CalendarSyncRepository,
  type ExternalCalendarEventInput,
  type SyncedCalendarBinding,
} from './types';

export const defaultCalendarSyncRepository: CalendarSyncRepository =
  new FirestoreCalendarSyncRepository();

let testingCalendarSyncRepository: CalendarSyncRepository | null = null;
let testingCalendarProviderAdapter: CalendarProviderAdapter | null = null;

export function getActiveCalendarSyncRepository(): CalendarSyncRepository {
  if (testingCalendarSyncRepository) {
    return testingCalendarSyncRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().calendarSync;
  }
  return defaultCalendarSyncRepository;
}

export function setCalendarSyncRepositoryForTesting(
  repository: CalendarSyncRepository | null,
): void {
  testingCalendarSyncRepository = repository;
}

export function getActiveCalendarProviderAdapter(): CalendarProviderAdapter {
  return testingCalendarProviderAdapter ?? new GoogleCalendarAdapter();
}

export function setCalendarProviderAdapterForTesting(
  adapter: CalendarProviderAdapter | null,
): void {
  testingCalendarProviderAdapter = adapter;
}

function toExpectedStartIso(scheduledDate: string): string {
  const trimmed = scheduledDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T09:00:00.000Z`;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return `${trimmed.slice(0, 10)}T09:00:00.000Z`;
  }
  return new Date(parsed).toISOString();
}

export interface CalendarSyncConflictRecord {
  readonly internalItemId: string;
  readonly externalEventId: string;
  readonly status: Exclude<CalendarSyncConflictStatus, 'none'>;
  readonly reason: string;
}

export interface SyncPlanInstanceResult {
  readonly provider: CalendarProviderId;
  readonly calendarId: string;
  readonly instanceId: string;
  readonly bindings: readonly SyncedCalendarBinding[];
  readonly syncedCount: number;
  readonly createdCount: number;
  readonly skippedCount: number;
  readonly duplicateDetectedCount: number;
  readonly mismatchCount: number;
  readonly externalDeletedCount: number;
  readonly conflicts: readonly CalendarSyncConflictRecord[];
}

function findMatchingExternalDuplicate(
  item: ScheduleActivityItem,
  expectedStartIso: string,
  externalEvents: readonly ExternalCalendarEventInput[],
  boundExternalIds: ReadonlySet<string>,
): ExternalCalendarEventInput | undefined {
  const normalizedTitle = item.title.trim().toLowerCase();
  const expectedDateKey = expectedStartIso.slice(0, 10);
  return externalEvents.find(
    (evt) =>
      evt.deleted !== true &&
      !boundExternalIds.has(evt.externalEventId) &&
      evt.title.trim().toLowerCase() === normalizedTitle &&
      evt.startIso.slice(0, 10) === expectedDateKey,
  );
}

/**
 * Exports/reconciles a learner's personal plan schedule against an external
 * `CalendarProviderAdapter` while preserving Study Buddy's internal schedule
 * as the strict source of truth:
 * - Never deletes or overwrites `instance.items` when external events diverge or are deleted.
 * - Prevents duplicate external event creation when an unbound matching event or existing binding exists.
 * - Fails closed when repository or adapter configuration is absent.
 */
export async function syncPlanInstanceToCalendar(
  params: {
    userId: string;
    instance: PersonalPlanInstance;
    calendarId: string;
    adapter?: CalendarProviderAdapter;
    now?: Date;
  },
  repository: CalendarSyncRepository = getActiveCalendarSyncRepository(),
): Promise<SyncPlanInstanceResult> {
  const safeUserId = assertValidCalendarId(params.userId, 'userId');
  const safeCalendarId = assertValidCalendarId(params.calendarId, 'calendarId');

  if (
    params.instance.workspaceScope !== 'personal' ||
    params.instance.ownerUserId !== safeUserId
  ) {
    throw new CalendarSyncError(
      'SYNC_ACCESS_DENIED',
      'Access denied: only the personal plan owner may sync calendar bindings.',
    );
  }

  if (!repository.isConfigured()) {
    throw new CalendarSyncError(
      'PERSISTENCE_NOT_CONFIGURED',
      'Calendar sync persistence is not configured.',
    );
  }

  const adapter = params.adapter ?? getActiveCalendarProviderAdapter();
  if (!adapter.isConfigured()) {
    throw new CalendarSyncError(
      'PROVIDER_NOT_CONFIGURED',
      `Calendar provider "${adapter.providerId}" is not configured.`,
    );
  }

  const nowIso = (params.now ?? new Date()).toISOString();
  const externalEvents = await adapter.listExternalEvents(safeCalendarId);
  const externalById = new Map<string, ExternalCalendarEventInput>();
  for (const evt of externalEvents) {
    externalById.set(evt.externalEventId, evt);
  }

  const existingOwnerBindings = await repository.listBindingsByOwner(
    safeUserId,
    adapter.providerId,
  );
  const boundExternalIds = new Set(
    existingOwnerBindings.map((b) => b.externalEventId),
  );

  const bindings: SyncedCalendarBinding[] = [];
  const conflicts: CalendarSyncConflictRecord[] = [];
  let syncedCount = 0;
  let createdCount = 0;
  let skippedCount = 0;
  let duplicateDetectedCount = 0;
  let mismatchCount = 0;
  let externalDeletedCount = 0;

  for (const item of params.instance.items) {
    if (item.status === 'skipped') {
      skippedCount++;
      continue;
    }

    const expectedStartIso = toExpectedStartIso(item.scheduledDate);
    const existingBinding = await repository.getBindingByInternalItem(
      safeUserId,
      adapter.providerId,
      item.itemId,
    );

    if (existingBinding) {
      const matchedExternal = externalById.get(existingBinding.externalEventId);

      if (!matchedExternal || matchedExternal.deleted === true) {
        const reason = `External event "${existingBinding.externalEventId}" was deleted or missing upstream; internal schedule preserved.`;
        const saved = await repository.saveBinding({
          ...existingBinding,
          externalCalendarId: safeCalendarId,
          lastSyncedAt: nowIso,
          syncStatus: 'external_deleted',
          lastError: reason,
        });
        bindings.push(saved);
        conflicts.push({
          internalItemId: item.itemId,
          externalEventId: existingBinding.externalEventId,
          status: 'external_deleted',
          reason,
        });
        externalDeletedCount++;
        continue;
      }

      const externalDateMismatch =
        matchedExternal.startIso.slice(0, 10) !== expectedStartIso.slice(0, 10);
      const externalTitleMismatch =
        matchedExternal.title.trim() !== item.title.trim();
      const externalDurationMismatch =
        Math.round(matchedExternal.durationMinutes) !==
        Math.round(item.durationMinutes);

      if (externalDateMismatch || externalTitleMismatch || externalDurationMismatch) {
        const reason = `External event "${existingBinding.externalEventId}" differs from Study Buddy source-of-truth schedule.`;
        const saved = await repository.saveBinding({
          ...existingBinding,
          externalCalendarId: safeCalendarId,
          lastSyncedAt: nowIso,
          syncStatus: 'time_or_title_mismatch',
          lastError: reason,
        });
        bindings.push(saved);
        conflicts.push({
          internalItemId: item.itemId,
          externalEventId: existingBinding.externalEventId,
          status: 'time_or_title_mismatch',
          reason,
        });
        mismatchCount++;
        continue;
      }

      await adapter.upsertExternalEvent({
        calendarId: safeCalendarId,
        event: {
          title: item.title,
          startIso: expectedStartIso,
          durationMinutes: item.durationMinutes,
          existingExternalEventId: existingBinding.externalEventId,
        },
      });
      const saved = await repository.saveBinding({
        ...existingBinding,
        externalCalendarId: safeCalendarId,
        lastSyncedAt: nowIso,
        syncStatus: 'none',
        lastError: null,
      });
      bindings.push(saved);
      syncedCount++;
      continue;
    }

    // No binding yet: check for matching unbound event upstream to avoid duplicate creation
    const potentialDuplicate = findMatchingExternalDuplicate(
      item,
      expectedStartIso,
      externalEvents,
      boundExternalIds,
    );
    if (potentialDuplicate) {
      const reason = `Detected existing external event "${potentialDuplicate.externalEventId}" matching "${item.title}"; linked without creating duplicate.`;
      const saved = await repository.saveBinding({
        id: '',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
        provider: adapter.providerId,
        internalItemId: item.itemId,
        externalEventId: potentialDuplicate.externalEventId,
        externalCalendarId: safeCalendarId,
        lastSyncedAt: nowIso,
        syncStatus: 'duplicate_detected',
        lastError: reason,
      });
      boundExternalIds.add(potentialDuplicate.externalEventId);
      bindings.push(saved);
      conflicts.push({
        internalItemId: item.itemId,
        externalEventId: potentialDuplicate.externalEventId,
        status: 'duplicate_detected',
        reason,
      });
      duplicateDetectedCount++;
      continue;
    }

    const upserted = await adapter.upsertExternalEvent({
      calendarId: safeCalendarId,
      event: {
        title: item.title,
        startIso: expectedStartIso,
        durationMinutes: item.durationMinutes,
        existingExternalEventId: null,
      },
    });

    const saved = await repository.saveBinding({
      id: '',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      provider: adapter.providerId,
      internalItemId: item.itemId,
      externalEventId: upserted.externalEventId,
      externalCalendarId: safeCalendarId,
      lastSyncedAt: nowIso,
      syncStatus: 'none',
      lastError: null,
    });
    boundExternalIds.add(upserted.externalEventId);
    bindings.push(saved);
    createdCount++;
    syncedCount++;
  }

  const hasConflicts = conflicts.length > 0;
  await AuditEventLogger.logEventBestEffort({
    eventType: hasConflicts
      ? 'calendar_sync.conflict_detected'
      : 'calendar_sync.completed',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'personal_plan_instance',
    targetResourceId: params.instance.id,
    outcome: 'success',
    reasonCode: hasConflicts
      ? 'CALENDAR_SYNC_CONFLICTS_REPORTED'
      : 'CALENDAR_SYNC_COMPLETED',
    requestId: `calsync-${params.instance.id}-${nowIso}`,
    metadata: {
      provider: adapter.providerId,
      syncedCount,
      createdCount,
      duplicateDetectedCount,
      mismatchCount,
      externalDeletedCount,
    },
  });

  return {
    provider: adapter.providerId,
    calendarId: safeCalendarId,
    instanceId: params.instance.id,
    bindings,
    syncedCount,
    createdCount,
    skippedCount,
    duplicateDetectedCount,
    mismatchCount,
    externalDeletedCount,
    conflicts,
  };
}

export async function listCalendarBindingsForUser(
  userId: string,
  provider?: CalendarProviderId,
  repository: CalendarSyncRepository = getActiveCalendarSyncRepository(),
): Promise<SyncedCalendarBinding[]> {
  return repository.listBindingsByOwner(userId, provider);
}
