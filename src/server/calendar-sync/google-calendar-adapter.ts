import 'server-only';
import { getServerEnv, isPlaceholderValue } from '@/server/config/env';
import {
  CalendarSyncError,
  assertValidCalendarId,
  type CalendarProviderAdapter,
  type ExternalCalendarEventInput,
} from './types';

export interface GoogleCalendarTransport {
  isReady(): boolean;
  upsertEvent(params: {
    calendarId: string;
    title: string;
    startIso: string;
    durationMinutes: number;
    existingExternalEventId?: string | null;
  }): Promise<{ externalEventId: string }>;
  listEvents(calendarId: string): Promise<ExternalCalendarEventInput[]>;
}

/**
 * Google Calendar provider implementation behind `CalendarProviderAdapter`
 * so Study Buddy's internal schedule remains the architectural source of truth
 * (Master Blueprint §13.5, §24).
 */
export class GoogleCalendarAdapter implements CalendarProviderAdapter {
  readonly providerId = 'google_calendar' as const;

  constructor(private readonly transport?: GoogleCalendarTransport) {}

  isConfigured(): boolean {
    if (this.transport) {
      return this.transport.isReady();
    }
    const env = getServerEnv();
    return Boolean(
      env.GOOGLE_CALENDAR_CLIENT_ID &&
        !isPlaceholderValue(env.GOOGLE_CALENDAR_CLIENT_ID) &&
        env.GOOGLE_CALENDAR_CLIENT_SECRET &&
        !isPlaceholderValue(env.GOOGLE_CALENDAR_CLIENT_SECRET) &&
        env.GOOGLE_CALENDAR_REDIRECT_URI &&
        !isPlaceholderValue(env.GOOGLE_CALENDAR_REDIRECT_URI),
    );
  }

  async upsertExternalEvent(binding: {
    calendarId: string;
    event: {
      title: string;
      startIso: string;
      durationMinutes: number;
      existingExternalEventId?: string | null;
    };
  }): Promise<{ externalEventId: string }> {
    if (!this.isConfigured() || !this.transport) {
      throw new CalendarSyncError(
        'PROVIDER_NOT_CONFIGURED',
        'Google Calendar adapter is not configured.',
      );
    }

    const calendarId = assertValidCalendarId(binding.calendarId, 'calendarId');
    const title = binding.event.title?.trim();
    if (!title || title.length > 200) {
      throw new CalendarSyncError(
        'INVALID_SYNC_INPUT',
        'External calendar event title must be between 1 and 200 characters.',
      );
    }

    if (
      typeof binding.event.durationMinutes !== 'number' ||
      !Number.isFinite(binding.event.durationMinutes) ||
      binding.event.durationMinutes <= 0 ||
      binding.event.durationMinutes > 1440
    ) {
      throw new CalendarSyncError(
        'INVALID_SYNC_INPUT',
        'External calendar event durationMinutes must be between 1 and 1440.',
      );
    }

    return this.transport.upsertEvent({
      calendarId,
      title,
      startIso: binding.event.startIso,
      durationMinutes: Math.round(binding.event.durationMinutes),
      existingExternalEventId: binding.event.existingExternalEventId ?? null,
    });
  }

  async listExternalEvents(
    calendarId: string,
  ): Promise<ExternalCalendarEventInput[]> {
    if (!this.isConfigured() || !this.transport) {
      throw new CalendarSyncError(
        'PROVIDER_NOT_CONFIGURED',
        'Google Calendar adapter is not configured.',
      );
    }
    const safeCalendarId = assertValidCalendarId(calendarId, 'calendarId');
    return this.transport.listEvents(safeCalendarId);
  }
}
