import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  createAdaptivePlanningProposal,
  generateRevisionProposalFromError,
  listAdaptivePlanningProposals,
  listErrorNotebookEntries,
  recordErrorNotebookEntry,
  reviewPlanningProposal,
  setAdaptivePlanningRepositoryForTesting,
  toggleErrorEntryResolved,
} from '@/server/adaptive-planning/adaptive-planning-service';
import { FirestoreAdaptivePlanningRepository } from '@/server/adaptive-planning/firestore-adaptive-repository';
import { MemoryAdaptivePlanningRepository } from '@/server/adaptive-planning/memory-adaptive-repository';
import {
  type ErrorNotebookCategory,
} from '@/server/adaptive-planning/types';
import {
  listCalendarBindingsForUser,
  setCalendarProviderAdapterForTesting,
  setCalendarSyncRepositoryForTesting,
  syncPlanInstanceToCalendar,
} from '@/server/calendar-sync/calendar-sync-service';
import { FirestoreCalendarSyncRepository } from '@/server/calendar-sync/firestore-calendar-sync-repository';
import {
  GoogleCalendarAdapter,
  type GoogleCalendarTransport,
} from '@/server/calendar-sync/google-calendar-adapter';
import { MemoryCalendarSyncRepository } from '@/server/calendar-sync/memory-calendar-sync-repository';
import type { ExternalCalendarEventInput } from '@/server/calendar-sync/types';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  createPersonalPlanInstance,
  getPersonalPlanInstance,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';

function createMockGoogleTransport(
  initialEvents: ExternalCalendarEventInput[] = [],
): {
  transport: GoogleCalendarTransport;
  events: ExternalCalendarEventInput[];
  createdPayloads: Array<{ title: string; startIso: string; durationMinutes: number }>;
  updatedPayloads: Array<{
    externalEventId: string;
    title: string;
    startIso: string;
    durationMinutes: number;
  }>;
} {
  let seq = 0;
  const events: ExternalCalendarEventInput[] = initialEvents.map((evt) => ({
    ...evt,
  }));
  const createdPayloads: Array<{
    title: string;
    startIso: string;
    durationMinutes: number;
  }> = [];
  const updatedPayloads: Array<{
    externalEventId: string;
    title: string;
    startIso: string;
    durationMinutes: number;
  }> = [];

  const transport: GoogleCalendarTransport = {
    isReady: () => true,
    async upsertEvent(params) {
      if (params.existingExternalEventId) {
        const existing = events.find(
          (e) => e.externalEventId === params.existingExternalEventId,
        );
        if (existing) {
          existing.title = params.title;
          existing.startIso = params.startIso;
          existing.durationMinutes = params.durationMinutes;
          existing.updatedAtIso = new Date().toISOString();
        }
        updatedPayloads.push({
          externalEventId: params.existingExternalEventId,
          title: params.title,
          startIso: params.startIso,
          durationMinutes: params.durationMinutes,
        });
        return { externalEventId: params.existingExternalEventId };
      }

      const externalEventId = `gcal-evt-${++seq}`;
      events.push({
        externalEventId,
        title: params.title,
        startIso: params.startIso,
        durationMinutes: params.durationMinutes,
        updatedAtIso: new Date().toISOString(),
        deleted: false,
      });
      createdPayloads.push({
        title: params.title,
        startIso: params.startIso,
        durationMinutes: params.durationMinutes,
      });
      return { externalEventId };
    },
    async listEvents() {
      return events.map((e) => ({ ...e }));
    },
  };

  return { transport, events, createdPayloads, updatedPayloads };
}

describe('Calendar Provider Adapter, Error Notebook & Adaptive Planning Foundations (P7-01)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let calendarSyncRepo: MemoryCalendarSyncRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let auditRepo: MemoryAuditRepository;

  const envSnapshot = {
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    GOOGLE_CALENDAR_CLIENT_ID: process.env.GOOGLE_CALENDAR_CLIENT_ID,
    GOOGLE_CALENDAR_CLIENT_SECRET: process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
    GOOGLE_CALENDAR_REDIRECT_URI: process.env.GOOGLE_CALENDAR_REDIRECT_URI,
  };

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    calendarSyncRepo = new MemoryCalendarSyncRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    auditRepo = new MemoryAuditRepository();

    setPlannerRepositoryForTesting(plannerRepo);
    setCalendarSyncRepositoryForTesting(calendarSyncRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setAuditRepositoryForTesting(auditRepo);
    setCalendarProviderAdapterForTesting(null);
  });

  afterEach(() => {
    setCalendarProviderAdapterForTesting(null);
    setPlannerRepositoryForTesting(null);
    setCalendarSyncRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);

    for (const key of Object.keys(envSnapshot) as Array<keyof typeof envSnapshot>) {
      const value = envSnapshot[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('fails closed in GoogleCalendarAdapter when OAuth/transport configuration is absent', async () => {
    delete process.env.GOOGLE_CALENDAR_CLIENT_ID;
    delete process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
    delete process.env.GOOGLE_CALENDAR_REDIRECT_URI;

    const unconfiguredAdapter = new GoogleCalendarAdapter();
    expect(unconfiguredAdapter.isConfigured()).toBe(false);

    await expect(
      unconfiguredAdapter.listExternalEvents('primary'),
    ).rejects.toMatchObject({ code: 'PROVIDER_NOT_CONFIGURED' });

    await expect(
      unconfiguredAdapter.upsertExternalEvent({
        calendarId: 'primary',
        event: {
          title: 'Calculus Review',
          startIso: '2026-12-03T09:00:00.000Z',
          durationMinutes: 45,
        },
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_NOT_CONFIGURED' });

    process.env.GOOGLE_CALENDAR_CLIENT_ID = 'placeholder-client-id';
    process.env.GOOGLE_CALENDAR_CLIENT_SECRET = 'your-secret-here';
    process.env.GOOGLE_CALENDAR_REDIRECT_URI = 'http://localhost:3000/callback';
    expect(new GoogleCalendarAdapter().isConfigured()).toBe(false);
  });

  it('exports schedule items without duplicates, detects upstream conflicts/deletions, and keeps Study Buddy internal calendar as source of truth', async () => {
    const instance = await createPersonalPlanInstance({
      ownerUserId: 'learner-1',
      title: 'Organic Chemistry Weekly Plan',
      objective: 'Master reaction mechanisms',
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      items: [
        {
          id: 'item-1',
          itemId: 'item-1',
          title: 'Nucleophilic Substitution SN1/SN2',
          scheduledDate: '2026-12-02',
          durationMinutes: 60,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
        {
          id: 'item-2',
          itemId: 'item-2',
          title: 'Elimination E1/E2 Drill',
          scheduledDate: '2026-12-04',
          durationMinutes: 45,
          recurrence: 'none',
          status: 'in_progress',
          completionPercent: 40,
          actualMinutesSpent: 20,
          confidenceScore: 65,
        },
        {
          id: 'item-3-skipped',
          itemId: 'item-3-skipped',
          title: 'Optional Archive Review',
          scheduledDate: '2026-12-05',
          durationMinutes: 30,
          recurrence: 'none',
          status: 'skipped',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });

    // Seed an existing unbound external event matching item-2 to verify duplicate prevention
    const mock = createMockGoogleTransport([
      {
        externalEventId: 'existing-ext-e1e2',
        title: 'Elimination E1/E2 Drill',
        startIso: '2026-12-04T09:00:00.000Z',
        durationMinutes: 45,
        updatedAtIso: '2026-12-01T10:00:00.000Z',
      },
    ]);
    const adapter = new GoogleCalendarAdapter(mock.transport);

    const firstSync = await syncPlanInstanceToCalendar({
      userId: 'learner-1',
      instance,
      calendarId: 'primary',
      adapter,
      now: new Date('2026-12-01T12:00:00.000Z'),
    });

    expect(firstSync.createdCount).toBe(1);
    expect(firstSync.duplicateDetectedCount).toBe(1);
    expect(firstSync.skippedCount).toBe(1);
    expect(firstSync.mismatchCount).toBe(0);
    expect(firstSync.externalDeletedCount).toBe(0);
    expect(mock.createdPayloads).toHaveLength(1);
    expect(mock.createdPayloads[0]?.title).toBe('Nucleophilic Substitution SN1/SN2');

    // Second sync when nothing diverged updates binding without creating duplicates
    const secondSync = await syncPlanInstanceToCalendar({
      userId: 'learner-1',
      instance,
      calendarId: 'primary',
      adapter,
      now: new Date('2026-12-01T13:00:00.000Z'),
    });
    expect(secondSync.createdCount).toBe(0);
    expect(secondSync.duplicateDetectedCount).toBe(0);
    expect(secondSync.syncedCount).toBe(2);
    expect(mock.createdPayloads).toHaveLength(1);

    const ownerBindings = await listCalendarBindingsForUser(
      'learner-1',
      'google_calendar',
    );
    expect(ownerBindings).toHaveLength(2);

    // Simulate external edits & external deletion upstream
    const item1External = mock.events.find(
      (evt) => evt.title === 'Nucleophilic Substitution SN1/SN2',
    );
    expect(item1External).toBeDefined();
    item1External!.title = 'Externally Renamed Event';
    item1External!.startIso = '2026-12-09T11:00:00.000Z';

    const item2External = mock.events.find(
      (evt) => evt.externalEventId === 'existing-ext-e1e2',
    );
    expect(item2External).toBeDefined();
    item2External!.deleted = true;

    const thirdSync = await syncPlanInstanceToCalendar({
      userId: 'learner-1',
      instance,
      calendarId: 'primary',
      adapter,
      now: new Date('2026-12-01T14:00:00.000Z'),
    });

    expect(thirdSync.mismatchCount).toBe(1);
    expect(thirdSync.externalDeletedCount).toBe(1);
    expect(thirdSync.conflicts).toHaveLength(2);
    expect(
      thirdSync.conflicts.some((c) => c.status === 'time_or_title_mismatch'),
    ).toBe(true);
    expect(
      thirdSync.conflicts.some((c) => c.status === 'external_deleted'),
    ).toBe(true);

    // Study Buddy's internal schedule remains completely intact as source of truth
    const persistedInstance = await getPersonalPlanInstance(instance.id, 'learner-1');
    expect(persistedInstance.items).toHaveLength(3);
    expect(persistedInstance.items[0]?.title).toBe(
      'Nucleophilic Substitution SN1/SN2',
    );
    expect(persistedInstance.items[0]?.scheduledDate).toBe('2026-12-02');
    expect(persistedInstance.items[1]?.title).toBe('Elimination E1/E2 Drill');

    const recentAudit = await auditRepo.listRecent(20);
    expect(
      recentAudit.some((e) => e.eventType === 'calendar_sync.completed'),
    ).toBe(true);
    expect(
      recentAudit.some((e) => e.eventType === 'calendar_sync.conflict_detected'),
    ).toBe(true);

    // Cross-user sync fails closed
    await expect(
      syncPlanInstanceToCalendar({
        userId: 'attacker-user',
        instance,
        calendarId: 'primary',
        adapter,
      }),
    ).rejects.toMatchObject({ code: 'SYNC_ACCESS_DENIED' });
  });

  it('records, filters, resolves, and isolates Error Notebook entries across all 7 blueprint categories', async () => {
    const categories: ErrorNotebookCategory[] = [
      'conceptual',
      'factual',
      'recall',
      'application',
      'calculation',
      'carelessness',
      'time_management',
    ];

    const createdIds: string[] = [];
    for (const [idx, category] of categories.entries()) {
      const entry = await recordErrorNotebookEntry('learner-err-1', {
        topicTag: idx % 2 === 0 ? 'Electrostatics' : 'Calculus',
        syllabusId: 'syl-physics-1',
        category,
        promptSummary: `Missed item for ${category}`,
        takeaway: `Review key checklist for ${category}`,
        nextReviewDate: `2026-12-0${idx + 2}`,
      });
      expect(entry.workspaceScope).toBe('personal');
      expect(entry.ownerUserId).toBe('learner-err-1');
      expect(entry.category).toBe(category);
      expect(entry.resolved).toBe(false);
      createdIds.push(entry.id);
    }

    const allEntries = await listErrorNotebookEntries('learner-err-1');
    expect(allEntries).toHaveLength(7);

    const conceptualEntries = await listErrorNotebookEntries('learner-err-1', {
      category: 'conceptual',
    });
    expect(conceptualEntries).toHaveLength(1);
    expect(conceptualEntries[0]?.category).toBe('conceptual');

    const electrostaticsEntries = await listErrorNotebookEntries('learner-err-1', {
      topicTag: 'electrostatics',
    });
    expect(electrostaticsEntries).toHaveLength(4);

    // Toggle resolved for owner
    const resolvedEntry = await toggleErrorEntryResolved(
      createdIds[0]!,
      'learner-err-1',
      true,
    );
    expect(resolvedEntry.resolved).toBe(true);

    const unresolvedOnly = await listErrorNotebookEntries('learner-err-1', {
      resolved: false,
    });
    expect(unresolvedOnly).toHaveLength(6);

    // Cross-user listing & resolution denied
    expect(await listErrorNotebookEntries('other-user')).toEqual([]);
    await expect(
      toggleErrorEntryResolved(createdIds[0]!, 'other-user', false),
    ).rejects.toMatchObject({ code: 'PLANNING_ACCESS_DENIED' });

    const recentAudit = await auditRepo.listRecent(10);
    expect(
      recentAudit.some((e) => e.eventType === 'error_notebook.entry_recorded'),
    ).toBe(true);
  });

  it('requires explicit learner approval before adaptive planning proposals modify a personal schedule', async () => {
    const plan = await createPersonalPlanInstance({
      ownerUserId: 'learner-adp-1',
      title: 'Thermodynamics & Kinetics Plan',
      objective: 'Build fluency on entropy and reaction rates',
      startDate: '2026-12-01',
      endDate: '2026-12-20',
      items: [
        {
          id: 'base-item-1',
          itemId: 'base-item-1',
          title: 'First Law Review',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'none',
          status: 'completed',
          completionPercent: 100,
          actualMinutesSpent: 45,
          confidenceScore: 85,
        },
      ],
    });

    const errEntry = await recordErrorNotebookEntry('learner-adp-1', {
      topicTag: 'Gibbs Free Energy',
      category: 'conceptual',
      promptSummary: 'Reversed sign convention for spontaneity at high temperature',
      takeaway: 'Verify ΔG = ΔH - TΔS sign chart before solving equilibrium problems',
      nextReviewDate: '2026-12-06',
    });

    // Generating a proposal creates ONLY a pending record; personal schedule stays untouched
    const proposalFromErr = await generateRevisionProposalFromError({
      userId: 'learner-adp-1',
      entryId: errEntry.id,
      instanceId: plan.id,
    });
    expect(proposalFromErr.status).toBe('pending');
    expect(proposalFromErr.kind).toBe('weak_topic_recovery');
    expect(proposalFromErr.suggestedItem.durationMinutes).toBe(45);
    expect(proposalFromErr.suggestedItem.scheduledDate).toBe('2026-12-06');

    const scheduleBeforeReview = await getPersonalPlanInstance(
      plan.id,
      'learner-adp-1',
    );
    expect(scheduleBeforeReview.items).toHaveLength(1);

    // Direct proposal for workload balancing that the learner will REJECT
    const rejectableProposal = await createAdaptivePlanningProposal(
      'learner-adp-1',
      {
        instanceId: plan.id,
        kind: 'workload_balance',
        rationale: 'Add lighter recall recap before Sunday break',
        suggestedItem: {
          title: 'Quick Formula Recap',
          topicId: 'topic-formulas',
          scheduledDate: '2026-12-07',
          durationMinutes: 20,
        },
      },
    );

    // Cross-user review/generation fails closed
    await expect(
      reviewPlanningProposal(proposalFromErr.id, 'intruder-user', 'accept'),
    ).rejects.toMatchObject({ code: 'PLANNING_ACCESS_DENIED' });

    await expect(
      generateRevisionProposalFromError({
        userId: 'intruder-user',
        entryId: errEntry.id,
        instanceId: plan.id,
      }),
    ).rejects.toMatchObject({ code: 'PLANNING_ACCESS_DENIED' });

    // Rejecting leaves the personal schedule strictly untouched
    const rejectResult = await reviewPlanningProposal(
      rejectableProposal.id,
      'learner-adp-1',
      'reject',
    );
    expect(rejectResult.proposal.status).toBe('rejected');
    expect(rejectResult.proposal.resolvedAt).not.toBeNull();
    expect(rejectResult.updatedInstance).toBeNull();

    const afterReject = await getPersonalPlanInstance(plan.id, 'learner-adp-1');
    expect(afterReject.items).toHaveLength(1);

    // Accepting inserts the suggested revision activity into the learner's schedule
    const acceptResult = await reviewPlanningProposal(
      proposalFromErr.id,
      'learner-adp-1',
      'accept',
    );
    expect(acceptResult.proposal.status).toBe('accepted');
    expect(acceptResult.proposal.resolvedAt).not.toBeNull();
    expect(acceptResult.updatedInstance?.items).toHaveLength(2);
    expect(
      acceptResult.updatedInstance?.items.some(
        (i) => i.title === 'Revision: Gibbs Free Energy (conceptual)',
      ),
    ).toBe(true);

    // Listed proposals reflect resolved statuses
    const proposals = await listAdaptivePlanningProposals('learner-adp-1', plan.id);
    expect(proposals).toHaveLength(2);
    expect(proposals.find((p) => p.id === proposalFromErr.id)?.status).toBe(
      'accepted',
    );
    expect(proposals.find((p) => p.id === rejectableProposal.id)?.status).toBe(
      'rejected',
    );

    const recentAudit = await auditRepo.listRecent(10);
    expect(
      recentAudit.some((e) => e.eventType === 'adaptive_planning.proposal_created'),
    ).toBe(true);
    expect(
      recentAudit.some((e) => e.eventType === 'adaptive_planning.proposal_reviewed'),
    ).toBe(true);
  });

  it('fails closed in FirestoreCalendarSyncRepository and FirestoreAdaptivePlanningRepository when Firebase Admin is unconfigured', async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    const fsCalendarRepo = new FirestoreCalendarSyncRepository();
    expect(fsCalendarRepo.isConfigured()).toBe(false);
    await expect(
      fsCalendarRepo.listBindingsByOwner('user-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      fsCalendarRepo.getBindingByInternalItem('user-1', 'google_calendar', 'item-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      fsCalendarRepo.saveBinding({
        id: 'b-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'user-1',
        provider: 'google_calendar',
        internalItemId: 'item-1',
        externalEventId: 'ext-1',
        externalCalendarId: 'primary',
        lastSyncedAt: '2026-12-01T00:00:00.000Z',
        syncStatus: 'none',
        lastError: null,
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });

    const fsAdaptiveRepo = new FirestoreAdaptivePlanningRepository();
    expect(fsAdaptiveRepo.isConfigured()).toBe(false);
    await expect(
      fsAdaptiveRepo.listErrorEntriesByOwner('user-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      fsAdaptiveRepo.createErrorEntry({
        ownerUserId: 'user-1',
        topicTag: 'Optics',
        category: 'recall',
        promptSummary: 'Forgot sign rule',
        takeaway: 'Review Cartesian sign convention',
        nextReviewDate: '2026-12-05',
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      fsAdaptiveRepo.listProposalsByOwner('user-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      fsAdaptiveRepo.createProposal({
        ownerUserId: 'user-1',
        instanceId: 'pplan-1',
        kind: 'reschedule',
        rationale: 'Shift missed session to weekend',
        suggestedItem: {
          title: 'Optics Catch-up',
          scheduledDate: '2026-12-06',
          durationMinutes: 30,
        },
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GET as calendarSyncGet,
  POST as calendarSyncPost,
} from '@/app/api/workspace/planner/calendar-sync/route';
import {
  GET as errorNotebookGet,
  POST as errorNotebookPost,
} from '@/app/api/workspace/planner/error-notebook/route';
import {
  GET as proposalsGet,
  POST as proposalsPost,
} from '@/app/api/workspace/planner/proposals/route';
import { ToastProvider } from '@/components/ui/Toast';
import { LearningPlannerView } from '@/components/workspace/LearningPlannerView';
import {
  ERROR_CATEGORY_OPTIONS,
  formatCalendarSyncStatusLabel,
  formatErrorCategoryLabel,
  formatProposalKindLabel,
} from '@/components/workspace/plannerClientTypes';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createP7SessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-p7-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-1';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-1') {
        return {
          uid: 'user-1',
          email: 'learner1@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (sessionCookie === 'cookie-user-2') {
        return {
          uid: 'user-2',
          email: 'learner2@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner Two',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
    },
    async revokeUserSessions() {},
  };
}

function authJsonHeaders(cookieVal: string, includeCsrf = true) {
  return {
    origin: 'http://localhost:3000',
    host: 'localhost:3000',
    'Content-Type': 'application/json',
    ...(includeCsrf ? { [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE } : {}),
    cookie: `${SESSION_COOKIE_NAME}=${cookieVal}`,
  };
}

describe('Calendar Sync, Error Notebook & Adaptive Planning API & UI Integration (P7-02)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let calendarSyncRepo: MemoryCalendarSyncRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let auditRepo: MemoryAuditRepository;

  const envSnapshot = {
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    GOOGLE_CALENDAR_CLIENT_ID: process.env.GOOGLE_CALENDAR_CLIENT_ID,
    GOOGLE_CALENDAR_CLIENT_SECRET: process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
    GOOGLE_CALENDAR_REDIRECT_URI: process.env.GOOGLE_CALENDAR_REDIRECT_URI,
  };

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    calendarSyncRepo = new MemoryCalendarSyncRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    auditRepo = new MemoryAuditRepository();

    setPlannerRepositoryForTesting(plannerRepo);
    setCalendarSyncRepositoryForTesting(calendarSyncRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setAuditRepositoryForTesting(auditRepo);
    setCalendarProviderAdapterForTesting(null);
    setSessionServiceForTesting(createSessionService(createP7SessionAdapter()));
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setCalendarProviderAdapterForTesting(null);
    setPlannerRepositoryForTesting(null);
    setCalendarSyncRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);

    for (const key of Object.keys(envSnapshot) as Array<keyof typeof envSnapshot>) {
      const value = envSnapshot[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 validation, non-leaking 404, 503 fail-closed, and Cache-Control: no-store across P7 routes', async () => {
    // 1. Unauthenticated -> 401 + no-store
    const unauthResponses = await Promise.all([
      calendarSyncGet(
        new Request('http://localhost:3000/api/workspace/planner/calendar-sync'),
      ),
      calendarSyncPost(
        new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
          method: 'POST',
          body: JSON.stringify({ action: 'sync_instance', instanceId: 'p1' }),
        }),
      ),
      errorNotebookGet(
        new Request('http://localhost:3000/api/workspace/planner/error-notebook'),
      ),
      errorNotebookPost(
        new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
          method: 'POST',
          body: JSON.stringify({ action: 'toggle_resolved', entryId: 'e1' }),
        }),
      ),
      proposalsGet(
        new Request('http://localhost:3000/api/workspace/planner/proposals'),
      ),
      proposalsPost(
        new Request('http://localhost:3000/api/workspace/planner/proposals', {
          method: 'POST',
          body: JSON.stringify({
            action: 'review',
            proposalId: 'prop-1',
            decision: 'accept',
          }),
        }),
      ),
    ]);
    for (const res of unauthResponses) {
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }

    // 2. Missing CSRF -> 403 on all 3 POST endpoints
    const csrfMissingResponses = await Promise.all([
      calendarSyncPost(
        new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1', false),
          body: JSON.stringify({ action: 'sync_instance', instanceId: 'p1' }),
        }),
      ),
      errorNotebookPost(
        new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1', false),
          body: JSON.stringify({ action: 'toggle_resolved', entryId: 'e1' }),
        }),
      ),
      proposalsPost(
        new Request('http://localhost:3000/api/workspace/planner/proposals', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1', false),
          body: JSON.stringify({
            action: 'review',
            proposalId: 'prop-1',
            decision: 'accept',
          }),
        }),
      ),
    ]);
    for (const res of csrfMissingResponses) {
      expect(res.status).toBe(403);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }

    // Bad Origin -> 403
    const badOriginRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: {
          ...authJsonHeaders('cookie-user-1', true),
          origin: 'https://evil.example',
        },
        body: JSON.stringify({
          action: 'review',
          proposalId: 'prop-1',
          decision: 'accept',
        }),
      }),
    );
    expect(badOriginRes.status).toBe(403);

    // 3. Zod 400 validation errors
    const invalidBodies = await Promise.all([
      calendarSyncPost(
        new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1'),
          body: JSON.stringify({ action: 'sync_instance', instanceId: '' }),
        }),
      ),
      errorNotebookPost(
        new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1'),
          body: JSON.stringify({
            action: 'create',
            topicTag: 'Kinematics',
            category: 'invalid_category',
            promptSummary: 'Missed velocity sign',
            takeaway: 'Check sign',
            nextReviewDate: '2026-12-03',
          }),
        }),
      ),
      proposalsPost(
        new Request('http://localhost:3000/api/workspace/planner/proposals', {
          method: 'POST',
          headers: authJsonHeaders('cookie-user-1'),
          body: JSON.stringify({
            action: 'review',
            proposalId: 'prop-1',
            decision: 'auto_apply',
          }),
        }),
      ),
    ]);
    for (const res of invalidBodies) {
      expect(res.status).toBe(400);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }

    // 4. Cross-user / unknown 404 (non-leaking)
    const user2Plan = await createPersonalPlanInstance({
      ownerUserId: 'user-2',
      title: 'Private Plan User 2',
      objective: 'Private study',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      items: [
        {
          id: 'u2-i1',
          itemId: 'u2-i1',
          title: 'Private session',
          scheduledDate: '2026-12-02',
          durationMinutes: 30,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });
    const user2Entry = await recordErrorNotebookEntry('user-2', {
      topicTag: 'Optics',
      category: 'recall',
      promptSummary: 'Sign rule',
      takeaway: 'Check sign',
      nextReviewDate: '2026-12-05',
    });
    const user2Proposal = await generateRevisionProposalFromError({
      userId: 'user-2',
      entryId: user2Entry.id,
      instanceId: user2Plan.id,
    });

    const crossUserSync = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: user2Plan.id,
        }),
      }),
    );
    expect(crossUserSync.status).toBe(404);

    const crossUserToggle = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'toggle_resolved',
          entryId: user2Entry.id,
          resolved: true,
        }),
      }),
    );
    expect(crossUserToggle.status).toBe(404);

    const crossUserProposalReview = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: user2Proposal.id,
          decision: 'accept',
        }),
      }),
    );
    expect(crossUserProposalReview.status).toBe(404);

    // 5. Fail-closed 503 when GoogleCalendarAdapter is unconfigured
    delete process.env.GOOGLE_CALENDAR_CLIENT_ID;
    delete process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
    delete process.env.GOOGLE_CALENDAR_REDIRECT_URI;

    const user1Plan = await createPersonalPlanInstance({
      ownerUserId: 'user-1',
      title: 'Physics Review Plan',
      objective: 'Mechanics & Waves',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      items: [
        {
          id: 'u1-i1',
          itemId: 'u1-i1',
          title: 'Simple Harmonic Motion',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });

    const unconfiguredSyncRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: user1Plan.id,
        }),
      }),
    );
    expect(unconfiguredSyncRes.status).toBe(503);

    // 6. Fail-closed 503 when Firestore repositories have no Firebase Admin config
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setCalendarSyncRepositoryForTesting(new FirestoreCalendarSyncRepository());
    setAdaptivePlanningRepositoryForTesting(
      new FirestoreAdaptivePlanningRepository(),
    );

    const fsCalendarGet = await calendarSyncGet(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(fsCalendarGet.status).toBe(503);

    const fsErrGet = await errorNotebookGet(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(fsErrGet.status).toBe(503);

    const fsPropGet = await proposalsGet(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(fsPropGet.status).toBe(503);
  });

  it('supports end-to-end calendar sync, error notebook logging, and approval-gated accept/reject proposals via API routes', async () => {
    const mock = createMockGoogleTransport();
    setCalendarProviderAdapterForTesting(new GoogleCalendarAdapter(mock.transport));

    const plan = await createPersonalPlanInstance({
      ownerUserId: 'user-1',
      title: 'Linear Algebra Mastery',
      objective: 'Eigenvalues & SVD fluency',
      startDate: '2026-12-01',
      endDate: '2026-12-14',
      items: [
        {
          id: 'la-1',
          itemId: 'la-1',
          title: 'Spectral Theorem Proof',
          scheduledDate: '2026-12-03',
          durationMinutes: 50,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });

    // Calendar sync POST + GET
    const syncPostRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: plan.id,
          calendarId: 'primary',
        }),
      }),
    );
    expect(syncPostRes.status).toBe(200);
    expect(syncPostRes.headers.get('cache-control')).toBe('no-store');
    const syncPostBody = (await syncPostRes.json()) as {
      results: { createdCount: number; syncedCount: number };
      bindings: Array<{ internalItemId: string; syncStatus: string }>;
    };
    expect(syncPostBody.results.createdCount).toBe(1);
    expect(syncPostBody.results.syncedCount).toBe(1);
    expect(syncPostBody.bindings).toHaveLength(1);

    const syncGetRes = await calendarSyncGet(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(syncGetRes.status).toBe(200);
    const syncGetBody = (await syncGetRes.json()) as {
      configured: boolean;
      bindings: Array<{ internalItemId: string }>;
    };
    expect(syncGetBody.configured).toBe(true);
    expect(syncGetBody.bindings).toHaveLength(1);

    // Error Notebook create (201) -> toggle_resolved -> propose_revision
    const createErrRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'create',
          topicTag: 'Singular Value Decomposition',
          category: 'calculation',
          promptSummary: 'Miscomputed singular values from A^T A eigenvalues',
          takeaway: 'Take positive square roots of non-zero eigenvalues of A^T A',
          nextReviewDate: '2026-12-05',
        }),
      }),
    );
    expect(createErrRes.status).toBe(201);
    const createdErrBody = (await createErrRes.json()) as {
      entry: { id: string; resolved: boolean; category: string };
    };
    expect(createdErrBody.entry.category).toBe('calculation');
    expect(createdErrBody.entry.resolved).toBe(false);

    const toggleErrRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'toggle_resolved',
          entryId: createdErrBody.entry.id,
          resolved: true,
        }),
      }),
    );
    expect(toggleErrRes.status).toBe(200);
    expect(
      ((await toggleErrRes.json()) as { entry: { resolved: boolean } }).entry
        .resolved,
    ).toBe(true);

    // Create two pending proposals from error entry (one to reject, one to accept)
    const prop1Res = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'propose_revision',
          entryId: createdErrBody.entry.id,
          instanceId: plan.id,
          kind: 'spaced_revision',
          durationMinutes: 25,
        }),
      }),
    );
    expect(prop1Res.status).toBe(200);
    const prop1Body = (await prop1Res.json()) as {
      proposal: { id: string; status: string };
    };
    expect(prop1Body.proposal.status).toBe('pending');

    const prop2Res = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'propose_revision',
          entryId: createdErrBody.entry.id,
          instanceId: plan.id,
          kind: 'weak_topic_recovery',
          durationMinutes: 40,
        }),
      }),
    );
    const prop2Body = (await prop2Res.json()) as {
      proposal: { id: string; status: string };
    };

    // Pending proposals do NOT touch the schedule yet
    const listPropRes = await proposalsGet(
      new Request(
        `http://localhost:3000/api/workspace/planner/proposals?instanceId=${plan.id}`,
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` } },
      ),
    );
    expect(listPropRes.status).toBe(200);
    expect(
      ((await listPropRes.json()) as { proposals: unknown[] }).proposals,
    ).toHaveLength(2);
    expect((await getPersonalPlanInstance(plan.id, 'user-1')).items).toHaveLength(
      1,
    );

    // Reject prop1 -> schedule remains 1 item
    const rejectRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: prop1Body.proposal.id,
          decision: 'reject',
        }),
      }),
    );
    expect(rejectRes.status).toBe(200);
    const rejectBody = (await rejectRes.json()) as {
      proposal: { status: string };
      instance: unknown;
    };
    expect(rejectBody.proposal.status).toBe('rejected');
    expect(rejectBody.instance).toBeNull();
    expect((await getPersonalPlanInstance(plan.id, 'user-1')).items).toHaveLength(
      1,
    );

    // Accept prop2 -> adds suggested revision item to personal schedule
    const acceptRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: prop2Body.proposal.id,
          decision: 'accept',
        }),
      }),
    );
    expect(acceptRes.status).toBe(200);
    const acceptBody = (await acceptRes.json()) as {
      proposal: { status: string };
      instance: { items: Array<{ title: string }> } | null;
    };
    expect(acceptBody.proposal.status).toBe('accepted');
    expect(acceptBody.instance?.items).toHaveLength(2);
  });

  it('renders External Calendar Sync, all 7 Error Notebook categories, and Accept/Reject controls cleanly without #hex literals or @/server/ imports', () => {
    expect(ERROR_CATEGORY_OPTIONS.map((c) => c.value)).toEqual([
      'conceptual',
      'factual',
      'recall',
      'application',
      'calculation',
      'carelessness',
      'time_management',
    ]);

    const html = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: true,
          todayDate: '2026-12-01',
          calendarProviderConfigured: false,
          initialPlans: [],
          initialInstances: [
            {
              id: 'pplan-ui-7',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              sourcePlanId: null,
              sourceVersionNumber: null,
              pendingSourceUpdate: null,
              title: 'Phase 7 UI Verification Plan',
              objective: 'Verify calendar sync, error notebook, and proposals',
              startDate: '2026-12-01',
              endDate: '2026-12-10',
              masteryPercent: 45,
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              items: [
                {
                  id: 'act-1',
                  itemId: 'item-1',
                  title: 'Vector Calculus Drill',
                  scheduledDate: '2026-12-02',
                  durationMinutes: 45,
                  recurrence: 'none',
                  status: 'not_started',
                  completionPercent: 0,
                  actualMinutesSpent: 0,
                  confidenceScore: null,
                },
              ],
            },
          ],
          initialCalendarBindings: [
            {
              id: 'bind-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              provider: 'google_calendar',
              internalItemId: 'item-1',
              externalEventId: 'gcal-evt-99',
              externalCalendarId: 'primary',
              lastSyncedAt: '2026-12-01T10:00:00.000Z',
              syncStatus: 'time_or_title_mismatch',
              lastError: 'External calendar title differs from Study Buddy item.',
            },
          ],
          initialErrorEntries: [
            {
              id: 'err-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              topicTag: 'Stokes Theorem',
              category: 'conceptual',
              promptSummary: 'Reversed boundary orientation',
              takeaway: 'Apply right-hand curl rule first',
              nextReviewDate: '2026-12-04',
              resolved: false,
              createdAt: '2026-12-01T09:00:00.000Z',
              updatedAt: '2026-12-01T09:00:00.000Z',
            },
          ],
          initialProposals: [
            {
              id: 'prop-ui-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              instanceId: 'pplan-ui-7',
              kind: 'weak_topic_recovery',
              rationale: 'Targeted follow-up for Stokes Theorem orientation slip.',
              suggestedItem: {
                title: 'Revision: Stokes Theorem (conceptual)',
                topicId: 'Stokes Theorem',
                scheduledDate: '2026-12-04',
                durationMinutes: 45,
                targetItemId: null,
              },
              status: 'pending',
              createdAt: '2026-12-01T09:15:00.000Z',
              resolvedAt: null,
            },
          ],
        }),
      ),
    );

    expect(html).toContain('External Calendar Sync (Adapter)');
    expect(html).toContain('Not connected — calendar sync paused');
    expect(html).toContain('Sync active plan to calendar');
    expect(html).toContain('Time/title mismatch');
    expect(html).toContain('Error Notebook &amp; Adaptive Planning Proposals');
    expect(html).toContain('Stokes Theorem');
    expect(html).toContain('Conceptual gap');
    expect(html).toContain('Time management');
    expect(html).toContain('Generate revision proposal');
    expect(html).toContain('Accept &amp; apply');
    expect(html).toContain('Reject');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const clientFiles = [
      'src/components/workspace/LearningPlannerView.tsx',
      'src/components/workspace/plannerClientTypes.ts',
    ];
    for (const relPath of clientFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(content).not.toContain('@/server/');
    }
  });
});

describe('Phase 7 Resilience & Error-Recovery Audit (P7-03)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let calendarSyncRepo: MemoryCalendarSyncRepository;
  let adaptiveRepo: MemoryAdaptivePlanningRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    calendarSyncRepo = new MemoryCalendarSyncRepository();
    adaptiveRepo = new MemoryAdaptivePlanningRepository();
    auditRepo = new MemoryAuditRepository();

    setPlannerRepositoryForTesting(plannerRepo);
    setCalendarSyncRepositoryForTesting(calendarSyncRepo);
    setAdaptivePlanningRepositoryForTesting(adaptiveRepo);
    setAuditRepositoryForTesting(auditRepo);
    setCalendarProviderAdapterForTesting(null);
    setSessionServiceForTesting(createSessionService(createP7SessionAdapter()));
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setCalendarProviderAdapterForTesting(null);
    setPlannerRepositoryForTesting(null);
    setCalendarSyncRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('recovers cleanly from upstream calendar mismatches and deletions without mutating internal Study Buddy schedules or duplicating events', async () => {
    const mock = createMockGoogleTransport();
    setCalendarProviderAdapterForTesting(new GoogleCalendarAdapter(mock.transport));

    const plan = await createPersonalPlanInstance({
      ownerUserId: 'user-1',
      title: 'Thermodynamics Recovery Plan',
      objective: 'Verify source-of-truth preservation during external edits',
      startDate: '2026-12-01',
      endDate: '2026-12-14',
      items: [
        {
          id: 'td-1',
          itemId: 'td-1',
          title: 'Carnot Cycle Derivation',
          scheduledDate: '2026-12-04',
          durationMinutes: 60,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
        {
          id: 'td-skipped',
          itemId: 'td-skipped',
          title: 'Optional Reading (Skipped)',
          scheduledDate: '2026-12-05',
          durationMinutes: 20,
          recurrence: 'none',
          status: 'skipped',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });

    // 1. Initial sync exports active item and ignores skipped item
    const firstSyncRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: plan.id,
          calendarId: 'study-primary',
        }),
      }),
    );
    expect(firstSyncRes.status).toBe(200);
    const firstSyncBody = (await firstSyncRes.json()) as {
      results: {
        createdCount: number;
        skippedCount: number;
        syncedCount: number;
      };
      bindings: Array<{
        internalItemId: string;
        externalCalendarId: string;
        syncStatus: string;
      }>;
    };
    expect(firstSyncBody.results.createdCount).toBe(1);
    expect(firstSyncBody.results.skippedCount).toBe(1);
    expect(firstSyncBody.results.syncedCount).toBe(1);
    expect(firstSyncBody.bindings[0]?.externalCalendarId).toBe('study-primary');
    expect(firstSyncBody.bindings[0]?.syncStatus).toBe('none');
    expect(mock.events).toHaveLength(1);

    // 2. External user renames event in Google Calendar -> mismatch conflict, internal item untouched
    mock.events[0]!.title = 'Externally Edited Event';
    const mismatchRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: plan.id,
          calendarId: 'study-primary',
        }),
      }),
    );
    expect(mismatchRes.status).toBe(200);
    const mismatchBody = (await mismatchRes.json()) as {
      results: { mismatchCount: number };
      bindings: Array<{ syncStatus: string; lastError: string | null }>;
    };
    expect(mismatchBody.results.mismatchCount).toBe(1);
    expect(mismatchBody.bindings[0]?.syncStatus).toBe('time_or_title_mismatch');
    expect(mismatchBody.bindings[0]?.lastError).toBeTruthy();

    const afterMismatchPlan = await getPersonalPlanInstance(plan.id, 'user-1');
    expect(afterMismatchPlan.items[0]?.title).toBe('Carnot Cycle Derivation');

    // 3. Upstream reconciled back to canonical title -> conflict clears without duplicate event creation
    mock.events[0]!.title = 'Carnot Cycle Derivation';
    const healedRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: plan.id,
          calendarId: 'study-primary',
        }),
      }),
    );
    expect(healedRes.status).toBe(200);
    const healedBody = (await healedRes.json()) as {
      results: { createdCount: number; syncedCount: number; mismatchCount: number };
      bindings: Array<{ syncStatus: string; lastError: string | null }>;
    };
    expect(healedBody.results.createdCount).toBe(0);
    expect(healedBody.results.mismatchCount).toBe(0);
    expect(healedBody.results.syncedCount).toBe(1);
    expect(healedBody.bindings[0]?.syncStatus).toBe('none');
    expect(healedBody.bindings[0]?.lastError).toBeNull();
    expect(mock.events).toHaveLength(1);

    // 4. External event deleted -> external_deleted conflict, Study Buddy schedule preserved
    mock.events[0]!.deleted = true;
    const deletedRes = await calendarSyncPost(
      new Request('http://localhost:3000/api/workspace/planner/calendar-sync', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'sync_instance',
          instanceId: plan.id,
          calendarId: 'study-primary',
        }),
      }),
    );
    expect(deletedRes.status).toBe(200);
    const deletedBody = (await deletedRes.json()) as {
      results: { externalDeletedCount: number };
      bindings: Array<{ syncStatus: string }>;
    };
    expect(deletedBody.results.externalDeletedCount).toBe(1);
    expect(deletedBody.bindings[0]?.syncStatus).toBe('external_deleted');

    const finalPlan = await getPersonalPlanInstance(plan.id, 'user-1');
    expect(finalPlan.items).toHaveLength(2);
    expect(finalPlan.items[0]?.title).toBe('Carnot Cycle Derivation');
  });

  it('enforces Error Notebook toggle cycles, cross-user 404 on propose_revision, proposal replay idempotency, and conflicting decision 400 denial', async () => {
    const user1Plan = await createPersonalPlanInstance({
      ownerUserId: 'user-1',
      title: 'Organic Synthesis Sprint',
      objective: 'Reaction mechanisms & stereochemistry',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      items: [
        {
          id: 'org-1',
          itemId: 'org-1',
          title: 'SN1 vs SN2 Stereochemistry',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });
    const user2Plan = await createPersonalPlanInstance({
      ownerUserId: 'user-2',
      title: 'User 2 Plan',
      objective: 'Isolated',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      items: [],
    });

    const createdRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'create',
          topicTag: 'SN2 Inversion',
          category: 'conceptual',
          promptSummary: 'Forgot backside attack inversion check',
          takeaway: 'Check chiral centre inversion before naming product',
          nextReviewDate: '2026-12-06',
        }),
      }),
    );
    expect(createdRes.status).toBe(201);
    const { entry } = (await createdRes.json()) as {
      entry: { id: string; resolved: boolean };
    };

    // Toggle resolved -> true -> false
    const resolveRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'toggle_resolved',
          entryId: entry.id,
          resolved: true,
        }),
      }),
    );
    expect(resolveRes.status).toBe(200);
    expect(
      ((await resolveRes.json()) as { entry: { resolved: boolean } }).entry
        .resolved,
    ).toBe(true);

    const reopenRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'toggle_resolved',
          entryId: entry.id,
          resolved: false,
        }),
      }),
    );
    expect(reopenRes.status).toBe(200);
    expect(
      ((await reopenRes.json()) as { entry: { resolved: boolean } }).entry
        .resolved,
    ).toBe(false);

    // Cross-user instanceId in propose_revision -> non-leaking 404
    const crossUserProposeRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'propose_revision',
          entryId: entry.id,
          instanceId: user2Plan.id,
        }),
      }),
    );
    expect(crossUserProposeRes.status).toBe(404);

    // Valid propose_revision -> pending -> accept -> replay accept (idempotent) -> conflicting reject (400)
    const proposeRes = await errorNotebookPost(
      new Request('http://localhost:3000/api/workspace/planner/error-notebook', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'propose_revision',
          entryId: entry.id,
          instanceId: user1Plan.id,
          kind: 'spaced_revision',
          durationMinutes: 30,
        }),
      }),
    );
    expect(proposeRes.status).toBe(200);
    const { proposal } = (await proposeRes.json()) as {
      proposal: { id: string; status: string };
    };

    const acceptRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: proposal.id,
          decision: 'accept',
        }),
      }),
    );
    expect(acceptRes.status).toBe(200);
    expect(
      ((await acceptRes.json()) as { instance: { items: unknown[] } | null })
        .instance?.items,
    ).toHaveLength(2);

    // Idempotent replay of same decision returns 200 without duplicating schedule item
    const replayAcceptRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: proposal.id,
          decision: 'accept',
        }),
      }),
    );
    expect(replayAcceptRes.status).toBe(200);
    expect(
      ((await replayAcceptRes.json()) as { instance: unknown }).instance,
    ).toBeNull();
    expect((await getPersonalPlanInstance(user1Plan.id, 'user-1')).items).toHaveLength(2);

    // Conflicting decision after acceptance fails closed with 400
    const conflictRejectRes = await proposalsPost(
      new Request('http://localhost:3000/api/workspace/planner/proposals', {
        method: 'POST',
        headers: authJsonHeaders('cookie-user-1'),
        body: JSON.stringify({
          action: 'review',
          proposalId: proposal.id,
          decision: 'reject',
        }),
      }),
    );
    expect(conflictRejectRes.status).toBe(400);
    expect(conflictRejectRes.headers.get('cache-control')).toBe('no-store');
  });

  it('formats all sync statuses, error categories, and proposal kinds cleanly and renders SSR conflict & empty states without #hex leaks', () => {
    expect(formatCalendarSyncStatusLabel('none')).toBe('Synced');
    expect(formatCalendarSyncStatusLabel('duplicate_detected')).toBe(
      'Duplicate linked',
    );
    expect(formatCalendarSyncStatusLabel('time_or_title_mismatch')).toBe(
      'Time/title mismatch',
    );
    expect(formatCalendarSyncStatusLabel('external_deleted')).toBe(
      'Deleted externally',
    );

    expect(formatErrorCategoryLabel('time_management')).toBe('Time management');
    expect(formatProposalKindLabel('weak_topic_recovery')).toBe(
      'Weak-topic recovery',
    );
    expect(formatProposalKindLabel('workload_balance')).toBe(
      'Workload balance',
    );

    const html = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: true,
          todayDate: '2026-12-01',
          calendarProviderConfigured: true,
          initialPlans: [],
          initialInstances: [
            {
              id: 'pplan-p7-03',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              sourcePlanId: null,
              sourceVersionNumber: null,
              pendingSourceUpdate: null,
              title: 'Phase 7 Resilience Check',
              objective: 'Conflict & proposal states',
              startDate: '2026-12-01',
              endDate: '2026-12-10',
              masteryPercent: 55,
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              items: [],
            },
          ],
          initialCalendarBindings: [
            {
              id: 'bind-del',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              provider: 'google_calendar',
              internalItemId: 'item-del',
              externalEventId: 'gcal-evt-del',
              externalCalendarId: 'primary',
              lastSyncedAt: '2026-12-01T10:00:00.000Z',
              syncStatus: 'external_deleted',
              lastError: 'External event deleted upstream; internal item kept.',
            },
            {
              id: 'bind-dup',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              provider: 'google_calendar',
              internalItemId: 'item-dup',
              externalEventId: 'gcal-evt-dup',
              externalCalendarId: 'primary',
              lastSyncedAt: '2026-12-01T10:05:00.000Z',
              syncStatus: 'duplicate_detected',
              lastError: 'Linked existing external event without duplicating.',
            },
          ],
          initialErrorEntries: [],
          initialProposals: [],
        }),
      ),
    );

    expect(html).toContain('Google Calendar Adapter Configured');
    expect(html).toContain('Deleted externally');
    expect(html).toContain('Duplicate linked');
    expect(html).toContain('No adaptive proposals yet.');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});


