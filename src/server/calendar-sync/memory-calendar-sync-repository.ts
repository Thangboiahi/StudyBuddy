import 'server-only';
import {
  CalendarSyncError,
  VALID_CALENDAR_PROVIDERS,
  VALID_CONFLICT_STATUSES,
  assertValidCalendarId,
  assertValidIsoTimestamp,
  type CalendarProviderId,
  type CalendarSyncRepository,
  type SyncedCalendarBinding,
} from './types';

function cloneBinding(binding: SyncedCalendarBinding): SyncedCalendarBinding {
  return { ...binding };
}

export class MemoryCalendarSyncRepository implements CalendarSyncRepository {
  readonly providerName = 'in-memory-calendar-sync';

  private bindings: SyncedCalendarBinding[] = [];
  private counter = 0;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.bindings = [];
    this.counter = 0;
  }

  async listBindingsByOwner(
    ownerUserId: string,
    provider?: CalendarProviderId,
  ): Promise<SyncedCalendarBinding[]> {
    const safeOwner = assertValidCalendarId(ownerUserId, 'ownerUserId');
    if (provider !== undefined && !VALID_CALENDAR_PROVIDERS.has(provider)) {
      throw new CalendarSyncError('INVALID_SYNC_INPUT', 'Invalid calendar provider.');
    }

    return this.bindings
      .filter(
        (b) =>
          b.ownerUserId === safeOwner &&
          (provider === undefined || b.provider === provider),
      )
      .map(cloneBinding);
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

    const match = this.bindings.find(
      (b) =>
        b.ownerUserId === safeOwner &&
        b.provider === provider &&
        b.internalItemId === safeItemId,
    );
    return match ? cloneBinding(match) : null;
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

    const existingIndex = this.bindings.findIndex(
      (b) =>
        b.ownerUserId === ownerUserId &&
        b.provider === binding.provider &&
        b.internalItemId === internalItemId,
    );

    const id =
      existingIndex >= 0
        ? this.bindings[existingIndex]!.id
        : binding.id?.trim()
          ? assertValidCalendarId(binding.id, 'bindingId')
          : `calbind-${++this.counter}`;

    const normalized: SyncedCalendarBinding = {
      id,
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

    if (existingIndex >= 0) {
      this.bindings[existingIndex] = normalized;
    } else {
      this.bindings.push(normalized);
    }

    return cloneBinding(normalized);
  }

  async deleteBinding(bindingId: string): Promise<boolean> {
    const safeId = assertValidCalendarId(bindingId, 'bindingId');
    const index = this.bindings.findIndex((b) => b.id === safeId);
    if (index === -1) return false;
    this.bindings.splice(index, 1);
    return true;
  }
}
