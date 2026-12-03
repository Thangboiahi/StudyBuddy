import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import { buildStarterWorkspaceSeed } from './memory-learner-workspace-repository';
import {
  LearnerWorkspaceRepositoryError,
  assertValidBookmarkInput,
  assertValidGoalInput,
  assertValidGoalPatch,
  assertValidNoteInput,
  assertValidWorkspaceId,
  type AddPersonalBookmarkInput,
  type AddPersonalGoalInput,
  type LearnerDashboardContext,
  type LearnerDashboardData,
  type LearnerWorkspaceRepository,
  type PersonalActivityEntry,
  type PersonalBookmark,
  type PersonalDeadlineItem,
  type PersonalFocusItem,
  type PersonalGoal,
  type PersonalNote,
  type PersonalPracticeSession,
  type UpdatePersonalGoalPatch,
  type UpsertPersonalNoteInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeGoal(
  id: string,
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalGoal | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  const status =
    data.status === 'completed' || data.status === 'paused'
      ? data.status
      : 'active';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    title: asNonEmptyString(data.title, 'Untitled goal'),
    targetLabel: asNonEmptyString(data.targetLabel, 'Personal target'),
    progressPercent: Math.max(0, Math.min(100, asNumber(data.progressPercent, 0))),
    status,
    updatedAt: asNonEmptyString(data.updatedAt, nowFallback),
  };
}

function normalizeFocusItem(
  id: string,
  userId: string,
  data: Record<string, unknown>,
): PersonalFocusItem | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    title: asNonEmptyString(data.title, 'Study session'),
    topicTag: asNonEmptyString(data.topicTag, 'Study'),
    scheduledWindow: asNonEmptyString(data.scheduledWindow, 'Flexible'),
    estimatedMinutes: Math.max(
      5,
      Math.min(480, asNumber(data.estimatedMinutes, 25)),
    ),
    completed: Boolean(data.completed),
  };
}

function normalizeDeadlineItem(
  id: string,
  userId: string,
  data: Record<string, unknown>,
): PersonalDeadlineItem | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  const kind =
    data.kind === 'revision' || data.kind === 'self_assessment'
      ? data.kind
      : 'goal_checkpoint';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    title: asNonEmptyString(data.title, 'Checkpoint'),
    dueLabel: asNonEmptyString(data.dueLabel, 'Upcoming'),
    kind,
  };
}

function normalizeActivityEntry(
  id: string,
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalActivityEntry | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  const category =
    data.category === 'plan' || data.category === 'practice'
      ? data.category
      : 'account';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    summary: asNonEmptyString(data.summary, 'Personal workspace activity'),
    recordedAt: asNonEmptyString(data.recordedAt, nowFallback),
    category,
  };
}

function normalizeBookmark(
  id: string,
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalBookmark | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  const resourceKind =
    data.resourceKind === 'topic' ||
    data.resourceKind === 'question' ||
    data.resourceKind === 'guide'
      ? data.resourceKind
      : 'note';

  const note =
    typeof data.note === 'string' && data.note.trim().length > 0
      ? data.note.trim()
      : undefined;

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    title: asNonEmptyString(data.title, 'Saved study item'),
    topicTag: asNonEmptyString(data.topicTag, 'General'),
    resourceKind,
    ...(note ? { note } : {}),
    createdAt: asNonEmptyString(data.createdAt, nowFallback),
  };
}

function normalizePracticeSession(
  id: string,
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalPracticeSession | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  const mode =
    data.mode === 'revision' || data.mode === 'self_check'
      ? data.mode
      : 'practice';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    topicTag: asNonEmptyString(data.topicTag, 'Study'),
    mode,
    scoreSummary: asNonEmptyString(data.scoreSummary, 'Completed session'),
    completedAt: asNonEmptyString(data.completedAt, nowFallback),
    durationMinutes: Math.max(
      1,
      Math.min(600, Math.round(asNumber(data.durationMinutes, 20))),
    ),
  };
}

function normalizeNote(
  id: string,
  userId: string,
  data: Record<string, unknown>,
  nowFallback: string,
): PersonalNote | null {
  if (data.ownerUserId !== userId || data.workspaceScope !== 'personal') {
    return null;
  }

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: userId,
    title: asNonEmptyString(data.title, 'Untitled note'),
    topicTag: asNonEmptyString(data.topicTag, 'General'),
    body: asNonEmptyString(data.body, ''),
    updatedAt: asNonEmptyString(data.updatedAt, nowFallback),
  };
}

/**
 * Server-side Firestore LearnerWorkspaceRepository using `firebase-admin/firestore`.
 * Persists strictly under `users/{userId}/personal*` (`workspaceScope: "personal"`, `ownerUserId: userId`).
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` whenever Firebase Admin env vars are absent.
 */
export class FirestoreLearnerWorkspaceRepository
  implements LearnerWorkspaceRepository
{
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new LearnerWorkspaceRepositoryError(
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

  async getDashboardData(
    userId: string,
    context: LearnerDashboardContext,
  ): Promise<LearnerDashboardData> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const metaRef = userDoc.collection('personalMeta').doc('workspace');
    const now = new Date().toISOString();

    try {
      const [metaSnap, goalsSnap, focusSnap, deadlinesSnap, activitySnap] =
        await Promise.all([
          metaRef.get(),
          userDoc.collection('personalGoals').get(),
          userDoc.collection('personalFocus').get(),
          userDoc.collection('personalDeadlines').get(),
          userDoc.collection('personalActivity').get(),
        ]);

      const shouldSeedStarter =
        !metaSnap.exists &&
        goalsSnap.empty &&
        focusSnap.empty &&
        deadlinesSnap.empty &&
        activitySnap.empty;

      if (shouldSeedStarter) {
        const seed = buildStarterWorkspaceSeed(safeUserId, now);
        const batch = db.batch();

        batch.set(metaRef, {
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          starterSeeded: true,
          isStarterTemplate: true,
          updatedAt: now,
        });

        for (const goal of seed.goals) {
          batch.set(userDoc.collection('personalGoals').doc(goal.id), goal);
        }
        for (const focusItem of seed.todayFocus) {
          batch.set(
            userDoc.collection('personalFocus').doc(focusItem.id),
            focusItem,
          );
        }
        for (const deadline of seed.deadlines) {
          batch.set(
            userDoc.collection('personalDeadlines').doc(deadline.id),
            deadline,
          );
        }
        for (const entry of seed.recentActivity) {
          batch.set(
            userDoc.collection('personalActivity').doc(entry.id),
            entry,
          );
        }
        for (const bookmark of seed.bookmarks) {
          batch.set(
            userDoc.collection('personalBookmarks').doc(bookmark.id),
            bookmark,
          );
        }
        for (const session of seed.practiceHistory) {
          batch.set(
            userDoc.collection('personalPracticeHistory').doc(session.id),
            session,
          );
        }
        for (const note of seed.notes) {
          batch.set(
            userDoc.collection('personalNotes').doc(note.id),
            note,
          );
        }

        await batch.commit();

        return {
          profileDisplayName: context.displayName,
          roles: [...context.roles],
          activeTenantId: context.activeTenantId,
          activeMembershipCount: context.activeMembershipCount,
          goals: seed.goals,
          todayFocus: seed.todayFocus,
          deadlines: seed.deadlines,
          recentActivity: seed.recentActivity,
          isStarterTemplate: true,
        };
      }

      const goals: PersonalGoal[] = [];
      for (const doc of goalsSnap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeGoal(doc.id, safeUserId, raw, now);
          if (item) {
            goals.push(item);
          }
        }
      }
      goals.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      const todayFocus: PersonalFocusItem[] = [];
      for (const doc of focusSnap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeFocusItem(doc.id, safeUserId, raw);
          if (item) {
            todayFocus.push(item);
          }
        }
      }

      const deadlines: PersonalDeadlineItem[] = [];
      for (const doc of deadlinesSnap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeDeadlineItem(doc.id, safeUserId, raw);
          if (item) {
            deadlines.push(item);
          }
        }
      }

      const recentActivity: PersonalActivityEntry[] = [];
      for (const doc of activitySnap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const entry = normalizeActivityEntry(doc.id, safeUserId, raw, now);
          if (entry) {
            recentActivity.push(entry);
          }
        }
      }
      recentActivity.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

      const metaData = metaSnap.exists ? metaSnap.data() : undefined;
      const isStarterTemplate =
        isRecord(metaData) && typeof metaData.isStarterTemplate === 'boolean'
          ? metaData.isStarterTemplate
          : false;

      return {
        profileDisplayName: context.displayName,
        roles: [...context.roles],
        activeTenantId: context.activeTenantId,
        activeMembershipCount: context.activeMembershipCount,
        goals,
        todayFocus,
        deadlines,
        recentActivity: recentActivity.slice(0, 10),
        isStarterTemplate,
      };
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to load personal learner dashboard.',
      );
    }
  }

  async toggleFocusItem(
    userId: string,
    itemId: string,
  ): Promise<PersonalFocusItem | null> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeItemId = assertValidWorkspaceId(itemId, 'itemId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const focusRef = userDoc.collection('personalFocus').doc(safeItemId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(focusRef);
        if (!snap.exists) {
          return null;
        }
        const raw = snap.data();
        if (!isRecord(raw)) {
          return null;
        }

        const current = normalizeFocusItem(snap.id, safeUserId, raw);
        if (!current) {
          return null;
        }

        const updated: PersonalFocusItem = {
          ...current,
          completed: !current.completed,
        };

        tx.set(focusRef, updated);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `${updated.completed ? 'Completed' : 'Reopened'} focus block: ${updated.title}`,
          recordedAt: now,
          category: 'practice',
        };
        tx.set(activityRef, activity);

        return updated;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to update personal focus item.',
      );
    }
  }

  async addPersonalGoal(
    userId: string,
    input: AddPersonalGoalInput,
  ): Promise<PersonalGoal> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidGoalInput(input);
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const goalRef = userDoc.collection('personalGoals').doc();
    const activityRef = userDoc.collection('personalActivity').doc();
    const metaRef = userDoc.collection('personalMeta').doc('workspace');
    const now = new Date().toISOString();

    const goal: PersonalGoal = {
      id: goalRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      title: validInput.title,
      targetLabel: validInput.targetLabel,
      progressPercent: 0,
      status: 'active',
      updatedAt: now,
    };

    const activity: PersonalActivityEntry = {
      id: activityRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      summary: `Added personal goal: ${goal.title}`,
      recordedAt: now,
      category: 'plan',
    };

    try {
      const batch = db.batch();
      batch.set(goalRef, goal);
      batch.set(activityRef, activity);
      batch.set(
        metaRef,
        {
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          starterSeeded: true,
          isStarterTemplate: false,
          updatedAt: now,
        },
        { merge: true },
      );
      await batch.commit();
      return goal;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to create personal goal.',
      );
    }
  }

  async listGoals(userId: string): Promise<PersonalGoal[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      const snap = await userDoc.collection('personalGoals').get();
      const goals: PersonalGoal[] = [];
      for (const doc of snap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeGoal(doc.id, safeUserId, raw, now);
          if (item) {
            goals.push(item);
          }
        }
      }
      goals.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return goals;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to list personal goals.',
      );
    }
  }

  async updateGoal(
    userId: string,
    goalId: string,
    patch: UpdatePersonalGoalPatch,
  ): Promise<PersonalGoal | null> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeGoalId = assertValidWorkspaceId(goalId, 'goalId');
    const validPatch = assertValidGoalPatch(patch);
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const goalRef = userDoc.collection('personalGoals').doc(safeGoalId);
    const metaRef = userDoc.collection('personalMeta').doc('workspace');
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(goalRef);
        if (!snap.exists) {
          return null;
        }
        const raw = snap.data();
        if (!isRecord(raw)) {
          return null;
        }

        const current = normalizeGoal(snap.id, safeUserId, raw, now);
        if (!current) {
          return null;
        }

        const updated: PersonalGoal = {
          ...current,
          title: validPatch.title ?? current.title,
          targetLabel: validPatch.targetLabel ?? current.targetLabel,
          progressPercent: validPatch.progressPercent ?? current.progressPercent,
          status: validPatch.status ?? current.status,
          updatedAt: now,
        };

        tx.set(goalRef, updated);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `Updated personal goal "${updated.title}" (${updated.progressPercent}% · ${updated.status})`,
          recordedAt: now,
          category: 'plan',
        };
        tx.set(activityRef, activity);
        tx.set(
          metaRef,
          {
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: safeUserId,
            starterSeeded: true,
            isStarterTemplate: false,
            updatedAt: now,
          },
          { merge: true },
        );

        return updated;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to update personal goal.',
      );
    }
  }

  async deleteGoal(userId: string, goalId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeGoalId = assertValidWorkspaceId(goalId, 'goalId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const goalRef = userDoc.collection('personalGoals').doc(safeGoalId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(goalRef);
        if (!snap.exists) {
          return false;
        }
        const raw = snap.data();
        if (!isRecord(raw)) {
          return false;
        }

        const current = normalizeGoal(snap.id, safeUserId, raw, now);
        if (!current) {
          return false;
        }

        tx.delete(goalRef);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `Removed personal goal: ${current.title}`,
          recordedAt: now,
          category: 'plan',
        };
        tx.set(activityRef, activity);
        return true;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to delete personal goal.',
      );
    }
  }

  async listBookmarks(userId: string): Promise<PersonalBookmark[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      const snap = await userDoc.collection('personalBookmarks').get();
      const bookmarks: PersonalBookmark[] = [];
      for (const doc of snap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeBookmark(doc.id, safeUserId, raw, now);
          if (item) {
            bookmarks.push(item);
          }
        }
      }
      bookmarks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return bookmarks;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to list personal bookmarks.',
      );
    }
  }

  async addBookmark(
    userId: string,
    input: AddPersonalBookmarkInput,
  ): Promise<PersonalBookmark> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidBookmarkInput(input);
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const bookmarkRef = userDoc.collection('personalBookmarks').doc();
    const activityRef = userDoc.collection('personalActivity').doc();
    const metaRef = userDoc.collection('personalMeta').doc('workspace');
    const now = new Date().toISOString();

    const bookmark: PersonalBookmark = {
      id: bookmarkRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      title: validInput.title,
      topicTag: validInput.topicTag,
      resourceKind: validInput.resourceKind,
      ...(validInput.note ? { note: validInput.note } : {}),
      createdAt: now,
    };

    const activity: PersonalActivityEntry = {
      id: activityRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      summary: `Saved personal bookmark: ${bookmark.title}`,
      recordedAt: now,
      category: 'plan',
    };

    try {
      const batch = db.batch();
      batch.set(bookmarkRef, bookmark);
      batch.set(activityRef, activity);
      batch.set(
        metaRef,
        {
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          starterSeeded: true,
          isStarterTemplate: false,
          updatedAt: now,
        },
        { merge: true },
      );
      await batch.commit();
      return bookmark;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to save personal bookmark.',
      );
    }
  }

  async removeBookmark(userId: string, bookmarkId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeBookmarkId = assertValidWorkspaceId(bookmarkId, 'bookmarkId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const bookmarkRef = userDoc
      .collection('personalBookmarks')
      .doc(safeBookmarkId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(bookmarkRef);
        if (!snap.exists) {
          return false;
        }
        const raw = snap.data();
        if (!isRecord(raw)) {
          return false;
        }

        const current = normalizeBookmark(snap.id, safeUserId, raw, now);
        if (!current) {
          return false;
        }

        tx.delete(bookmarkRef);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `Removed personal bookmark: ${current.title}`,
          recordedAt: now,
          category: 'plan',
        };
        tx.set(activityRef, activity);
        return true;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to delete personal bookmark.',
      );
    }
  }

  async listPracticeHistory(
    userId: string,
  ): Promise<PersonalPracticeSession[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      const snap = await userDoc.collection('personalPracticeHistory').get();
      const sessions: PersonalPracticeSession[] = [];
      for (const doc of snap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizePracticeSession(doc.id, safeUserId, raw, now);
          if (item) {
            sessions.push(item);
          }
        }
      }
      sessions.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      return sessions;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to list personal practice history.',
      );
    }
  }

  async listNotes(userId: string): Promise<PersonalNote[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      const snap = await userDoc.collection('personalNotes').get();
      const notes: PersonalNote[] = [];
      for (const doc of snap.docs) {
        const raw = doc.data();
        if (isRecord(raw)) {
          const item = normalizeNote(doc.id, safeUserId, raw, now);
          if (item) {
            notes.push(item);
          }
        }
      }
      notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return notes;
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to list personal notes.',
      );
    }
  }

  async upsertNote(
    userId: string,
    input: UpsertPersonalNoteInput,
  ): Promise<PersonalNote> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidNoteInput(input);
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        let noteRef = validInput.id
          ? userDoc.collection('personalNotes').doc(validInput.id)
          : null;
        let isUpdate = false;
        let existingNote: PersonalNote | null = null;

        if (noteRef) {
          const snap = await tx.get(noteRef);
          if (snap.exists) {
            const raw = snap.data();
            if (isRecord(raw)) {
              existingNote = normalizeNote(snap.id, safeUserId, raw, now);
              if (existingNote) {
                isUpdate = true;
              }
            }
          }
        }

        if (!noteRef || !isUpdate) {
          noteRef = userDoc.collection('personalNotes').doc();
        }

        const note: PersonalNote = {
          id: noteRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          title: validInput.title,
          topicTag: validInput.topicTag,
          body: validInput.body,
          updatedAt: now,
        };

        tx.set(noteRef, note);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `${isUpdate ? 'Updated' : 'Saved'} personal note: ${note.title}`,
          recordedAt: now,
          category: 'plan',
        };
        tx.set(activityRef, activity);

        const metaRef = userDoc.collection('personalMeta').doc('workspace');
        tx.set(
          metaRef,
          {
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: safeUserId,
            starterSeeded: true,
            isStarterTemplate: false,
            updatedAt: now,
          },
          { merge: true },
        );

        return note;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to save personal note.',
      );
    }
  }

  async deleteNote(userId: string, noteId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeNoteId = assertValidWorkspaceId(noteId, 'noteId');
    const db = this.getFirestoreOrThrow();
    const userDoc = db.collection('users').doc(safeUserId);
    const noteRef = userDoc.collection('personalNotes').doc(safeNoteId);
    const now = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(noteRef);
        if (!snap.exists) {
          return false;
        }
        const raw = snap.data();
        if (!isRecord(raw)) {
          return false;
        }

        const current = normalizeNote(snap.id, safeUserId, raw, now);
        if (!current) {
          return false;
        }

        tx.delete(noteRef);

        const activityRef = userDoc.collection('personalActivity').doc();
        const activity: PersonalActivityEntry = {
          id: activityRef.id,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: safeUserId,
          summary: `Removed personal note: ${current.title}`,
          recordedAt: now,
          category: 'plan',
        };
        tx.set(activityRef, activity);
        return true;
      });
    } catch (error) {
      if (error instanceof LearnerWorkspaceRepositoryError) {
        throw error;
      }
      throw new LearnerWorkspaceRepositoryError(
        'WORKSPACE_STORAGE_ERROR',
        'Unable to delete personal note.',
      );
    }
  }
}

