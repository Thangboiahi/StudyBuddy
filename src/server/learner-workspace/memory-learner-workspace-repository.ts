import 'server-only';
import {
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

interface UserWorkspaceBucket {
  goals: PersonalGoal[];
  todayFocus: PersonalFocusItem[];
  deadlines: PersonalDeadlineItem[];
  recentActivity: PersonalActivityEntry[];
  bookmarks: PersonalBookmark[];
  practiceHistory: PersonalPracticeSession[];
  notes: PersonalNote[];
  isStarterTemplate: boolean;
}

function cloneGoal(goal: PersonalGoal): PersonalGoal {
  return { ...goal };
}

function cloneFocus(item: PersonalFocusItem): PersonalFocusItem {
  return { ...item };
}

function cloneDeadline(item: PersonalDeadlineItem): PersonalDeadlineItem {
  return { ...item };
}

function cloneActivity(entry: PersonalActivityEntry): PersonalActivityEntry {
  return { ...entry };
}

function cloneBookmark(bookmark: PersonalBookmark): PersonalBookmark {
  return { ...bookmark };
}

function clonePracticeSession(
  session: PersonalPracticeSession,
): PersonalPracticeSession {
  return { ...session };
}

function cloneNote(note: PersonalNote): PersonalNote {
  return { ...note };
}

export function buildStarterWorkspaceSeed(
  userId: string,
  nowIso: string = new Date().toISOString(),
): UserWorkspaceBucket {
  const nowMs = Date.parse(nowIso);
  const safeBaseMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const oneDayAgoIso = new Date(safeBaseMs - 24 * 60 * 60 * 1000).toISOString();
  const twoDaysAgoIso = new Date(
    safeBaseMs - 2 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const threeDaysAgoIso = new Date(
    safeBaseMs - 3 * 24 * 60 * 60 * 1000,
  ).toISOString();

  return {
    isStarterTemplate: true,
    goals: [
      {
        id: 'starter-goal-foundations',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Build steady daily study habit',
        targetLabel: '4 focused blocks this week',
        progressPercent: 25,
        status: 'active',
        updatedAt: nowIso,
      },
      {
        id: 'starter-goal-review',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Organise core concept revision notes',
        targetLabel: '2 topic summaries completed',
        progressPercent: 50,
        status: 'active',
        updatedAt: nowIso,
      },
    ],
    todayFocus: [
      {
        id: 'starter-focus-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Review active recall flashcards for core concepts',
        topicTag: 'Active Recall',
        scheduledWindow: 'Morning · 09:00',
        estimatedMinutes: 25,
        completed: false,
      },
      {
        id: 'starter-focus-2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Work through 5 targeted practice problems',
        topicTag: 'Problem Solving',
        scheduledWindow: 'Afternoon · 16:30',
        estimatedMinutes: 35,
        completed: false,
      },
      {
        id: 'starter-focus-3',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Update personal error notebook takeaways',
        topicTag: 'Reflection',
        scheduledWindow: 'Evening · 19:30',
        estimatedMinutes: 15,
        completed: true,
      },
    ],
    deadlines: [
      {
        id: 'starter-deadline-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Weekly self-check checkpoint',
        dueLabel: 'In 3 days',
        kind: 'goal_checkpoint',
      },
      {
        id: 'starter-deadline-2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Spaced revision pass #2',
        dueLabel: 'In 5 days',
        kind: 'revision',
      },
    ],
    recentActivity: [
      {
        id: 'starter-activity-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        summary: 'Initialised personal learner workspace starter template.',
        recordedAt: nowIso,
        category: 'account',
      },
    ],
    bookmarks: [
      {
        id: 'starter-bookmark-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Spaced repetition active recall checklist',
        topicTag: 'Study Methods',
        resourceKind: 'guide',
        note: 'Review 24h, 72h, and 7d intervals after each new concept.',
        createdAt: oneDayAgoIso,
      },
      {
        id: 'starter-bookmark-2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Core formula derivation summary sheet',
        topicTag: 'Mathematics',
        resourceKind: 'note',
        note: 'Keep edge-case boundary checks highlighted for quick pre-practice review.',
        createdAt: twoDaysAgoIso,
      },
      {
        id: 'starter-bookmark-3',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Multi-step reasoning worked example #4',
        topicTag: 'Problem Solving',
        resourceKind: 'question',
        createdAt: threeDaysAgoIso,
      },
    ],
    practiceHistory: [
      {
        id: 'starter-session-1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        topicTag: 'Active Recall',
        mode: 'revision',
        scoreSummary: '14 / 16 cards recalled confidently',
        completedAt: oneDayAgoIso,
        durationMinutes: 22,
      },
      {
        id: 'starter-session-2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        topicTag: 'Problem Solving',
        mode: 'practice',
        scoreSummary: '8 / 10 untimed problems solved',
        completedAt: twoDaysAgoIso,
        durationMinutes: 35,
      },
      {
        id: 'starter-session-3',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        topicTag: 'Core Concepts',
        mode: 'self_check',
        scoreSummary: '9 / 10 self-check questions verified',
        completedAt: threeDaysAgoIso,
        durationMinutes: 18,
      },
    ],
    notes: [
      {
        id: 'starter-note-retrieval',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Active recall vs passive re-reading',
        topicTag: 'Study Methods',
        body: 'Retrieval practice produces far stronger retention than highlighting or re-reading. Test yourself before checking the notes.',
        updatedAt: oneDayAgoIso,
      },
      {
        id: 'starter-note-calculus',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: userId,
        title: 'Fundamental Theorem of Calculus cheat sheet',
        topicTag: 'Mathematics',
        body: 'Part 1: If f is continuous, F(x) = int_a^x f(t)dt is continuous and differentiable with F\'(x) = f(x). Part 2: int_a^b f(x)dx = F(b) - F(a).',
        updatedAt: twoDaysAgoIso,
      },
    ],
  };
}

/**
 * Isolated in-memory LearnerWorkspaceRepository keyed strictly by `ownerUserId`.
 * Never shared across users or used silently as a fallback when Firestore is unconfigured.
 */
export class MemoryLearnerWorkspaceRepository
  implements LearnerWorkspaceRepository
{
  readonly providerName = 'memory';
  private readonly buckets = new Map<string, UserWorkspaceBucket>();
  private goalCounter = 0;
  private activityCounter = 0;
  private bookmarkCounter = 0;
  private noteCounter = 0;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.buckets.clear();
    this.goalCounter = 0;
    this.activityCounter = 0;
    this.bookmarkCounter = 0;
    this.noteCounter = 0;
  }

  seedUserWorkspace(
    userId: string,
    partial: Partial<UserWorkspaceBucket>,
  ): void {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    this.buckets.set(safeUserId, {
      goals: (partial.goals ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      todayFocus: (partial.todayFocus ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      deadlines: (partial.deadlines ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      recentActivity: (partial.recentActivity ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      bookmarks: (partial.bookmarks ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      practiceHistory: (partial.practiceHistory ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      notes: (partial.notes ?? []).map((item) => ({
        ...item,
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: safeUserId,
      })),
      isStarterTemplate: partial.isStarterTemplate ?? false,
    });
  }

  private getOrSeedBucket(userId: string): UserWorkspaceBucket {
    const existing = this.buckets.get(userId);
    if (existing) {
      return existing;
    }
    const seeded = buildStarterWorkspaceSeed(userId);
    this.buckets.set(userId, seeded);
    return seeded;
  }

  private recordActivity(
    bucket: UserWorkspaceBucket,
    userId: string,
    summary: string,
    category: PersonalActivityEntry['category'],
    nowIso: string,
  ): void {
    this.activityCounter += 1;
    bucket.recentActivity.unshift({
      id: `activity-${this.activityCounter}`,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: userId,
      summary,
      recordedAt: nowIso,
      category,
    });
    bucket.recentActivity = bucket.recentActivity.slice(0, 10);
  }

  async getDashboardData(
    userId: string,
    context: LearnerDashboardContext,
  ): Promise<LearnerDashboardData> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const bucket = this.getOrSeedBucket(safeUserId);

    return {
      profileDisplayName: context.displayName,
      roles: [...context.roles],
      activeTenantId: context.activeTenantId,
      activeMembershipCount: context.activeMembershipCount,
      goals: bucket.goals
        .filter(
          (goal) =>
            goal.ownerUserId === safeUserId &&
            goal.workspaceScope === 'personal',
        )
        .map(cloneGoal),
      todayFocus: bucket.todayFocus
        .filter(
          (item) =>
            item.ownerUserId === safeUserId &&
            item.workspaceScope === 'personal',
        )
        .map(cloneFocus),
      deadlines: bucket.deadlines
        .filter(
          (item) =>
            item.ownerUserId === safeUserId &&
            item.workspaceScope === 'personal',
        )
        .map(cloneDeadline),
      recentActivity: bucket.recentActivity
        .filter(
          (item) =>
            item.ownerUserId === safeUserId &&
            item.workspaceScope === 'personal',
        )
        .map(cloneActivity),
      isStarterTemplate: bucket.isStarterTemplate,
    };
  }

  async toggleFocusItem(
    userId: string,
    itemId: string,
  ): Promise<PersonalFocusItem | null> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeItemId = assertValidWorkspaceId(itemId, 'itemId');
    const bucket = this.buckets.get(safeUserId);
    if (!bucket) {
      return null;
    }

    const index = bucket.todayFocus.findIndex(
      (item) =>
        item.id === safeItemId &&
        item.ownerUserId === safeUserId &&
        item.workspaceScope === 'personal',
    );
    if (index === -1) {
      return null;
    }

    const current = bucket.todayFocus[index];
    if (!current) {
      return null;
    }

    const updated: PersonalFocusItem = {
      ...current,
      completed: !current.completed,
    };
    bucket.todayFocus[index] = updated;

    this.recordActivity(
      bucket,
      safeUserId,
      `${updated.completed ? 'Completed' : 'Reopened'} focus block: ${updated.title}`,
      'practice',
      new Date().toISOString(),
    );

    return cloneFocus(updated);
  }

  async addPersonalGoal(
    userId: string,
    input: AddPersonalGoalInput,
  ): Promise<PersonalGoal> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidGoalInput(input);
    const bucket = this.getOrSeedBucket(safeUserId);
    const now = new Date().toISOString();
    this.goalCounter += 1;

    const goal: PersonalGoal = {
      id: `goal-${this.goalCounter}`,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      title: validInput.title,
      targetLabel: validInput.targetLabel,
      progressPercent: 0,
      status: 'active',
      updatedAt: now,
    };

    bucket.goals.unshift(goal);
    bucket.isStarterTemplate = false;

    this.recordActivity(
      bucket,
      safeUserId,
      `Added personal goal: ${goal.title}`,
      'plan',
      now,
    );

    return cloneGoal(goal);
  }

  async listGoals(userId: string): Promise<PersonalGoal[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const bucket = this.getOrSeedBucket(safeUserId);

    return bucket.goals
      .filter(
        (goal) =>
          goal.ownerUserId === safeUserId &&
          goal.workspaceScope === 'personal',
      )
      .map(cloneGoal);
  }

  async updateGoal(
    userId: string,
    goalId: string,
    patch: UpdatePersonalGoalPatch,
  ): Promise<PersonalGoal | null> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeGoalId = assertValidWorkspaceId(goalId, 'goalId');
    const validPatch = assertValidGoalPatch(patch);
    const bucket = this.buckets.get(safeUserId);
    if (!bucket) {
      return null;
    }

    const index = bucket.goals.findIndex(
      (goal) =>
        goal.id === safeGoalId &&
        goal.ownerUserId === safeUserId &&
        goal.workspaceScope === 'personal',
    );
    if (index === -1) {
      return null;
    }

    const current = bucket.goals[index];
    if (!current) {
      return null;
    }

    const now = new Date().toISOString();
    const updated: PersonalGoal = {
      ...current,
      title: validPatch.title ?? current.title,
      targetLabel: validPatch.targetLabel ?? current.targetLabel,
      progressPercent: validPatch.progressPercent ?? current.progressPercent,
      status: validPatch.status ?? current.status,
      updatedAt: now,
    };

    bucket.goals[index] = updated;
    bucket.isStarterTemplate = false;

    this.recordActivity(
      bucket,
      safeUserId,
      `Updated personal goal "${updated.title}" (${updated.progressPercent}% · ${updated.status})`,
      'plan',
      now,
    );

    return cloneGoal(updated);
  }

  async deleteGoal(userId: string, goalId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeGoalId = assertValidWorkspaceId(goalId, 'goalId');
    const bucket = this.buckets.get(safeUserId);
    if (!bucket) {
      return false;
    }

    const index = bucket.goals.findIndex(
      (goal) =>
        goal.id === safeGoalId &&
        goal.ownerUserId === safeUserId &&
        goal.workspaceScope === 'personal',
    );
    if (index === -1) {
      return false;
    }

    const [removed] = bucket.goals.splice(index, 1);
    bucket.isStarterTemplate = false;

    if (removed) {
      this.recordActivity(
        bucket,
        safeUserId,
        `Removed personal goal: ${removed.title}`,
        'plan',
        new Date().toISOString(),
      );
    }

    return true;
  }

  async listBookmarks(userId: string): Promise<PersonalBookmark[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const bucket = this.getOrSeedBucket(safeUserId);

    return bucket.bookmarks
      .filter(
        (bookmark) =>
          bookmark.ownerUserId === safeUserId &&
          bookmark.workspaceScope === 'personal',
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(cloneBookmark);
  }

  async addBookmark(
    userId: string,
    input: AddPersonalBookmarkInput,
  ): Promise<PersonalBookmark> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidBookmarkInput(input);
    const bucket = this.getOrSeedBucket(safeUserId);
    const now = new Date().toISOString();
    this.bookmarkCounter += 1;

    const bookmark: PersonalBookmark = {
      id: `bookmark-${this.bookmarkCounter}`,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      title: validInput.title,
      topicTag: validInput.topicTag,
      resourceKind: validInput.resourceKind,
      ...(validInput.note ? { note: validInput.note } : {}),
      createdAt: now,
    };

    bucket.bookmarks.unshift(bookmark);
    bucket.isStarterTemplate = false;

    this.recordActivity(
      bucket,
      safeUserId,
      `Saved personal bookmark: ${bookmark.title}`,
      'plan',
      now,
    );

    return cloneBookmark(bookmark);
  }

  async removeBookmark(userId: string, bookmarkId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeBookmarkId = assertValidWorkspaceId(bookmarkId, 'bookmarkId');
    const bucket = this.buckets.get(safeUserId);
    if (!bucket) {
      return false;
    }

    const index = bucket.bookmarks.findIndex(
      (bookmark) =>
        bookmark.id === safeBookmarkId &&
        bookmark.ownerUserId === safeUserId &&
        bookmark.workspaceScope === 'personal',
    );
    if (index === -1) {
      return false;
    }

    const [removed] = bucket.bookmarks.splice(index, 1);
    bucket.isStarterTemplate = false;

    if (removed) {
      this.recordActivity(
        bucket,
        safeUserId,
        `Removed personal bookmark: ${removed.title}`,
        'plan',
        new Date().toISOString(),
      );
    }

    return true;
  }

  async listPracticeHistory(
    userId: string,
  ): Promise<PersonalPracticeSession[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const bucket = this.getOrSeedBucket(safeUserId);

    return bucket.practiceHistory
      .filter(
        (session) =>
          session.ownerUserId === safeUserId &&
          session.workspaceScope === 'personal',
      )
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .map(clonePracticeSession);
  }

  async listNotes(userId: string): Promise<PersonalNote[]> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const bucket = this.getOrSeedBucket(safeUserId);

    return bucket.notes
      .filter(
        (note) =>
          note.ownerUserId === safeUserId &&
          note.workspaceScope === 'personal',
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(cloneNote);
  }

  async upsertNote(
    userId: string,
    input: UpsertPersonalNoteInput,
  ): Promise<PersonalNote> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const validInput = assertValidNoteInput(input);
    const bucket = this.getOrSeedBucket(safeUserId);
    const now = new Date().toISOString();

    if (validInput.id) {
      const index = bucket.notes.findIndex(
        (note) =>
          note.id === validInput.id &&
          note.ownerUserId === safeUserId &&
          note.workspaceScope === 'personal',
      );

      if (index !== -1) {
        const existing = bucket.notes[index];
        if (existing) {
          const updated: PersonalNote = {
            ...existing,
            title: validInput.title,
            topicTag: validInput.topicTag,
            body: validInput.body,
            updatedAt: now,
          };

          bucket.notes[index] = updated;
          bucket.isStarterTemplate = false;

          this.recordActivity(
            bucket,
            safeUserId,
            `Updated personal note: ${updated.title}`,
            'plan',
            now,
          );

          return cloneNote(updated);
        }
      }
    }

    this.noteCounter += 1;
    const noteId = `note-${this.noteCounter}`;

    const newNote: PersonalNote = {
      id: noteId,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      title: validInput.title,
      topicTag: validInput.topicTag,
      body: validInput.body,
      updatedAt: now,
    };

    bucket.notes.unshift(newNote);
    bucket.isStarterTemplate = false;

    this.recordActivity(
      bucket,
      safeUserId,
      `Saved personal note: ${newNote.title}`,
      'plan',
      now,
    );

    return cloneNote(newNote);
  }

  async deleteNote(userId: string, noteId: string): Promise<boolean> {
    const safeUserId = assertValidWorkspaceId(userId, 'userId');
    const safeNoteId = assertValidWorkspaceId(noteId, 'noteId');
    const bucket = this.buckets.get(safeUserId);
    if (!bucket) {
      return false;
    }

    const index = bucket.notes.findIndex(
      (note) =>
        note.id === safeNoteId &&
        note.ownerUserId === safeUserId &&
        note.workspaceScope === 'personal',
    );
    if (index === -1) {
      return false;
    }

    const [removed] = bucket.notes.splice(index, 1);
    bucket.isStarterTemplate = false;

    if (removed) {
      this.recordActivity(
        bucket,
        safeUserId,
        `Removed personal note: ${removed.title}`,
        'plan',
        new Date().toISOString(),
      );
    }

    return true;
  }
}

