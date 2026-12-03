import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  grantEntitlementIdempotent,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { FirestorePlannerRepository } from '@/server/learning-planner/firestore-planner-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  LearningPlannerService,
  adoptStudyPlan,
  applySourcePlanUpdate,
  computeProgressCoveragePercent,
  createPersonalPlanInstance,
  createStudyPlanSource,
  getPersonalPlanInstance,
  getStudyPlanSource,
  listPersonalPlanInstances,
  publishNewSourceVersion,
  recordScheduleProgress,
  setPlannerRepositoryForTesting,
  upsertScheduleItem,
} from '@/server/learning-planner/planner-service';
import {
  LearningPlannerRepositoryError,
  type ScheduleActivityItem,
} from '@/server/learning-planner/types';

describe('Study Buddy Learning Planner (SBLP) Core Contracts & Service (P6-01)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  const envSnapshot = {
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  };

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    setPlannerRepositoryForTesting(plannerRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setPlannerRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);

    if (envSnapshot.FIREBASE_PROJECT_ID === undefined) {
      delete process.env.FIREBASE_PROJECT_ID;
    } else {
      process.env.FIREBASE_PROJECT_ID = envSnapshot.FIREBASE_PROJECT_ID;
    }
    if (envSnapshot.FIREBASE_CLIENT_EMAIL === undefined) {
      delete process.env.FIREBASE_CLIENT_EMAIL;
    } else {
      process.env.FIREBASE_CLIENT_EMAIL = envSnapshot.FIREBASE_CLIENT_EMAIL;
    }
    if (envSnapshot.FIREBASE_PRIVATE_KEY === undefined) {
      delete process.env.FIREBASE_PRIVATE_KEY;
    } else {
      process.env.FIREBASE_PRIVATE_KEY = envSnapshot.FIREBASE_PRIVATE_KEY;
    }
  });

  it('adopts a source plan into a personal derived instance without mutating the source on personal edits', async () => {
    const source = await createStudyPlanSource({
      id: 'plan-dsa-sprint',
      workspaceScope: 'public',
      ownerUserId: 'creator-ada',
      tenantId: null,
      title: 'Algorithms 30-Day Mastery Plan',
      description: 'Core data structures and graph algorithms',
      objective: 'Build fluency with core asymptotic and graph patterns',
      syllabusId: 'syl-cs-core',
      visibility: 'public_free',
      startDate: '2026-12-01',
      endDate: '2026-12-30',
      dailyTargetMinutes: 60,
      sourceItems: [
        {
          itemId: 'topic-1-hash',
          title: 'Hash Tables & Collision Resolution',
          syllabusId: 'syl-cs-core',
          subjectId: 'subj-cs-dsa',
          topicId: 'topic-hash-tables',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'none',
        },
        {
          itemId: 'topic-2-trees',
          title: 'Balanced Binary Trees',
          syllabusId: 'syl-cs-core',
          subjectId: 'subj-cs-dsa',
          topicId: 'topic-trees',
          scheduledDate: '2026-12-03',
          durationMinutes: 60,
          recurrence: 'weekly',
        },
      ],
    });

    const adopted = await adoptStudyPlan(source.id, 'learner-sam');

    expect(adopted.schemaVersion).toBe(1);
    expect(adopted.workspaceScope).toBe('personal');
    expect(adopted.ownerUserId).toBe('learner-sam');
    expect(adopted.sourcePlanId).toBe(source.id);
    expect(adopted.sourceVersionNumber).toBe(1);
    expect(adopted.pendingSourceUpdate).toBeNull();
    expect(adopted.masteryPercent).toBe(0);
    expect(adopted.items).toHaveLength(2);

    // Learner customizes dates, durations, and adds a personal revision activity
    const edited = await upsertScheduleItem(adopted.id, 'learner-sam', {
      itemId: 'topic-1-hash',
      title: 'Hash Tables Deep Dive (Extended)',
      syllabusId: 'syl-cs-core',
      topicId: 'topic-hash-tables',
      scheduledDate: '2026-12-05',
      durationMinutes: 90,
      recurrence: 'daily',
      notes: 'Add extra separate-chaining proofs',
    });

    await upsertScheduleItem(edited.id, 'learner-sam', {
      itemId: 'personal-rev-1',
      title: 'Weekend Personal Flashcards',
      scheduledDate: '2026-12-06',
      durationMinutes: 30,
      recurrence: 'weekly',
    });

    // Source plan remains strictly untouched
    const reloadedSource = await getStudyPlanSource(source.id);
    expect(reloadedSource).not.toBeNull();
    expect(reloadedSource?.versionNumber).toBe(1);
    expect(reloadedSource?.sourceItems).toHaveLength(2);
    expect(reloadedSource?.sourceItems?.[0]?.title).toBe(
      'Hash Tables & Collision Resolution',
    );
    expect(reloadedSource?.sourceItems?.[0]?.scheduledDate).toBe('2026-12-02');
    expect(reloadedSource?.sourceItems?.[0]?.durationMinutes).toBe(45);

    const auditEvents = await auditRepo.listRecent(10);
    expect(auditEvents.some((e) => e.eventType === 'planner.plan.adopted')).toBe(
      true,
    );
  });

  it('publishes source versions with pendingSourceUpdate without silent overwrites and supports accept_merge and reject', async () => {
    const source = await createStudyPlanSource({
      id: 'plan-polity-v1',
      workspaceScope: 'public',
      ownerUserId: 'author-1',
      title: 'Constitutional Foundations',
      objective: 'Cover fundamental rights and parliament modules',
      syllabusId: 'syl-polity',
      visibility: 'public_free',
      startDate: '2026-12-01',
      endDate: '2026-12-20',
      dailyTargetMinutes: 50,
      sourceItems: [
        {
          itemId: 'src-rights',
          title: 'Fundamental Rights Overview',
          topicId: 'topic-rights',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'none',
        },
        {
          itemId: 'src-dpsp',
          title: 'Directive Principles',
          topicId: 'topic-dpsp',
          scheduledDate: '2026-12-04',
          durationMinutes: 45,
          recurrence: 'none',
        },
      ],
    });

    const learnerA = await adoptStudyPlan(source.id, 'learner-a');
    const learnerB = await adoptStudyPlan(source.id, 'learner-b');

    // Learner A completes item 1 and customizes a personal session
    await recordScheduleProgress(learnerA.id, 'learner-a', 'src-rights', {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 55,
      confidenceScore: 78,
      notes: 'Completed with handwritten summary',
    });
    await upsertScheduleItem(learnerA.id, 'learner-a', {
      itemId: 'custom-case-law',
      title: 'Personal Case Law Notes',
      scheduledDate: '2026-12-07',
      durationMinutes: 40,
      recurrence: 'none',
    });

    // Learner B reschedules item 1
    await upsertScheduleItem(learnerB.id, 'learner-b', {
      itemId: 'src-rights',
      title: 'Fundamental Rights (Rescheduled)',
      scheduledDate: '2026-12-10',
      durationMinutes: 60,
      recurrence: 'none',
      status: 'rescheduled',
    });

    // Non-owner cannot publish new source version
    await expect(
      publishNewSourceVersion(source.id, 'learner-a', {
        changeSummary: 'Unauthorized hijack',
      }),
    ).rejects.toMatchObject({ code: 'PLAN_ACCESS_DENIED' });

    // Author publishes v2 updating src-rights, updating untouched src-dpsp, and adding src-judiciary
    const updatedSource = await publishNewSourceVersion(source.id, 'author-1', {
      changeSummary: 'Added Supreme Court & Judiciary module; updated DPSP reading',
      sourceItems: [
        {
          itemId: 'src-rights',
          title: 'Fundamental Rights (Author V2 Title Should Not Overwrite Completed)',
          topicId: 'topic-rights',
          scheduledDate: '2026-12-15',
          durationMinutes: 30,
          recurrence: 'none',
        },
        {
          itemId: 'src-dpsp',
          title: 'Directive Principles (Updated V2)',
          topicId: 'topic-dpsp',
          scheduledDate: '2026-12-05',
          durationMinutes: 55,
          recurrence: 'weekly',
        },
        {
          itemId: 'src-judiciary',
          title: 'Supreme Court & Judicial Review',
          topicId: 'topic-judiciary',
          scheduledDate: '2026-12-09',
          durationMinutes: 60,
          recurrence: 'none',
        },
      ],
    });
    expect(updatedSource.versionNumber).toBe(2);

    // Derived instances receive pendingSourceUpdate notification ONLY — schedules untouched!
    const preReviewA = await getPersonalPlanInstance(learnerA.id, 'learner-a');
    expect(preReviewA.sourceVersionNumber).toBe(1);
    expect(preReviewA.pendingSourceUpdate?.newVersionNumber).toBe(2);
    expect(preReviewA.pendingSourceUpdate?.changeSummary).toContain('Judiciary');
    expect(preReviewA.items).toHaveLength(3);
    expect(preReviewA.items.find((i) => i.itemId === 'src-rights')?.status).toBe(
      'completed',
    );
    expect(preReviewA.items.find((i) => i.itemId === 'src-dpsp')?.title).toBe(
      'Directive Principles',
    );

    // Learner A accepts merge: keeps completed src-rights & custom-case-law, updates untouched src-dpsp, adds src-judiciary
    const mergedA = await applySourcePlanUpdate(
      learnerA.id,
      'learner-a',
      'accept_merge',
    );
    expect(mergedA.pendingSourceUpdate).toBeNull();
    expect(mergedA.sourceVersionNumber).toBe(2);
    expect(mergedA.items).toHaveLength(4);

    const rightsA = mergedA.items.find((i) => i.itemId === 'src-rights');
    expect(rightsA?.status).toBe('completed');
    expect(rightsA?.title).toBe('Fundamental Rights Overview');
    expect(rightsA?.actualMinutesSpent).toBe(55);
    expect(rightsA?.confidenceScore).toBe(78);

    const dpspA = mergedA.items.find((i) => i.itemId === 'src-dpsp');
    expect(dpspA?.title).toBe('Directive Principles (Updated V2)');
    expect(dpspA?.durationMinutes).toBe(55);

    const judiciaryA = mergedA.items.find((i) => i.itemId === 'src-judiciary');
    expect(judiciaryA?.status).toBe('not_started');

    expect(
      mergedA.items.find((i) => i.itemId === 'custom-case-law')?.title,
    ).toBe('Personal Case Law Notes');

    // Learner B rejects update: pendingSourceUpdate cleared, schedule & v1 preserved
    const rejectedB = await applySourcePlanUpdate(
      learnerB.id,
      'learner-b',
      'reject',
    );
    expect(rejectedB.pendingSourceUpdate).toBeNull();
    expect(rejectedB.sourceVersionNumber).toBe(1);
    expect(rejectedB.items).toHaveLength(2);
    expect(rejectedB.items.find((i) => i.itemId === 'src-rights')?.title).toBe(
      'Fundamental Rights (Rescheduled)',
    );
    expect(rejectedB.items.find((i) => i.itemId === 'src-judiciary')).toBeUndefined();
  });

  it('computes computeProgressCoveragePercent across all ScheduleItemStatus values distinctly from masteryPercent', async () => {
    const allStatusItems: ScheduleActivityItem[] = [
      {
        id: 'i1',
        itemId: 'i1',
        title: 'Completed item',
        scheduledDate: '2026-12-01',
        durationMinutes: 60,
        recurrence: 'none',
        status: 'completed',
        completionPercent: 100,
        actualMinutesSpent: 55,
        confidenceScore: 90,
      },
      {
        id: 'i2',
        itemId: 'i2',
        title: 'Partially completed item',
        scheduledDate: '2026-12-02',
        durationMinutes: 60,
        recurrence: 'none',
        status: 'partially_completed',
        completionPercent: 50,
        actualMinutesSpent: 30,
        confidenceScore: 55,
      },
      {
        id: 'i3',
        itemId: 'i3',
        title: 'In progress item',
        scheduledDate: '2026-12-03',
        durationMinutes: 60,
        recurrence: 'none',
        status: 'in_progress',
        completionPercent: 25,
        actualMinutesSpent: 15,
        confidenceScore: 40,
      },
      {
        id: 'i4',
        itemId: 'i4',
        title: 'Not started item',
        scheduledDate: '2026-12-04',
        durationMinutes: 60,
        recurrence: 'none',
        status: 'not_started',
        completionPercent: 0,
        actualMinutesSpent: 0,
        confidenceScore: null,
      },
      {
        id: 'i5',
        itemId: 'i5',
        title: 'Skipped item',
        scheduledDate: '2026-12-05',
        durationMinutes: 60,
        recurrence: 'none',
        status: 'skipped',
        completionPercent: 100, // Even if stale percent existed, skipped contributes 0 coverage
        actualMinutesSpent: 0,
        confidenceScore: null,
      },
      {
        id: 'i6',
        itemId: 'i6',
        title: 'Rescheduled item',
        scheduledDate: '2026-12-08',
        durationMinutes: 60,
        recurrence: 'custom',
        status: 'rescheduled',
        completionPercent: 0,
        actualMinutesSpent: 0,
        confidenceScore: null,
      },
    ];

    expect(computeProgressCoveragePercent([])).toBe(0);
    // Weighted average across 6 equal-duration items: (100 + 50 + 25 + 0 + 0 + 0) / 6 = 29.16 -> 29
    expect(computeProgressCoveragePercent(allStatusItems)).toBe(29);

    // Completing all schedule activities yields 100% schedule coverage without auto-inflating masteryPercent
    const manualPlan = await createPersonalPlanInstance({
      ownerUserId: 'learner-solo',
      title: 'Personal Physics Prep',
      objective: 'Mechanics & Electromagnetism',
      startDate: '2026-12-01',
      endDate: '2026-12-14',
      items: [
        {
          id: 'phy-1',
          itemId: 'phy-kinematics',
          title: 'Kinematics Problems',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
          recurrence: 'daily',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
      masteryPercent: 20,
    });

    const completedResult = await recordScheduleProgress(
      manualPlan.id,
      'learner-solo',
      'phy-kinematics',
      {
        status: 'completed',
        actualMinutesSpent: 50,
        confidenceScore: 60,
      },
    );
    expect(completedResult.progressCoveragePercent).toBe(100);
    expect(completedResult.instance.masteryPercent).toBe(20);

    // Updating measured mastery separately updates masteryPercent cleanly
    const assessedResult = await LearningPlannerService.recordScheduleProgress(
      manualPlan.id,
      'learner-solo',
      'phy-kinematics',
      {
        status: 'completed',
        masteryPercent: 72,
      },
    );
    expect(assessedResult.progressCoveragePercent).toBe(100);
    expect(assessedResult.instance.masteryPercent).toBe(72);
  });

  it('enforces cross-user owner isolation, visibility/entitlement checks, and input validation', async () => {
    const privateSource = await createStudyPlanSource({
      id: 'plan-private',
      workspaceScope: 'personal',
      ownerUserId: 'owner-u1',
      title: 'Private Prep Plan',
      objective: 'Private exam prep',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      dailyTargetMinutes: 30,
    });

    await expect(adoptStudyPlan(privateSource.id, 'other-u2')).rejects.toMatchObject({
      code: 'PLAN_ACCESS_DENIED',
    });

    const paidSource = await createStudyPlanSource({
      id: 'plan-paid',
      workspaceScope: 'public',
      ownerUserId: 'creator-u1',
      title: 'Paid Test Series Study Plan',
      objective: 'Structured paid preparation',
      visibility: 'public_paid',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      dailyTargetMinutes: 60,
    });

    await expect(adoptStudyPlan(paidSource.id, 'learner-u2')).rejects.toMatchObject({
      code: 'PLAN_ACCESS_DENIED',
    });

    // Granting central study_plan entitlement unlocks adoption (ADR-0009)
    await grantEntitlementIdempotent({
      principalUserId: 'learner-u2',
      resourceType: 'study_plan',
      resourceId: paidSource.id,
      grantSource: 'purchase',
      grantedBy: 'commerce-system',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-30T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'grant-paid-plan-u2',
    });

    const adoptedPaid = await adoptStudyPlan(paidSource.id, 'learner-u2');
    expect(adoptedPaid.ownerUserId).toBe('learner-u2');

    // Cross-user access/mutation attempts fail closed
    await expect(
      getPersonalPlanInstance(adoptedPaid.id, 'attacker-u3'),
    ).rejects.toMatchObject({ code: 'PLAN_ACCESS_DENIED' });

    await expect(
      upsertScheduleItem(adoptedPaid.id, 'attacker-u3', {
        itemId: 'evil-item',
        title: 'Injected item',
        scheduledDate: '2026-12-02',
        durationMinutes: 15,
      }),
    ).rejects.toMatchObject({ code: 'PLAN_ACCESS_DENIED' });

    await expect(
      recordScheduleProgress(adoptedPaid.id, 'attacker-u3', 'missing', {
        status: 'completed',
      }),
    ).rejects.toMatchObject({ code: 'PLAN_ACCESS_DENIED' });

    const ownerInstances = await listPersonalPlanInstances('learner-u2');
    expect(ownerInstances.map((i) => i.id)).toEqual([adoptedPaid.id]);
    const otherInstances = await listPersonalPlanInstances('attacker-u3');
    expect(otherInstances).toEqual([]);

    // Invalid date range & path traversal identifiers fail cleanly
    await expect(
      createStudyPlanSource({
        ownerUserId: 'owner-u1',
        title: 'Bad dates',
        objective: 'Invalid range',
        startDate: '2026-12-10',
        endDate: '2026-12-01',
        dailyTargetMinutes: 45,
      }),
    ).rejects.toBeInstanceOf(LearningPlannerRepositoryError);

    await expect(
      getPersonalPlanInstance('bad/path/id', 'learner-u2'),
    ).rejects.toMatchObject({ code: 'INVALID_PLANNER_INPUT' });
  });

  it('fails closed in FirestorePlannerRepository when Firebase Admin is unconfigured', async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    const firestoreRepo = new FirestorePlannerRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);

    await expect(
      firestoreRepo.getStudyPlanSourceById('plan-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.listStudyPlanSources({ ownerUserId: 'user-1' }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.createStudyPlanSource({
        ownerUserId: 'user-1',
        title: 'Plan',
        objective: 'Objective',
        startDate: '2026-12-01',
        endDate: '2026-12-15',
        dailyTargetMinutes: 30,
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.getPersonalPlanInstanceById('pplan-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.listPersonalPlanInstancesByOwner('user-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.listPersonalPlanInstancesBySourcePlan('plan-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.deletePersonalPlanInstance('pplan-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GET as plannerPlansGet,
  POST as plannerPlansPost,
} from '@/app/api/workspace/planner/plans/route';
import {
  GET as plannerInstancesGet,
  POST as plannerInstancesPost,
} from '@/app/api/workspace/planner/instances/route';
import { POST as plannerSchedulePost } from '@/app/api/workspace/planner/schedule/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { LearningPlannerView } from '@/components/workspace/LearningPlannerView';
import {
  buildPlannerReminders,
  computeClientCoveragePercent,
  formatRecurrenceLabel,
} from '@/components/workspace/plannerClientTypes';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createPlannerSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-planner-session-adapter',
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

describe('Learning Planner API Routes & UI Integration (P6-02)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  const envSnapshot = {
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  };

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    setPlannerRepositoryForTesting(plannerRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setSessionServiceForTesting(createSessionService(createPlannerSessionAdapter()));
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setPlannerRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);

    if (envSnapshot.FIREBASE_PROJECT_ID === undefined) {
      delete process.env.FIREBASE_PROJECT_ID;
    } else {
      process.env.FIREBASE_PROJECT_ID = envSnapshot.FIREBASE_PROJECT_ID;
    }
    if (envSnapshot.FIREBASE_CLIENT_EMAIL === undefined) {
      delete process.env.FIREBASE_CLIENT_EMAIL;
    } else {
      process.env.FIREBASE_CLIENT_EMAIL = envSnapshot.FIREBASE_CLIENT_EMAIL;
    }
    if (envSnapshot.FIREBASE_PRIVATE_KEY === undefined) {
      delete process.env.FIREBASE_PRIVATE_KEY;
    } else {
      process.env.FIREBASE_PRIVATE_KEY = envSnapshot.FIREBASE_PRIVATE_KEY;
    }
  });

  it('enforces auth (401), CSRF/origin (403), validation (400), non-leaking 404, 503 fail-closed, and no-store across planner endpoints', async () => {
    // 1. Unauthenticated -> 401
    const unauthPlansGet = await plannerPlansGet(
      new Request('http://localhost:3000/api/workspace/planner/plans'),
    );
    expect(unauthPlansGet.status).toBe(401);
    expect(unauthPlansGet.headers.get('cache-control')).toBe('no-store');

    const unauthInstancesGet = await plannerInstancesGet(
      new Request('http://localhost:3000/api/workspace/planner/instances'),
    );
    expect(unauthInstancesGet.status).toBe(401);

    const unauthSchedulePost = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        body: '{}',
      }),
    );
    expect(unauthSchedulePost.status).toBe(401);

    // 2. Missing CSRF / bad origin -> 403
    const noCsrfPlanPost = await plannerPlansPost(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ action: 'adopt', planId: 'plan-1' }),
      }),
    );
    expect(noCsrfPlanPost.status).toBe(403);
    expect(noCsrfPlanPost.headers.get('cache-control')).toBe('no-store');

    const badOriginInstancesPost = await plannerInstancesPost(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId: 'inst-1',
          decision: 'accept_merge',
        }),
      }),
    );
    expect(badOriginInstancesPost.status).toBe(403);

    // 3. Validation error -> 400
    const badSchedulePost = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'upsert_item',
          instanceId: 'inst-1',
          itemId: 'item-1',
          title: '',
          scheduledDate: '2026-12-01',
          durationMinutes: 0,
        }),
      }),
    );
    expect(badSchedulePost.status).toBe(400);
    expect(badSchedulePost.headers.get('cache-control')).toBe('no-store');

    // 4. Create source plan -> 201
    const createSourceRes = await plannerPlansPost(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'create_source',
          title: 'Calculus Intensive Plan',
          objective: 'Master integration techniques and series convergence',
          visibility: 'public_free',
          startDate: '2026-12-01',
          endDate: '2026-12-20',
          dailyTargetMinutes: 60,
          sourceItems: [
            {
              itemId: 'calc-1',
              title: 'Integration by Parts',
              scheduledDate: '2026-12-01',
              durationMinutes: 60,
              recurrence: 'none',
            },
          ],
        }),
      }),
    );
    expect(createSourceRes.status).toBe(201);
    expect(createSourceRes.headers.get('cache-control')).toBe('no-store');
    const createdSourceBody = (await createSourceRes.json()) as {
      plan: { id: string; title: string; versionNumber: number };
    };
    expect(createdSourceBody.plan.title).toBe('Calculus Intensive Plan');
    expect(createdSourceBody.plan.versionNumber).toBe(1);

    // 5. Adopt source plan by user-2 -> 201
    const adoptRes = await plannerPlansPost(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'adopt',
          planId: createdSourceBody.plan.id,
        }),
      }),
    );
    expect(adoptRes.status).toBe(201);
    const adoptedBody = (await adoptRes.json()) as {
      instance: { id: string; ownerUserId: string; items: unknown[] };
    };
    expect(adoptedBody.instance.ownerUserId).toBe('user-2');
    expect(adoptedBody.instance.items).toHaveLength(1);

    // 6. Cross-user mutations fail closed with 404 (non-leaking)
    const crossUserSchedule = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedBody.instance.id,
          itemId: 'calc-1',
          status: 'completed',
        }),
      }),
    );
    expect(crossUserSchedule.status).toBe(404);

    const unknownItemRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedBody.instance.id,
          itemId: 'does-not-exist',
          status: 'completed',
        }),
      }),
    );
    expect(unknownItemRes.status).toBe(404);

    // 7. User-2 upserts schedule item & records progress -> 200 with coveragePercent separate from masteryPercent
    const upsertRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'upsert_item',
          instanceId: adoptedBody.instance.id,
          itemId: 'calc-personal-2',
          title: 'Taylor Series Practice',
          scheduledDate: '2026-12-03',
          durationMinutes: 60,
          recurrence: 'weekly',
        }),
      }),
    );
    expect(upsertRes.status).toBe(200);
    const upsertBody = (await upsertRes.json()) as {
      instance: { items: unknown[]; masteryPercent: number };
      coveragePercent: number;
    };
    expect(upsertBody.instance.items).toHaveLength(2);
    expect(upsertBody.coveragePercent).toBe(0);

    const progressRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedBody.instance.id,
          itemId: 'calc-1',
          status: 'completed',
          actualMinutesSpent: 55,
          confidenceScore: 80,
        }),
      }),
    );
    expect(progressRes.status).toBe(200);
    expect(progressRes.headers.get('cache-control')).toBe('no-store');
    const progressBody = (await progressRes.json()) as {
      instance: { masteryPercent: number };
      coveragePercent: number;
    };
    expect(progressBody.coveragePercent).toBe(50);
    expect(progressBody.instance.masteryPercent).toBe(0);

    // 8. Owner publishes v2 -> user-2 instance receives pendingSourceUpdate -> resolve_update accept_merge
    const publishV2Res = await plannerPlansPost(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'publish_version',
          planId: createdSourceBody.plan.id,
          changeSummary: 'Added Improper Integrals session',
          sourceItems: [
            {
              itemId: 'calc-1',
              title: 'Integration by Parts (V2)',
              scheduledDate: '2026-12-01',
              durationMinutes: 60,
              recurrence: 'none',
            },
            {
              itemId: 'calc-3',
              title: 'Improper Integrals',
              scheduledDate: '2026-12-04',
              durationMinutes: 45,
              recurrence: 'none',
            },
          ],
        }),
      }),
    );
    expect(publishV2Res.status).toBe(200);

    // Non-owner cannot publish source version -> 404
    const nonOwnerPublish = await plannerPlansPost(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'publish_version',
          planId: createdSourceBody.plan.id,
          changeSummary: 'Unauthorized update',
        }),
      }),
    );
    expect(nonOwnerPublish.status).toBe(404);

    const resolveUpdateRes = await plannerInstancesPost(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId: adoptedBody.instance.id,
          decision: 'accept_merge',
        }),
      }),
    );
    expect(resolveUpdateRes.status).toBe(200);
    const resolvedBody = (await resolveUpdateRes.json()) as {
      instance: {
        pendingSourceUpdate: unknown;
        sourceVersionNumber: number;
        items: Array<{ itemId: string; status: string }>;
      };
    };
    expect(resolvedBody.instance.pendingSourceUpdate).toBeNull();
    expect(resolvedBody.instance.sourceVersionNumber).toBe(2);
    expect(resolvedBody.instance.items.find((i) => i.itemId === 'calc-1')?.status).toBe(
      'completed',
    );
    expect(
      resolvedBody.instance.items.some((i) => i.itemId === 'calc-3'),
    ).toBe(true);

    // 9. GET routes return scoped data with no-store
    const getPlansRes = await plannerPlansGet(
      new Request('http://localhost:3000/api/workspace/planner/plans', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-2` },
      }),
    );
    expect(getPlansRes.status).toBe(200);
    expect(getPlansRes.headers.get('cache-control')).toBe('no-store');
    const getPlansBody = (await getPlansRes.json()) as {
      plans: unknown[];
      instances: unknown[];
    };
    expect(getPlansBody.plans.length).toBeGreaterThanOrEqual(1);
    expect(getPlansBody.instances).toHaveLength(1);

    const getInstancesRes = await plannerInstancesGet(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-2` },
      }),
    );
    expect(getInstancesRes.status).toBe(200);
    expect(getInstancesRes.headers.get('cache-control')).toBe('no-store');

    // 10. Fail-closed 503 when persistence unconfigured
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    const unconfiguredRepo = new FirestorePlannerRepository();
    setPlannerRepositoryForTesting(unconfiguredRepo);

    const unconfiguredGet = await plannerInstancesGet(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-2` },
      }),
    );
    expect(unconfiguredGet.status).toBe(503);
    expect(unconfiguredGet.headers.get('cache-control')).toBe('no-store');
  });

  it('wires /app/planner into buildLearnerWorkspaceNav and renders LearningPlannerView cleanly via SSR', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/planner',
    );
    const plannerItem = nav.find((item) => item.href === '/app/planner');
    expect(plannerItem).toBeDefined();
    expect(plannerItem?.label).toBe('Study Planner');
    expect(plannerItem?.shortLabel).toBe('PL');
    expect(plannerItem?.active).toBe(true);

    const reminders = buildPlannerReminders(
      [
        {
          id: 'pplan-1',
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: 'user-1',
          sourcePlanId: 'src-1',
          sourceVersionNumber: 1,
          pendingSourceUpdate: {
            newVersionNumber: 2,
            changeSummary: 'Added Electrochemistry lab worksheet',
            detectedAt: '2026-12-01T00:00:00.000Z',
          },
          title: 'Chemistry Sprint',
          objective: 'Finish Core Physical Chemistry',
          startDate: '2026-11-29',
          endDate: '2026-12-10',
          masteryPercent: 35,
          createdAt: '2026-11-29T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
          items: [
            {
              id: 'a1',
              itemId: 'i1',
              title: 'Thermodynamics Drill',
              scheduledDate: '2026-11-30',
              durationMinutes: 45,
              recurrence: 'none',
              status: 'not_started',
              completionPercent: 0,
              actualMinutesSpent: 0,
              confidenceScore: null,
            },
            {
              id: 'a2',
              itemId: 'i2',
              title: 'Chemical Kinetics Review',
              scheduledDate: '2026-12-01',
              durationMinutes: 45,
              recurrence: 'daily',
              status: 'completed',
              completionPercent: 100,
              actualMinutesSpent: 50,
              confidenceScore: 82,
            },
          ],
        },
      ],
      '2026-12-01',
    );
    expect(reminders.overdue).toHaveLength(1);
    expect(reminders.dueToday).toHaveLength(0);
    expect(computeClientCoveragePercent(reminders.overdue.map((r) => r.item))).toBe(
      0,
    );

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: true,
          todayDate: '2026-12-01',
          initialPlans: [
            {
              id: 'src-1',
              schemaVersion: 1,
              workspaceScope: 'public',
              ownerUserId: 'creator-1',
              tenantId: null,
              title: 'Chemistry Sprint Source',
              description: 'Source chemistry plan',
              objective: 'Physical Chemistry core',
              syllabusId: null,
              visibility: 'public_free',
              versionNumber: 2,
              changeSummary: 'Added Electrochemistry lab worksheet',
              startDate: '2026-11-29',
              endDate: '2026-12-10',
              dailyTargetMinutes: 45,
              createdAt: '2026-11-29T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
            },
          ],
          initialInstances: [
            {
              id: 'pplan-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              sourcePlanId: 'src-1',
              sourceVersionNumber: 1,
              pendingSourceUpdate: {
                newVersionNumber: 2,
                changeSummary: 'Added Electrochemistry lab worksheet',
                detectedAt: '2026-12-01T00:00:00.000Z',
              },
              title: 'Chemistry Sprint',
              objective: 'Finish Core Physical Chemistry',
              startDate: '2026-11-29',
              endDate: '2026-12-10',
              masteryPercent: 35,
              createdAt: '2026-11-29T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              items: [
                {
                  id: 'a1',
                  itemId: 'i1',
                  title: 'Thermodynamics Drill',
                  scheduledDate: '2026-11-30',
                  durationMinutes: 45,
                  recurrence: 'none',
                  status: 'not_started',
                  completionPercent: 0,
                  actualMinutesSpent: 0,
                  confidenceScore: null,
                },
                {
                  id: 'a2',
                  itemId: 'i2',
                  title: 'Chemical Kinetics Review',
                  scheduledDate: '2026-12-01',
                  durationMinutes: 45,
                  recurrence: 'daily',
                  status: 'completed',
                  completionPercent: 100,
                  actualMinutesSpent: 50,
                  confidenceScore: 82,
                },
              ],
            },
          ],
        }),
      ),
    );

    expect(populatedHtml).toContain('Study Planner &amp; Schedule');
    expect(populatedHtml).toContain('Internal Reminders &amp; Due Today');
    expect(populatedHtml).toContain('Schedule Coverage');
    expect(populatedHtml).toContain('Subject Mastery');
    expect(populatedHtml).toContain('50%');
    expect(populatedHtml).toContain('35%');
    expect(populatedHtml).toContain('Source Plan Update Available');
    expect(populatedHtml).toContain('Accept &amp; merge');
    expect(populatedHtml).toContain('Keep my schedule');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: true,
          todayDate: '2026-12-01',
          initialPlans: [],
          initialInstances: [],
        }),
      ),
    );
    expect(emptyHtml).toContain('No personal schedules yet');

    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: false,
          todayDate: '2026-12-01',
          initialPlans: null,
          initialInstances: null,
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Learning planner persistence is not configured',
    );

    // Ensure client modules remain free of #hex literals and @/server/ imports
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

describe('Learning Planner Resilience, Recurrence & Reminder Integration (P6-03)', () => {
  let plannerRepo: MemoryPlannerRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    plannerRepo = new MemoryPlannerRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    setPlannerRepositoryForTesting(plannerRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setSessionServiceForTesting(createSessionService(createPlannerSessionAdapter()));
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setPlannerRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('supports all 5 RecurrencePattern values, all 6 ScheduleItemStatus values, coverage-vs-mastery separation, and reminder bucketing', async () => {
    expect(formatRecurrenceLabel('none')).toBe('One-time');
    expect(formatRecurrenceLabel('daily')).toBe('Daily');
    expect(formatRecurrenceLabel('weekly')).toBe('Weekly');
    expect(formatRecurrenceLabel('monthly')).toBe('Monthly');
    expect(formatRecurrenceLabel('custom')).toBe('Custom cadence');

    const created = await createPersonalPlanInstance({
      ownerUserId: 'user-1',
      title: 'Recurrence & Status Matrix Plan',
      objective: 'Exercise every recurrence and schedule status',
      startDate: '2026-11-28',
      endDate: '2026-12-20',
      masteryPercent: 28,
      items: [
        {
          id: 'act-none',
          itemId: 'item-none',
          title: 'Diagnostic Baseline',
          scheduledDate: '2026-11-29',
          durationMinutes: 30,
          recurrence: 'none',
          status: 'not_started',
          completionPercent: 0,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
        {
          id: 'act-daily',
          itemId: 'item-daily',
          title: 'Daily Flashcards',
          scheduledDate: '2026-12-01',
          durationMinutes: 20,
          recurrence: 'daily',
          status: 'in_progress',
          completionPercent: 50,
          actualMinutesSpent: 10,
          confidenceScore: 70,
        },
        {
          id: 'act-weekly',
          itemId: 'item-weekly',
          title: 'Weekly Essay Drill',
          scheduledDate: '2026-12-05',
          durationMinutes: 60,
          recurrence: 'weekly',
          status: 'partially_completed',
          completionPercent: 40,
          actualMinutesSpent: 20,
          confidenceScore: 60,
        },
        {
          id: 'act-monthly',
          itemId: 'item-monthly',
          title: 'Monthly Mock Checkpoint',
          scheduledDate: '2026-12-12',
          durationMinutes: 90,
          recurrence: 'monthly',
          status: 'rescheduled',
          completionPercent: 25,
          actualMinutesSpent: 15,
          confidenceScore: 55,
        },
        {
          id: 'act-custom',
          itemId: 'item-custom',
          title: 'Custom Problem Set',
          scheduledDate: '2026-11-30',
          durationMinutes: 40,
          recurrence: 'custom',
          status: 'skipped',
          completionPercent: 90,
          actualMinutesSpent: 0,
          confidenceScore: null,
        },
      ],
    });

    // Upsert clamps completionPercent > 100 cleanly
    const updated = await upsertScheduleItem(created.id, 'user-1', {
      itemId: 'item-completed',
      title: 'Completed Warmup',
      scheduledDate: '2026-11-29',
      durationMinutes: 40,
      recurrence: 'daily',
      status: 'completed',
      completionPercent: 145,
    });
    expect(
      updated.items.find((i) => i.itemId === 'item-completed')?.completionPercent,
    ).toBe(100);

    // recordScheduleProgress rejects out-of-range completionPercent > 100 fail-closed
    await expect(
      recordScheduleProgress(created.id, 'user-1', 'item-weekly', {
        status: 'partially_completed',
        completionPercent: 135,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PLANNER_INPUT' });

    const progressed = await recordScheduleProgress(
      created.id,
      'user-1',
      'item-weekly',
      {
        status: 'partially_completed',
        completionPercent: 100,
        actualMinutesSpent: 42,
        confidenceScore: 84,
        notes: 'Finished Part A & B',
      },
    );

    expect(progressed.item.completionPercent).toBe(100);
    expect(progressed.item.actualMinutesSpent).toBe(42);
    expect(progressed.item.confidenceScore).toBe(84);

    // Weighted coverage across all 6 statuses:
    // not_started (0*30) + in_progress (50*20) + partially_completed (100*60) + rescheduled (25*90) + skipped (0*40) + completed (100*40)
    // totalWeight = 280; weightedSum = 13250 -> round(47.32) = 47
    expect(progressed.progressCoveragePercent).toBe(47);
    expect(computeProgressCoveragePercent(progressed.instance.items)).toBe(47);
    expect(progressed.instance.masteryPercent).toBe(28);
    expect(computeClientCoveragePercent(progressed.instance.items)).toBe(
      progressed.progressCoveragePercent,
    );

    const reminders = buildPlannerReminders(
      [
        {
          ...progressed.instance,
          schemaVersion: 1,
          workspaceScope: 'personal',
        },
      ],
      '2026-12-01',
    );
    // Completed and skipped items are excluded from pending reminders
    expect(reminders.overdue.map((r) => r.item.itemId)).toEqual(['item-none']);
    expect(reminders.dueToday.map((r) => r.item.itemId)).toEqual(['item-daily']);
    expect(reminders.upcoming.map((r) => r.item.itemId)).toEqual([
      'item-weekly',
      'item-monthly',
    ]);
  });

  it('validates /api/workspace/planner/schedule inputs (400), cross-user 404 isolation, and source update accept_merge/reject', async () => {
    const headersForUser = (cookieVal: string) => ({
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      'Content-Type': 'application/json',
      [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
      cookie: `${SESSION_COOKIE_NAME}=${cookieVal}`,
    });

    const sourcePlan = await createStudyPlanSource({
      ownerUserId: 'user-1',
      tenantId: null,
      workspaceScope: 'personal',
      title: 'Organic Chemistry Track',
      description: 'Core synthesis reactions',
      objective: 'Master mechanisms',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      dailyTargetMinutes: 50,
      sourceItems: [
        {
          itemId: 'src-item-1',
          title: 'Alkenes Addition Mechanisms',
          scheduledDate: '2026-12-01',
          durationMinutes: 45,
          recurrence: 'daily',
        },
      ],
    });

    const adoptedA = await adoptStudyPlan(sourcePlan.id, 'user-1');
    const adoptedB = await adoptStudyPlan(sourcePlan.id, 'user-1');

    // Customize first item on both instances so accept_merge & reject can prove edit preservation
    await recordScheduleProgress(adoptedA.id, 'user-1', 'src-item-1', {
      status: 'completed',
      completionPercent: 100,
      actualMinutesSpent: 48,
      confidenceScore: 91,
      notes: 'Learner custom notes A',
    });
    await recordScheduleProgress(adoptedB.id, 'user-1', 'src-item-1', {
      status: 'in_progress',
      completionPercent: 60,
      actualMinutesSpent: 30,
      confidenceScore: 72,
      notes: 'Learner custom notes B',
    });

    // Negative actualMinutesSpent -> 400
    const negativeMinRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: headersForUser('cookie-user-1'),
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedA.id,
          itemId: 'src-item-1',
          status: 'in_progress',
          actualMinutesSpent: -10,
        }),
      }),
    );
    expect(negativeMinRes.status).toBe(400);
    expect(negativeMinRes.headers.get('cache-control')).toBe('no-store');

    // Out-of-range confidenceScore -> 400
    const badConfidenceRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: headersForUser('cookie-user-1'),
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedA.id,
          itemId: 'src-item-1',
          status: 'in_progress',
          confidenceScore: 150,
        }),
      }),
    );
    expect(badConfidenceRes.status).toBe(400);

    // Invalid status enum -> 400
    const badStatusRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: headersForUser('cookie-user-1'),
        body: JSON.stringify({
          action: 'record_progress',
          instanceId: adoptedA.id,
          itemId: 'src-item-1',
          status: 'abandoned_status',
        }),
      }),
    );
    expect(badStatusRes.status).toBe(400);

    // Cross-user non-leaking 404 on schedule & instances resolve_update
    const crossUserScheduleRes = await plannerSchedulePost(
      new Request('http://localhost:3000/api/workspace/planner/schedule', {
        method: 'POST',
        headers: headersForUser('cookie-user-2'),
        body: JSON.stringify({
          action: 'upsert_item',
          instanceId: adoptedA.id,
          itemId: 'hacked-item',
          title: 'Unauthorized edit',
          scheduledDate: '2026-12-03',
          durationMinutes: 20,
          recurrence: 'none',
        }),
      }),
    );
    expect(crossUserScheduleRes.status).toBe(404);
    expect(crossUserScheduleRes.headers.get('cache-control')).toBe('no-store');

    // Publish source v2 so pendingSourceUpdate is attached to both adoptedA and adoptedB
    await publishNewSourceVersion(sourcePlan.id, 'user-1', {
      changeSummary: 'Added Aldol Condensation worksheet',
      sourceItems: [
        ...(sourcePlan.sourceItems ?? []),
        {
          itemId: 'src-item-2',
          title: 'Aldol Condensation Practice',
          scheduledDate: '2026-12-04',
          durationMinutes: 40,
          recurrence: 'weekly',
        },
      ],
    });

    const crossUserResolveRes = await plannerInstancesPost(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        method: 'POST',
        headers: headersForUser('cookie-user-2'),
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId: adoptedA.id,
          decision: 'accept_merge',
        }),
      }),
    );
    expect(crossUserResolveRes.status).toBe(404);

    // accept_merge merges src-item-2 while keeping learner completed progress & notes on src-item-1
    const acceptMergeRes = await plannerInstancesPost(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        method: 'POST',
        headers: headersForUser('cookie-user-1'),
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId: adoptedA.id,
          decision: 'accept_merge',
        }),
      }),
    );
    expect(acceptMergeRes.status).toBe(200);
    expect(acceptMergeRes.headers.get('cache-control')).toBe('no-store');
    const acceptBody = (await acceptMergeRes.json()) as {
      instance: {
        sourceVersionNumber: number | null;
        pendingSourceUpdate: unknown;
        items: ScheduleActivityItem[];
      };
    };
    expect(acceptBody.instance.sourceVersionNumber).toBe(2);
    expect(acceptBody.instance.pendingSourceUpdate).toBeNull();
    expect(acceptBody.instance.items.map((i) => i.itemId)).toEqual([
      'src-item-1',
      'src-item-2',
    ]);
    const preservedA = acceptBody.instance.items.find(
      (i) => i.itemId === 'src-item-1',
    );
    expect(preservedA?.status).toBe('completed');
    expect(preservedA?.actualMinutesSpent).toBe(48);
    expect(preservedA?.notes).toBe('Learner custom notes A');

    // reject dismisses pending update cleanly without adding src-item-2 or altering src-item-1
    const rejectRes = await plannerInstancesPost(
      new Request('http://localhost:3000/api/workspace/planner/instances', {
        method: 'POST',
        headers: headersForUser('cookie-user-1'),
        body: JSON.stringify({
          action: 'resolve_update',
          instanceId: adoptedB.id,
          decision: 'reject',
        }),
      }),
    );
    expect(rejectRes.status).toBe(200);
    const rejectBody = (await rejectRes.json()) as {
      instance: {
        sourceVersionNumber: number | null;
        pendingSourceUpdate: unknown;
        items: ScheduleActivityItem[];
      };
    };
    expect(rejectBody.instance.sourceVersionNumber).toBe(1);
    expect(rejectBody.instance.pendingSourceUpdate).toBeNull();
    expect(rejectBody.instance.items.map((i) => i.itemId)).toEqual([
      'src-item-1',
    ]);
    expect(rejectBody.instance.items[0]?.notes).toBe('Learner custom notes B');
  });

  it('renders recurrence labels, quick reminder status selectors, and non-destructive loadError alert banner in LearningPlannerView SSR', () => {
    const htmlWithBanner = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(LearningPlannerView, {
          persistenceConfigured: true,
          todayDate: '2026-12-01',
          initialError: 'Temporary sync timeout while refreshing plans.',
          initialPlans: [],
          initialInstances: [
            {
              id: 'pplan-resilience',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              sourcePlanId: null,
              sourceVersionNumber: null,
              pendingSourceUpdate: null,
              title: 'Resilience Test Plan',
              objective: 'Check reminders and alert banner',
              startDate: '2026-11-30',
              endDate: '2026-12-14',
              masteryPercent: 40,
              createdAt: '2026-11-30T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              items: [
                {
                  id: 'r1',
                  itemId: 'i-overdue',
                  title: 'Overdue Weekly Problem Set',
                  scheduledDate: '2026-11-30',
                  durationMinutes: 45,
                  recurrence: 'weekly',
                  status: 'not_started',
                  completionPercent: 0,
                  actualMinutesSpent: 0,
                  confidenceScore: null,
                },
                {
                  id: 'r2',
                  itemId: 'i-today',
                  title: 'Due Today Custom Drills',
                  scheduledDate: '2026-12-01',
                  durationMinutes: 30,
                  recurrence: 'custom',
                  status: 'in_progress',
                  completionPercent: 50,
                  actualMinutesSpent: 15,
                  confidenceScore: 70,
                },
                {
                  id: 'r3',
                  itemId: 'i-upcoming',
                  title: 'Upcoming Monthly Mock',
                  scheduledDate: '2026-12-05',
                  durationMinutes: 60,
                  recurrence: 'monthly',
                  status: 'rescheduled',
                  completionPercent: 20,
                  actualMinutesSpent: 10,
                  confidenceScore: 65,
                },
              ],
            },
          ],
        }),
      ),
    );

    expect(htmlWithBanner).toContain(
      'Temporary sync timeout while refreshing plans.',
    );
    expect(htmlWithBanner).toContain('Retry refresh');
    expect(htmlWithBanner).toContain('Weekly');
    expect(htmlWithBanner).toContain('Custom cadence');
    expect(htmlWithBanner).toContain('Monthly');
    expect(htmlWithBanner).toContain(
      'aria-label="Quick status for Overdue Weekly Problem Set"',
    );
    expect(htmlWithBanner).toContain(
      'aria-label="Quick status for Due Today Custom Drills"',
    );
    expect(htmlWithBanner).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});


