import 'server-only';

export type CalendarProviderId = 'google_calendar';

export type CalendarSyncDirection =
  | 'export_to_external'
  | 'import_from_external';

export type CalendarSyncConflictStatus =
  | 'none'
  | 'duplicate_detected'
  | 'time_or_title_mismatch'
  | 'external_deleted';

export interface SyncedCalendarBinding {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  provider: CalendarProviderId;
  internalItemId: string;
  externalEventId: string;
  externalCalendarId: string;
  lastSyncedAt: string;
  syncStatus: CalendarSyncConflictStatus;
  lastError: string | null;
}

export interface ExternalCalendarEventInput {
  externalEventId: string;
  title: string;
  startIso: string;
  durationMinutes: number;
  updatedAtIso: string;
  deleted?: boolean;
}

export interface CalendarProviderAdapter {
  readonly providerId: CalendarProviderId;
  isConfigured(): boolean;
  upsertExternalEvent(binding: {
    calendarId: string;
    event: {
      title: string;
      startIso: string;
      durationMinutes: number;
      existingExternalEventId?: string | null;
    };
  }): Promise<{ externalEventId: string }>;
  listExternalEvents(calendarId: string): Promise<ExternalCalendarEventInput[]>;
}

export type CalendarSyncErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'INVALID_SYNC_INPUT'
  | 'BINDING_NOT_FOUND'
  | 'SYNC_ACCESS_DENIED'
  | 'CALENDAR_SYNC_ERROR';

export class CalendarSyncError extends Error {
  constructor(
    public readonly code: CalendarSyncErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'CalendarSyncError';
  }
}

export interface CalendarSyncRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  listBindingsByOwner(
    ownerUserId: string,
    provider?: CalendarProviderId,
  ): Promise<SyncedCalendarBinding[]>;
  getBindingByInternalItem(
    ownerUserId: string,
    provider: CalendarProviderId,
    internalItemId: string,
  ): Promise<SyncedCalendarBinding | null>;
  saveBinding(binding: SyncedCalendarBinding): Promise<SyncedCalendarBinding>;
  deleteBinding(bindingId: string): Promise<boolean>;
}

export const VALID_CALENDAR_PROVIDERS = new Set<CalendarProviderId>([
  'google_calendar',
]);

export const VALID_CONFLICT_STATUSES = new Set<CalendarSyncConflictStatus>([
  'none',
  'duplicate_detected',
  'time_or_title_mismatch',
  'external_deleted',
]);

export function assertValidCalendarId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new CalendarSyncError(
      'INVALID_SYNC_INPUT',
      `Invalid calendar sync ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidIsoTimestamp(
  value: string,
  label = 'timestamp',
): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64 || Number.isNaN(Date.parse(trimmed))) {
    throw new CalendarSyncError(
      'INVALID_SYNC_INPUT',
      `Invalid ${label} format.`,
    );
  }
  return trimmed;
}
