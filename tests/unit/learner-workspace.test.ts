import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));
import {
  DELETE as bookmarksDelete,
  GET as bookmarksGet,
  POST as bookmarksPost,
} from '@/app/api/workspace/learner/bookmarks/route';
import { GET as dashboardGet } from '@/app/api/workspace/learner/dashboard/route';
import { POST as focusPost } from '@/app/api/workspace/learner/focus/route';
import {
  DELETE as goalsDelete,
  GET as goalsGet,
  PATCH as goalsPatch,
  POST as goalsPost,
} from '@/app/api/workspace/learner/goals/route';
import { GET as historyGet } from '@/app/api/workspace/learner/history/route';
import {
  DELETE as notesDelete,
  GET as notesGet,
  POST as notesPost,
} from '@/app/api/workspace/learner/notes/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { LearnerBookmarksView } from '@/components/workspace/LearnerBookmarksView';
import { LearnerDashboardView } from '@/components/workspace/LearnerDashboardView';
import { LearnerGoalsView } from '@/components/workspace/LearnerGoalsView';
import { LearnerHistoryView } from '@/components/workspace/LearnerHistoryView';
import { LearnerNotesView } from '@/components/workspace/LearnerNotesView';
import {
  buildUserAccessSnapshot,
  setAccessRepositoryForTesting,
} from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { FirestoreLearnerWorkspaceRepository } from '@/server/learner-workspace/firestore-learner-workspace-repository';
import {
  createLearnerBookmark,
  createLearnerGoal,
  deleteLearnerBookmark,
  deleteLearnerGoal,
  deleteLearnerNote,
  loadLearnerBookmarks,
  loadLearnerDashboard,
  loadLearnerGoals,
  loadLearnerNotes,
  loadLearnerPracticeHistory,
  saveLearnerNote,
  setLearnerWorkspaceRepositoryForTesting,
  toggleLearnerFocusItem,
  updateLearnerGoal,
} from '@/server/learner-workspace/learner-workspace-service';
import { MemoryLearnerWorkspaceRepository } from '@/server/learner-workspace/memory-learner-workspace-repository';
import {
  LearnerWorkspaceError,
  LearnerWorkspaceRepositoryError,
  type PersonalNote,
} from '@/server/learner-workspace/types';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-learner-session-adapter',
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

afterEach(() => {
  setSessionServiceForTesting(null);
  setAccessRepositoryForTesting(null);
  setLearnerWorkspaceRepositoryForTesting(null);
});

describe('Personal learner workspace repository & service (src/server/learner-workspace/*)', () => {
  it('enforces strict ownerUserId and workspaceScope: personal isolation across users', async () => {
    const repo = new MemoryLearnerWorkspaceRepository();

    const user1Dash = await loadLearnerDashboard(
      'user-1',
      {
        displayName: 'User One',
        roles: ['independent_learner'],
        activeTenantId: null,
        activeMembershipCount: 0,
      },
      repo,
    );

    const user2Dash = await loadLearnerDashboard(
      'user-2',
      {
        displayName: 'User Two',
        roles: ['independent_learner', 'student'],
        activeTenantId: 'inst-alpha',
        activeMembershipCount: 1,
      },
      repo,
    );

    expect(user1Dash.isStarterTemplate).toBe(true);
    expect(user1Dash.goals.every((g) => g.ownerUserId === 'user-1' && g.workspaceScope === 'personal')).toBe(true);
    expect(user2Dash.goals.every((g) => g.ownerUserId === 'user-2' && g.workspaceScope === 'personal')).toBe(true);

    const newGoalUser1 = await createLearnerGoal(
      'user-1',
      {
        title: 'Complete Organic Chemistry Mechanisms',
        targetLabel: '5 reaction sheets this week',
      },
      repo,
    );
    expect(newGoalUser1.ownerUserId).toBe('user-1');
    expect(newGoalUser1.workspaceScope).toBe('personal');
    expect(newGoalUser1.schemaVersion).toBe(1);

    // Seed an item exclusive to user-2 and verify user-1 cannot toggle it
    repo.seedUserWorkspace('user-2', {
      todayFocus: [
        {
          id: 'user-2-exclusive-focus',
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: 'user-2',
          title: 'Private user-2 focus item',
          topicTag: 'Physics',
          scheduledWindow: '10:00',
          estimatedMinutes: 30,
          completed: false,
        },
      ],
    });

    const crossUserToggle = await toggleLearnerFocusItem(
      'user-1',
      'user-2-exclusive-focus',
      repo,
    );
    expect(crossUserToggle).toBeNull();

    const user2After = await loadLearnerDashboard(
      'user-2',
      {
        displayName: 'User Two',
        roles: ['independent_learner'],
        activeTenantId: null,
        activeMembershipCount: 0,
      },
      repo,
    );
    expect(user2After.goals.some((g) => g.id === newGoalUser1.id)).toBe(false);
    expect(user2After.todayFocus[0]?.completed).toBe(false);
  });

  it('keeps personal learner workspace fully functional without institution memberships or after leaving an institution', async () => {
    const accessRepo = new MemoryAccessRepository();
    const workspaceRepo = new MemoryLearnerWorkspaceRepository();

    accessRepo.seedInstitution({
      id: 'inst-1',
      name: 'Alpha Academy',
      slug: 'alpha-academy',
      status: 'active',
    });
    await accessRepo.upsertMembership({
      institutionId: 'inst-1',
      userId: 'user-1',
      membershipStatus: 'departed',
      joinedAt: '2026-10-01T00:00:00.000Z',
      departedAt: '2026-11-28T00:00:00.000Z',
    });
    setAccessRepositoryForTesting(accessRepo);

    const snapshot = await buildUserAccessSnapshot('user-1', new Date(), accessRepo);
    expect(snapshot.roles).toEqual(['independent_learner']);
    expect(snapshot.activeTenantId).toBeNull();
    expect(snapshot.allowedWorkspaces).toEqual(['app']);

    await createLearnerGoal(
      'user-1',
      { title: 'Independent Linear Algebra', targetLabel: 'Finish Chapters 1–3' },
      workspaceRepo,
    );

    const dashboard = await loadLearnerDashboard(
      'user-1',
      {
        displayName: 'Learner One',
        roles: [...snapshot.roles],
        activeTenantId: snapshot.activeTenantId,
        activeMembershipCount: 0,
      },
      workspaceRepo,
    );

    expect(dashboard.activeTenantId).toBeNull();
    expect(dashboard.activeMembershipCount).toBe(0);
    expect(dashboard.goals.some((g) => g.title === 'Independent Linear Algebra')).toBe(true);
    expect(dashboard.isStarterTemplate).toBe(false);
  });

  it('updates focus item completion and activity entries deterministically and fails closed when Firestore is unconfigured', async () => {
    const memoryRepo = new MemoryLearnerWorkspaceRepository();
    await loadLearnerDashboard(
      'user-1',
      {
        displayName: 'Learner One',
        roles: ['independent_learner'],
        activeTenantId: null,
        activeMembershipCount: 0,
      },
      memoryRepo,
    );

    const toggled = await toggleLearnerFocusItem('user-1', 'starter-focus-1', memoryRepo);
    expect(toggled).not.toBeNull();
    expect(toggled?.completed).toBe(true);
    expect(toggled?.ownerUserId).toBe('user-1');
    expect(toggled?.workspaceScope).toBe('personal');

    const toggledBack = await toggleLearnerFocusItem('user-1', 'starter-focus-1', memoryRepo);
    expect(toggledBack?.completed).toBe(false);

    const updatedDash = await loadLearnerDashboard(
      'user-1',
      {
        displayName: 'Learner One',
        roles: ['independent_learner'],
        activeTenantId: null,
        activeMembershipCount: 0,
      },
      memoryRepo,
    );
    expect(updatedDash.recentActivity.length).toBeGreaterThanOrEqual(2);

    const firestoreRepo = new FirestoreLearnerWorkspaceRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.getDashboardData('user-1', {
        displayName: 'Learner One',
        roles: ['independent_learner'],
        activeTenantId: null,
        activeMembershipCount: 0,
      }),
    ).rejects.toBeInstanceOf(LearnerWorkspaceError);
    await expect(
      firestoreRepo.toggleFocusItem('user-1', 'starter-focus-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.addPersonalGoal('user-1', {
        title: 'Test Goal',
        targetLabel: 'Weekly',
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(firestoreRepo.listNotes('user-1')).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
    await expect(
      firestoreRepo.upsertNote('user-1', {
        title: 'Test Note',
        topicTag: 'General',
        body: 'Body text',
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
    await expect(
      firestoreRepo.deleteNote('user-1', 'note-1'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
  });
});

describe('Personal learner workspace API routes (/api/workspace/learner/*)', () => {
  it('enforces 401 unauthenticated, 403 CSRF, 400 validation, and 503 fail-closed persistence', async () => {
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));

    const unauthDash = await dashboardGet(
      new Request('http://localhost:3000/api/workspace/learner/dashboard'),
    );
    expect(unauthDash.status).toBe(401);
    expect(unauthDash.headers.get('cache-control')).toBe('no-store');

    const unauthFocus = await focusPost(
      new Request('http://localhost:3000/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ itemId: 'starter-focus-1' }),
      }),
    );
    expect(unauthFocus.status).toBe(401);
    expect(unauthFocus.headers.get('cache-control')).toBe('no-store');

    const unauthGoals = await goalsPost(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: 'Goal', targetLabel: 'Target' }),
      }),
    );
    expect(unauthGoals.status).toBe(401);

    // Missing CSRF header -> 403
    const missingCsrfFocus = await focusPost(
      new Request('http://localhost:3000/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ itemId: 'starter-focus-1' }),
      }),
    );
    expect(missingCsrfFocus.status).toBe(403);
    expect(missingCsrfFocus.headers.get('cache-control')).toBe('no-store');

    // Cross-origin -> 403
    const badOriginGoals = await goalsPost(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          Origin: 'https://evil.example',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: 'Goal', targetLabel: 'Target' }),
      }),
    );
    expect(badOriginGoals.status).toBe(403);
    expect(badOriginGoals.headers.get('cache-control')).toBe('no-store');

    // Unconfigured Firestore fails closed with 503
    const unconfiguredDash = await dashboardGet(
      new Request('http://localhost:3000/api/workspace/learner/dashboard', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(unconfiguredDash.status).toBe(503);
    expect(unconfiguredDash.headers.get('cache-control')).toBe('no-store');
  });

  it('handles valid dashboard GET, focus POST (200/404/400), and goals POST (201/400) with strict no-store', async () => {
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));
    const repo = new MemoryLearnerWorkspaceRepository();
    setLearnerWorkspaceRepositoryForTesting(repo);

    // Seed an item exclusive to user-2
    repo.seedUserWorkspace('user-2', {
      todayFocus: [
        {
          id: 'only-user-2',
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: 'user-2',
          title: 'Private focus',
          topicTag: 'Math',
          scheduledWindow: 'Morning',
          estimatedMinutes: 20,
          completed: false,
        },
      ],
    });

    const dashRes = await dashboardGet(
      new Request('http://localhost:3000/api/workspace/learner/dashboard', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers.get('cache-control')).toBe('no-store');
    const dashBody = (await dashRes.json()) as {
      dashboard: {
        profileDisplayName: string;
        goals: Array<{ ownerUserId: string }>;
        todayFocus: Array<{ id: string; completed: boolean }>;
      };
    };
    expect(dashBody.dashboard.profileDisplayName).toBe('Learner One');
    expect(dashBody.dashboard.goals.length).toBeGreaterThan(0);

    // Invalid input -> 400
    const badGoal = await goalsPost(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: '   ', targetLabel: '' }),
      }),
    );
    expect(badGoal.status).toBe(400);
    expect(badGoal.headers.get('cache-control')).toBe('no-store');

    const badFocus = await focusPost(
      new Request('http://localhost:3000/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ itemId: '', extra: 'forbidden' }),
      }),
    );
    expect(badFocus.status).toBe(400);

    // Valid goal creation -> 201
    const createdGoalRes = await goalsPost(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Complete Geometry Proofs',
          targetLabel: '4 exercises today',
        }),
      }),
    );
    expect(createdGoalRes.status).toBe(201);
    expect(createdGoalRes.headers.get('cache-control')).toBe('no-store');
    const createdGoalPayload = (await createdGoalRes.json()) as {
      goal: { ownerUserId: string; workspaceScope: string; title: string };
    };
    expect(createdGoalPayload.goal.ownerUserId).toBe('user-1');
    expect(createdGoalPayload.goal.workspaceScope).toBe('personal');
    expect(createdGoalPayload.goal.title).toBe('Complete Geometry Proofs');

    // Valid focus toggle -> 200
    const toggleRes = await focusPost(
      new Request('http://localhost:3000/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ itemId: 'starter-focus-1' }),
      }),
    );
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.headers.get('cache-control')).toBe('no-store');
    const togglePayload = (await toggleRes.json()) as {
      item: { id: string; completed: boolean; ownerUserId: string };
    };
    expect(togglePayload.item.id).toBe('starter-focus-1');
    expect(togglePayload.item.completed).toBe(true);
    expect(togglePayload.item.ownerUserId).toBe('user-1');

    // Cross-user focus toggle returns 404 (not found in user-1 scope)
    const crossUserFocusRes = await focusPost(
      new Request('http://localhost:3000/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ itemId: 'only-user-2' }),
      }),
    );
    expect(crossUserFocusRes.status).toBe(404);
    expect(crossUserFocusRes.headers.get('cache-control')).toBe('no-store');
  });
});

describe('LearnerDashboardView UI states (populated, empty, error)', () => {
  const baseAccountMeta = {
    userId: 'user-1',
    email: 'learner@studybuddy.test',
    emailVerified: true,
    allowedWorkspaces: ['app'],
    activeInstitutions: [],
  };

  it('renders populated dashboard sections, personal boundary notice, and zero inline #hex literals', () => {
    const html = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerDashboardView, {
          initialDashboard: {
            profileDisplayName: 'Ada Lovelace',
            roles: ['independent_learner', 'creator'],
            activeTenantId: null,
            activeMembershipCount: 0,
            isStarterTemplate: false,
            goals: [
              {
                id: 'g-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'user-1',
                title: 'Master Calculus Integration',
                targetLabel: '3 problem sets',
                progressPercent: 40,
                status: 'active',
                updatedAt: '2026-11-28T01:00:00.000Z',
              },
            ],
            todayFocus: [
              {
                id: 'f-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'user-1',
                title: 'Solve 5 integration drills',
                topicTag: 'Calculus',
                scheduledWindow: 'Morning',
                estimatedMinutes: 30,
                completed: false,
              },
            ],
            deadlines: [
              {
                id: 'd-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'user-1',
                title: 'Self-assessment #1',
                dueLabel: 'Tomorrow',
                kind: 'self_assessment',
              },
            ],
            recentActivity: [
              {
                id: 'a-1',
                schemaVersion: 1,
                workspaceScope: 'personal',
                ownerUserId: 'user-1',
                summary: 'Added personal goal: Master Calculus Integration',
                recordedAt: '2026-11-28T01:00:00.000Z',
                category: 'plan',
              },
            ],
          },
          accountMeta: {
            ...baseAccountMeta,
            allowedWorkspaces: ['app', 'creator'],
          },
          persistenceConfigured: true,
        }),
      ),
    );

    expect(html).toContain('Welcome, Ada Lovelace');
    expect(html).toContain('PERSONAL WORKSPACE ONLY');
    expect(html).toContain('Master Calculus Integration');
    expect(html).toContain('Solve 5 integration drills');
    expect(html).toContain('Self-assessment #1');
    expect(html).toContain('/app/goals');
    expect(html).toContain('/app/bookmarks');
    expect(html).toContain('/app/history');
    expect(html).toContain('/app/account');
    expect(html).toContain('/creator');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('renders empty StateSurface when personal goals and focus items are empty, and error StateSurface on load failure', () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerDashboardView, {
          initialDashboard: {
            profileDisplayName: 'Ada Lovelace',
            roles: ['independent_learner'],
            activeTenantId: null,
            activeMembershipCount: 0,
            isStarterTemplate: false,
            goals: [],
            todayFocus: [],
            deadlines: [],
            recentActivity: [],
          },
          accountMeta: baseAccountMeta,
          persistenceConfigured: true,
        }),
      ),
    );
    expect(emptyHtml).toContain('No personal goals or focus blocks yet');
    expect(emptyHtml).toContain('Empty personal workspace');

    const errorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerDashboardView, {
          initialDashboard: null,
          accountMeta: baseAccountMeta,
          persistenceConfigured: true,
          initialError: 'Unable to reach personal storage.',
        }),
      ),
    );
    expect(errorHtml).toContain('Unable to load your personal learner workspace');
    expect(errorHtml).toContain('Unable to reach personal storage.');
  });
});

describe('P3-02 Personal goals CRUD, bookmarks & practice history isolation', () => {
  it('enforces ownerUserId scoping for goal updates/deletes so user-1 cannot mutate or delete user-2 goals', async () => {
    const repo = new MemoryLearnerWorkspaceRepository();
    const user2Goal = await createLearnerGoal(
      'user-2',
      { title: 'User Two Physics Plan', targetLabel: '3 chapters' },
      repo,
    );

    // Cross-user update and delete must fail closed (null / false)
    const crossUpdate = await updateLearnerGoal(
      'user-1',
      user2Goal.id,
      { progressPercent: 80, status: 'completed' },
      repo,
    );
    expect(crossUpdate).toBeNull();

    const crossDelete = await deleteLearnerGoal('user-1', user2Goal.id, repo);
    expect(crossDelete).toBe(false);

    // Owner update and delete succeed cleanly
    const updated = await updateLearnerGoal(
      'user-2',
      user2Goal.id,
      { progressPercent: 75, status: 'paused', title: 'Updated Physics Plan' },
      repo,
    );
    expect(updated).not.toBeNull();
    expect(updated?.ownerUserId).toBe('user-2');
    expect(updated?.workspaceScope).toBe('personal');
    expect(updated?.progressPercent).toBe(75);
    expect(updated?.status).toBe('paused');
    expect(updated?.title).toBe('Updated Physics Plan');

    const user2GoalsBeforeDelete = await loadLearnerGoals('user-2', repo);
    expect(user2GoalsBeforeDelete.some((g) => g.id === user2Goal.id)).toBe(true);

    const deleted = await deleteLearnerGoal('user-2', user2Goal.id, repo);
    expect(deleted).toBe(true);

    const user2GoalsAfterDelete = await loadLearnerGoals('user-2', repo);
    expect(user2GoalsAfterDelete.some((g) => g.id === user2Goal.id)).toBe(false);
  });

  it('scopes bookmarks and practice history strictly to ownerUserId and fails closed in unconfigured Firestore', async () => {
    const repo = new MemoryLearnerWorkspaceRepository();

    const bookmarkUser1 = await createLearnerBookmark(
      'user-1',
      {
        title: 'Integration by Parts',
        topicTag: 'Calculus',
        resourceKind: 'guide',
        note: 'LIATE priority rule reminder',
      },
      repo,
    );
    expect(bookmarkUser1.workspaceScope).toBe('personal');
    expect(bookmarkUser1.ownerUserId).toBe('user-1');

    const user1Bookmarks = await loadLearnerBookmarks('user-1', repo);
    const user2Bookmarks = await loadLearnerBookmarks('user-2', repo);
    expect(user1Bookmarks.some((b) => b.id === bookmarkUser1.id)).toBe(true);
    expect(user2Bookmarks.some((b) => b.id === bookmarkUser1.id)).toBe(false);

    // Cross-user bookmark delete denied
    expect(await deleteLearnerBookmark('user-2', bookmarkUser1.id, repo)).toBe(
      false,
    );
    expect(await deleteLearnerBookmark('user-1', bookmarkUser1.id, repo)).toBe(
      true,
    );

    // Practice history strictly isolated per ownerUserId
    repo.seedUserWorkspace('user-1', {
      practiceHistory: [
        {
          id: 'sess-u1',
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: 'user-1',
          topicTag: 'Linear Algebra',
          mode: 'practice',
          scoreSummary: '9 / 10 problems solved',
          completedAt: '2026-11-28T05:00:00.000Z',
          durationMinutes: 30,
        },
      ],
    });
    repo.seedUserWorkspace('user-2', {
      practiceHistory: [
        {
          id: 'sess-u2',
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: 'user-2',
          topicTag: 'Organic Chemistry',
          mode: 'self_check',
          scoreSummary: '6 / 6 mechanisms',
          completedAt: '2026-11-28T06:00:00.000Z',
          durationMinutes: 20,
        },
      ],
    });

    const u1History = await loadLearnerPracticeHistory('user-1', repo);
    const u2History = await loadLearnerPracticeHistory('user-2', repo);
    expect(u1History.map((s) => s.id)).toEqual(['sess-u1']);
    expect(u2History.map((s) => s.id)).toEqual(['sess-u2']);

    // Unconfigured Firestore fails closed for all P3-02 methods
    const firestoreRepo = new FirestoreLearnerWorkspaceRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(firestoreRepo.listGoals('user-1')).rejects.toThrow(
      LearnerWorkspaceRepositoryError,
    );
    await expect(
      firestoreRepo.updateGoal('user-1', 'goal-1', { progressPercent: 50 }),
    ).rejects.toThrow(LearnerWorkspaceRepositoryError);
    await expect(firestoreRepo.deleteGoal('user-1', 'goal-1')).rejects.toThrow(
      LearnerWorkspaceRepositoryError,
    );
    await expect(firestoreRepo.listBookmarks('user-1')).rejects.toThrow(
      LearnerWorkspaceRepositoryError,
    );
    await expect(
      firestoreRepo.addBookmark('user-1', {
        title: 'Test',
        topicTag: 'Math',
        resourceKind: 'note',
      }),
    ).rejects.toThrow(LearnerWorkspaceRepositoryError);
    await expect(
      firestoreRepo.removeBookmark('user-1', 'bm-1'),
    ).rejects.toThrow(LearnerWorkspaceRepositoryError);
    await expect(firestoreRepo.listPracticeHistory('user-1')).rejects.toThrow(
      LearnerWorkspaceRepositoryError,
    );
  });

  it('enforces auth (401), CSRF (403), Zod validation (400), cross-user 404, and no-store on goals PATCH/DELETE, bookmarks, and history APIs', async () => {
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));
    const repo = new MemoryLearnerWorkspaceRepository();
    setLearnerWorkspaceRepositoryForTesting(repo);

    // 401 unauthenticated checks
    const unauthGoalsGet = await goalsGet(
      new Request('http://localhost:3000/api/workspace/learner/goals'),
    );
    expect(unauthGoalsGet.status).toBe(401);
    expect(unauthGoalsGet.headers.get('cache-control')).toBe('no-store');

    const unauthBookmarksGet = await bookmarksGet(
      new Request('http://localhost:3000/api/workspace/learner/bookmarks'),
    );
    expect(unauthBookmarksGet.status).toBe(401);

    const unauthHistoryGet = await historyGet(
      new Request('http://localhost:3000/api/workspace/learner/history'),
    );
    expect(unauthHistoryGet.status).toBe(401);

    // 403 CSRF checks on mutations
    const noCsrfPatch = await goalsPatch(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'PATCH',
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ goalId: 'g-1', progressPercent: 50 }),
      }),
    );
    expect(noCsrfPatch.status).toBe(403);

    const noCsrfBookmarkPost = await bookmarksPost(
      new Request('http://localhost:3000/api/workspace/learner/bookmarks', {
        method: 'POST',
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Flashcard deck',
          topicTag: 'Biology',
          resourceKind: 'note',
        }),
      }),
    );
    expect(noCsrfBookmarkPost.status).toBe(403);

    // 400 validation errors
    const invalidGoalPatch = await goalsPatch(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'PATCH',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ goalId: 'g-1', progressPercent: 150 }),
      }),
    );
    expect(invalidGoalPatch.status).toBe(400);

    const invalidBookmarkPost = await bookmarksPost(
      new Request('http://localhost:3000/api/workspace/learner/bookmarks', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Bad kind',
          topicTag: 'History',
          resourceKind: 'invalid_kind',
        }),
      }),
    );
    expect(invalidBookmarkPost.status).toBe(400);

    // Seed user-2 goal, verify user-1 gets 404 when attempting PATCH or DELETE
    const user2Goal = await createLearnerGoal(
      'user-2',
      { title: 'User 2 Secret Goal', targetLabel: 'Weekly' },
      repo,
    );

    const crossPatchRes = await goalsPatch(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'PATCH',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ goalId: user2Goal.id, progressPercent: 90 }),
      }),
    );
    expect(crossPatchRes.status).toBe(404);

    const crossDeleteRes = await goalsDelete(
      new Request(
        `http://localhost:3000/api/workspace/learner/goals?goalId=${encodeURIComponent(user2Goal.id)}`,
        {
          method: 'DELETE',
          headers: {
            origin: 'http://localhost:3000',
            host: 'localhost:3000',
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
        },
      ),
    );
    expect(crossDeleteRes.status).toBe(404);

    // Valid user-1 goal create -> PATCH -> DELETE
    const createdGoalRes = await goalsPost(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Master Eigenvalues',
          targetLabel: 'Complete 4 drills',
        }),
      }),
    );
    expect(createdGoalRes.status).toBe(201);
    const createdGoalBody = (await createdGoalRes.json()) as {
      goal: { id: string };
    };

    const patchedGoalRes = await goalsPatch(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'PATCH',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          goalId: createdGoalBody.goal.id,
          progressPercent: 60,
          status: 'active',
        }),
      }),
    );
    expect(patchedGoalRes.status).toBe(200);
    expect(patchedGoalRes.headers.get('cache-control')).toBe('no-store');
    const patchedGoalBody = (await patchedGoalRes.json()) as {
      goal: { progressPercent: number; status: string };
    };
    expect(patchedGoalBody.goal.progressPercent).toBe(60);

    const deletedGoalRes = await goalsDelete(
      new Request('http://localhost:3000/api/workspace/learner/goals', {
        method: 'DELETE',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ goalId: createdGoalBody.goal.id }),
      }),
    );
    expect(deletedGoalRes.status).toBe(200);
    expect(deletedGoalRes.headers.get('cache-control')).toBe('no-store');
    expect(await deletedGoalRes.json()).toEqual({ deleted: true });

    // Valid bookmarks POST -> GET -> DELETE
    const createdBookmarkRes = await bookmarksPost(
      new Request('http://localhost:3000/api/workspace/learner/bookmarks', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Bayes Theorem Intuition',
          topicTag: 'Probability',
          resourceKind: 'topic',
          note: 'Review prior vs likelihood table',
        }),
      }),
    );
    expect(createdBookmarkRes.status).toBe(201);
    expect(createdBookmarkRes.headers.get('cache-control')).toBe('no-store');
    const createdBookmarkBody = (await createdBookmarkRes.json()) as {
      bookmark: { id: string; title: string };
    };

    const listBookmarksRes = await bookmarksGet(
      new Request('http://localhost:3000/api/workspace/learner/bookmarks', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(listBookmarksRes.status).toBe(200);
    expect(listBookmarksRes.headers.get('cache-control')).toBe('no-store');
    const listBookmarksBody = (await listBookmarksRes.json()) as {
      bookmarks: Array<{ id: string }>;
    };
    expect(
      listBookmarksBody.bookmarks.some(
        (b) => b.id === createdBookmarkBody.bookmark.id,
      ),
    ).toBe(true);

    const deleteBookmarkRes = await bookmarksDelete(
      new Request(
        `http://localhost:3000/api/workspace/learner/bookmarks?bookmarkId=${encodeURIComponent(createdBookmarkBody.bookmark.id)}`,
        {
          method: 'DELETE',
          headers: {
            origin: 'http://localhost:3000',
            host: 'localhost:3000',
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
        },
      ),
    );
    expect(deleteBookmarkRes.status).toBe(200);
    expect(await deleteBookmarkRes.json()).toEqual({ deleted: true });

    // Valid history GET
    const historyRes = await historyGet(
      new Request('http://localhost:3000/api/workspace/learner/history', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(historyRes.status).toBe(200);
    expect(historyRes.headers.get('cache-control')).toBe('no-store');
    const historyBody = (await historyRes.json()) as {
      sessions: Array<{ ownerUserId: string; workspaceScope: string }>;
    };
    expect(historyBody.sessions.length).toBeGreaterThan(0);
    expect(
      historyBody.sessions.every(
        (s) => s.ownerUserId === 'user-1' && s.workspaceScope === 'personal',
      ),
    ).toBe(true);
  });

  it('builds learner sub-view navigation cleanly and renders Goals, Bookmarks, and History views with zero #hex literals', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner', 'creator'], memberships: [] },
      '/app/bookmarks',
    );
    expect(navItems.map((item) => item.href)).toEqual([
      '/app',
      '/app/goals',
      '/app/planner',
      '/app/syllabus',
      '/app/resources',
      '/app/prompt-studio',
      '/app/imports',
      '/app/question-bank',
      '/app/tests',
      '/app/exams',
      '/app/results',
      '/app/progress',
      '/app/discover',
      '/app/creator',
      '/app/checkout',
      '/app/creator/payouts',
      '/app/institutions',
      '/app/assignments',
      '/app/developers',
      '/app/integrations',
      '/app/live',
      '/app/platform-ops',
      '/app/bookmarks',
      '/app/history',
      '/app/notes',
      '/app/account',
      '/app/help',
      '/creator',
      '/theme',
    ]);
    expect(navItems.find((i) => i.href === '/app/bookmarks')?.active).toBe(true);

    const goalsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerGoalsView, {
          initialGoals: [
            {
              id: 'g-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              title: 'Master Linear Algebra',
              targetLabel: '4 problem sets',
              progressPercent: 50,
              status: 'active',
              updatedAt: '2026-11-28T01:00:00.000Z',
            },
          ],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(goalsHtml).toContain('Personal Study Goals');
    expect(goalsHtml).toContain('Master Linear Algebra');
    expect(goalsHtml).toContain('PERSONAL WORKSPACE ONLY');
    expect(goalsHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const bookmarksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerBookmarksView, {
          initialBookmarks: [
            {
              id: 'bm-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              title: 'Chain Rule Pitfalls',
              topicTag: 'Calculus',
              resourceKind: 'note',
              note: 'Always check inner derivative factor',
              createdAt: '2026-11-28T01:00:00.000Z',
            },
          ],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(bookmarksHtml).toContain('Personal Bookmarks');
    expect(bookmarksHtml).toContain('Chain Rule Pitfalls');
    expect(bookmarksHtml).toContain('PERSONAL WORKSPACE ONLY');
    expect(bookmarksHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const historyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerHistoryView, {
          initialSessions: [
            {
              id: 's-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              topicTag: 'Calculus',
              mode: 'self_check',
              scoreSummary: '10 / 10 verified',
              completedAt: '2026-11-28T01:00:00.000Z',
              durationMinutes: 25,
            },
          ],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(historyHtml).toContain('Personal Practice History');
    expect(historyHtml).toContain('10 / 10 verified');
    expect(historyHtml).toContain('25 min');
    expect(historyHtml).toContain('Separate from institutional records');
    expect(historyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Empty state verification
    const emptyBookmarksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerBookmarksView, {
          initialBookmarks: [],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(emptyBookmarksHtml).toContain('No personal bookmarks saved yet');

    const emptyHistoryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerHistoryView, {
          initialSessions: [],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(emptyHistoryHtml).toContain(
      'No personal practice history recorded yet',
    );
  });

  it('buildLearnerWorkspaceNav includes /app/notes with Study Notes label', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/notes',
    );
    const notesItem = nav.find((item) => item.href === '/app/notes');
    expect(notesItem).toBeDefined();
    expect(notesItem?.label).toBe('Study Notes');
    expect(notesItem?.shortLabel).toBe('NT');
    expect(notesItem?.active).toBe(true);
  });

  it('buildLearnerWorkspaceNav includes /app/checkout and /app/creator/payouts', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/checkout',
    );
    const checkoutItem = nav.find((item) => item.href === '/app/checkout');
    expect(checkoutItem).toBeDefined();
    expect(checkoutItem?.label).toBe('Checkout & Plans');
    expect(checkoutItem?.shortLabel).toBe('CO');
    expect(checkoutItem?.active).toBe(true);

    const payoutsItem = nav.find((item) => item.href === '/app/creator/payouts');
    expect(payoutsItem).toBeDefined();
    expect(payoutsItem?.label).toBe('Creator Payouts');
    expect(payoutsItem?.shortLabel).toBe('PY');
  });

  it('buildLearnerWorkspaceNav includes /app/institutions and /app/assignments', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/institutions',
    );
    const instItem = nav.find((item) => item.href === '/app/institutions');
    expect(instItem).toBeDefined();
    expect(instItem?.label).toBe('Institutions');
    expect(instItem?.shortLabel).toBe('IN');
    expect(instItem?.active).toBe(true);

    const assignmentsItem = nav.find((item) => item.href === '/app/assignments');
    expect(assignmentsItem).toBeDefined();
    expect(assignmentsItem?.label).toBe('Assignments');
    expect(assignmentsItem?.shortLabel).toBe('AS');
  });

  it('buildLearnerWorkspaceNav includes /app/developers Developer Portal entry', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/developers',
    );
    const devItem = nav.find((item) => item.href === '/app/developers');
    expect(devItem).toBeDefined();
    expect(devItem?.label).toBe('Developer Portal');
    expect(devItem?.shortLabel).toBe('DV');
    expect(devItem?.active).toBe(true);
  });

  it('buildLearnerWorkspaceNav includes /app/integrations Partner Integrations entry', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/integrations',
    );
    const igItem = nav.find((item) => item.href === '/app/integrations');
    expect(igItem).toBeDefined();
    expect(igItem?.label).toBe('Partner Integrations');
    expect(igItem?.shortLabel).toBe('IG');
    expect(igItem?.active).toBe(true);
  });

  it('buildLearnerWorkspaceNav includes /app/live Live Learning entry', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/live',
    );
    const liveItem = nav.find((item) => item.href === '/app/live');
    expect(liveItem).toBeDefined();
    expect(liveItem?.label).toBe('Live Learning');
    expect(liveItem?.shortLabel).toBe('LV');
    expect(liveItem?.active).toBe(true);
  });

  it('buildLearnerWorkspaceNav includes /app/platform-ops Platform Ops entry', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/platform-ops',
    );
    const opsItem = nav.find((item) => item.href === '/app/platform-ops');
    expect(opsItem).toBeDefined();
    expect(opsItem?.label).toBe('Platform Ops');
    expect(opsItem?.shortLabel).toBe('PO');
    expect(opsItem?.active).toBe(true);
  });
});

describe('Personal study notes domain and repository isolation', () => {
  it('manages personal notes CRUD and guarantees strict cross-user isolation', async () => {
    const repo = new MemoryLearnerWorkspaceRepository();

    // Starter seed contains 2 default notes
    const starterNotes = await loadLearnerNotes('user-1', repo);
    expect(starterNotes.length).toBe(2);
    expect(starterNotes.every((n) => n.ownerUserId === 'user-1')).toBe(true);
    expect(starterNotes.every((n) => n.workspaceScope === 'personal')).toBe(true);

    // Create a new note
    const created = await saveLearnerNote(
      'user-1',
      {
        title: 'Fourier Transform Intuition',
        topicTag: 'Signal Processing',
        body: 'Decomposing arbitrary waveforms into orthogonal sinusoidal bases.',
      },
      repo,
    );
    expect(created.id).toBeDefined();
    expect(created.ownerUserId).toBe('user-1');
    expect(created.workspaceScope).toBe('personal');
    expect(created.title).toBe('Fourier Transform Intuition');

    // Update note
    const updated = await saveLearnerNote(
      'user-1',
      {
        id: created.id,
        title: 'Fourier Transform & Fast FFT',
        topicTag: 'Signal Processing',
        body: 'O(N log N) divide-and-conquer implementation notes.',
      },
      repo,
    );
    expect(updated.id).toBe(created.id);
    expect(updated.title).toBe('Fourier Transform & Fast FFT');
    expect(updated.body).toContain('O(N log N)');

    // Cross-user isolation: user-2 cannot see or modify user-1's note
    const user2Notes = await loadLearnerNotes('user-2', repo);
    expect(user2Notes.some((n) => n.id === created.id)).toBe(false);

    // user-2 trying to update user-1's note does not overwrite it
    const user2Attempt = await saveLearnerNote(
      'user-2',
      {
        id: created.id,
        title: 'Malicious Overwrite Attempt',
        topicTag: 'Hacking',
        body: 'Should not overwrite user-1 note.',
      },
      repo,
    );
    // user-2 gets their own note or separate id, user-1 note is unchanged
    expect(user2Attempt.ownerUserId).toBe('user-2');
    const user1NotesAfter = await loadLearnerNotes('user-1', repo);
    const user1Note = user1NotesAfter.find((n) => n.id === created.id);
    expect(user1Note?.title).toBe('Fourier Transform & Fast FFT');

    // user-2 cannot delete user-1's note
    const user2Deleted = await deleteLearnerNote('user-2', created.id, repo);
    expect(user2Deleted).toBe(false);

    // user-1 can delete their own note
    const user1Deleted = await deleteLearnerNote('user-1', created.id, repo);
    expect(user1Deleted).toBe(true);

    const user1FinalNotes = await loadLearnerNotes('user-1', repo);
    expect(user1FinalNotes.some((n) => n.id === created.id)).toBe(false);
  });
});

describe('Personal study notes API routes (/api/workspace/learner/notes)', () => {
  it('enforces authentication, CSRF, validation, and no-store on notes endpoints', async () => {
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));
    const repo = new MemoryLearnerWorkspaceRepository();
    setLearnerWorkspaceRepositoryForTesting(repo);

    // 1. GET unauthenticated -> 401
    const unauthGet = await notesGet(
      new Request('http://localhost:3000/api/workspace/learner/notes'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    // 2. GET authenticated -> 200
    const authGet = await notesGet(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(authGet.status).toBe(200);
    expect(authGet.headers.get('cache-control')).toBe('no-store');
    const getBody = (await authGet.json()) as { notes: PersonalNote[] };
    expect(getBody.notes.length).toBeGreaterThan(0);

    // 3. POST unauthenticated -> 401
    const unauthPost = await notesPost(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Unauth Note',
          topicTag: 'Test',
          body: 'Content',
        }),
      }),
    );
    expect(unauthPost.status).toBe(401);

    // 4. POST missing CSRF -> 403
    const noCsrfPost = await notesPost(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'No CSRF Note',
          topicTag: 'Test',
          body: 'Content',
        }),
      }),
    );
    expect(noCsrfPost.status).toBe(403);

    // 5. POST invalid payload -> 400
    const badInputPost = await notesPost(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: '',
          topicTag: 'Valid Topic',
          body: 'Valid body',
        }),
      }),
    );
    expect(badInputPost.status).toBe(400);

    // 6. POST create note -> 201
    const createRes = await notesPost(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Discrete Math Axioms',
          topicTag: 'Discrete Math',
          body: 'Proof by induction and well-ordering principle notes.',
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('cache-control')).toBe('no-store');
    const createdData = (await createRes.json()) as { note: PersonalNote };
    const newNoteId = createdData.note.id;

    // 7. POST update note -> 200
    const updateRes = await notesPost(
      new Request('http://localhost:3000/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: newNoteId,
          title: 'Discrete Math Axioms (Updated)',
          topicTag: 'Discrete Math',
          body: 'Added strong induction proof structure.',
        }),
      }),
    );
    expect(updateRes.status).toBe(200);

    // 8. DELETE cross-user or non-existent note -> 404
    const notFoundDelete = await notesDelete(
      new Request(
        'http://localhost:3000/api/workspace/learner/notes?noteId=non-existent',
        {
          method: 'DELETE',
          headers: {
            Origin: 'http://localhost:3000',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          },
        },
      ),
    );
    expect(notFoundDelete.status).toBe(404);

    // 9. DELETE owned note -> 200
    const successDelete = await notesDelete(
      new Request(
        `http://localhost:3000/api/workspace/learner/notes?noteId=${encodeURIComponent(newNoteId)}`,
        {
          method: 'DELETE',
          headers: {
            Origin: 'http://localhost:3000',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          },
        },
      ),
    );
    expect(successDelete.status).toBe(200);
    expect(successDelete.headers.get('cache-control')).toBe('no-store');
  });
});

describe('LearnerNotesView UI states (populated, empty, zero #hex)', () => {
  it('renders notes, tags, boundary notice, and zero inline #hex literals', () => {
    const html = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerNotesView, {
          initialNotes: [
            {
              id: 'n-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              title: 'Eigenvalues and Eigenvectors',
              topicTag: 'Linear Algebra',
              body: 'det(A - lambda*I) = 0 characterizes characteristic polynomial.',
              updatedAt: '2026-11-28T01:00:00.000Z',
            },
          ],
          persistenceConfigured: true,
        }),
      ),
    );

    expect(html).toContain('Personal Study Notes');
    expect(html).toContain('Eigenvalues and Eigenvectors');
    expect(html).toContain('Linear Algebra');
    expect(html).toContain('PERSONAL WORKSPACE ONLY');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Empty state
    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(LearnerNotesView, {
          initialNotes: [],
          persistenceConfigured: true,
        }),
      ),
    );

    expect(emptyHtml).toContain('No personal study notes yet');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

