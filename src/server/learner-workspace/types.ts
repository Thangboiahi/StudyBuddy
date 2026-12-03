import 'server-only';

export type WorkspaceErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_WORKSPACE_INPUT'
  | 'WORKSPACE_ACCESS_DENIED'
  | 'WORKSPACE_STORAGE_ERROR';

export class LearnerWorkspaceError extends Error {
  constructor(
    public readonly code: WorkspaceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LearnerWorkspaceError';
  }
}

export { LearnerWorkspaceError as LearnerWorkspaceRepositoryError };

export type PersonalGoalStatus = 'active' | 'completed' | 'paused';

export interface PersonalGoal {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  title: string;
  targetLabel: string;
  progressPercent: number;
  status: PersonalGoalStatus;
  updatedAt: string;
}

export interface PersonalFocusItem {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  title: string;
  topicTag: string;
  scheduledWindow: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface PersonalDeadlineItem {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  title: string;
  dueLabel: string;
  kind: 'goal_checkpoint' | 'revision' | 'self_assessment';
}

export interface PersonalActivityEntry {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  summary: string;
  recordedAt: string;
  category: 'plan' | 'practice' | 'account';
}

export type PersonalBookmarkResourceKind =
  | 'note'
  | 'topic'
  | 'question'
  | 'guide';

export interface PersonalBookmark {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  title: string;
  topicTag: string;
  resourceKind: PersonalBookmarkResourceKind;
  note?: string;
  createdAt: string;
}

export type PersonalPracticeMode = 'practice' | 'revision' | 'self_check';

export interface PersonalPracticeSession {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  topicTag: string;
  mode: PersonalPracticeMode;
  scoreSummary: string;
  completedAt: string;
  durationMinutes: number;
}

export interface PersonalNote {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  title: string;
  topicTag: string;
  body: string;
  updatedAt: string;
}

export interface LearnerDashboardContext {
  displayName: string;
  roles: string[];
  activeTenantId: string | null;
  activeMembershipCount: number;
}

export interface LearnerDashboardData {
  profileDisplayName: string;
  roles: string[];
  activeTenantId: string | null;
  activeMembershipCount: number;
  goals: PersonalGoal[];
  todayFocus: PersonalFocusItem[];
  deadlines: PersonalDeadlineItem[];
  recentActivity: PersonalActivityEntry[];
  isStarterTemplate: boolean;
}

export interface AddPersonalGoalInput {
  title: string;
  targetLabel: string;
}

export interface UpdatePersonalGoalPatch {
  progressPercent?: number;
  status?: PersonalGoalStatus;
  title?: string;
  targetLabel?: string;
}

export interface AddPersonalBookmarkInput {
  title: string;
  topicTag: string;
  resourceKind: PersonalBookmarkResourceKind;
  note?: string;
}

export interface UpsertPersonalNoteInput {
  id?: string;
  title: string;
  topicTag: string;
  body: string;
}

export interface LearnerWorkspaceRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  getDashboardData(
    userId: string,
    context: LearnerDashboardContext,
  ): Promise<LearnerDashboardData>;
  toggleFocusItem(
    userId: string,
    itemId: string,
  ): Promise<PersonalFocusItem | null>;
  addPersonalGoal(
    userId: string,
    input: AddPersonalGoalInput,
  ): Promise<PersonalGoal>;
  listGoals(userId: string): Promise<PersonalGoal[]>;
  updateGoal(
    userId: string,
    goalId: string,
    patch: UpdatePersonalGoalPatch,
  ): Promise<PersonalGoal | null>;
  deleteGoal(userId: string, goalId: string): Promise<boolean>;
  listBookmarks(userId: string): Promise<PersonalBookmark[]>;
  addBookmark(
    userId: string,
    input: AddPersonalBookmarkInput,
  ): Promise<PersonalBookmark>;
  removeBookmark(userId: string, bookmarkId: string): Promise<boolean>;
  listPracticeHistory(userId: string): Promise<PersonalPracticeSession[]>;
  listNotes(userId: string): Promise<PersonalNote[]>;
  upsertNote(
    userId: string,
    input: UpsertPersonalNoteInput,
  ): Promise<PersonalNote>;
  deleteNote(userId: string, noteId: string): Promise<boolean>;
}

const VALID_GOAL_STATUSES = new Set<PersonalGoalStatus>([
  'active',
  'completed',
  'paused',
]);

const VALID_BOOKMARK_KINDS = new Set<PersonalBookmarkResourceKind>([
  'note',
  'topic',
  'question',
  'guide',
]);

export function assertValidWorkspaceId(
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
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      `Invalid personal workspace ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidGoalInput(
  input: AddPersonalGoalInput,
): AddPersonalGoalInput {
  const title = input.title.trim();
  const targetLabel = input.targetLabel.trim();

  if (title.length < 1 || title.length > 120) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Goal title must be between 1 and 120 characters.',
    );
  }
  if (targetLabel.length < 1 || targetLabel.length > 120) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Goal target label must be between 1 and 120 characters.',
    );
  }

  return { title, targetLabel };
}

export function assertValidGoalPatch(
  patch: UpdatePersonalGoalPatch,
): UpdatePersonalGoalPatch {
  const normalized: UpdatePersonalGoalPatch = {};

  if (patch.progressPercent !== undefined) {
    if (
      typeof patch.progressPercent !== 'number' ||
      !Number.isFinite(patch.progressPercent) ||
      patch.progressPercent < 0 ||
      patch.progressPercent > 100
    ) {
      throw new LearnerWorkspaceError(
        'INVALID_WORKSPACE_INPUT',
        'Goal progress must be a number between 0 and 100.',
      );
    }
    normalized.progressPercent = Math.round(patch.progressPercent);
  }

  if (patch.status !== undefined) {
    if (!VALID_GOAL_STATUSES.has(patch.status)) {
      throw new LearnerWorkspaceError(
        'INVALID_WORKSPACE_INPUT',
        'Invalid goal status.',
      );
    }
    normalized.status = patch.status;
  }

  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (title.length < 1 || title.length > 120) {
      throw new LearnerWorkspaceError(
        'INVALID_WORKSPACE_INPUT',
        'Goal title must be between 1 and 120 characters.',
      );
    }
    normalized.title = title;
  }

  if (patch.targetLabel !== undefined) {
    const targetLabel = patch.targetLabel.trim();
    if (targetLabel.length < 1 || targetLabel.length > 120) {
      throw new LearnerWorkspaceError(
        'INVALID_WORKSPACE_INPUT',
        'Goal target label must be between 1 and 120 characters.',
      );
    }
    normalized.targetLabel = targetLabel;
  }

  if (
    normalized.progressPercent === undefined &&
    normalized.status === undefined &&
    normalized.title === undefined &&
    normalized.targetLabel === undefined
  ) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'At least one goal field must be provided to update.',
    );
  }

  return normalized;
}

export function assertValidBookmarkInput(
  input: AddPersonalBookmarkInput,
): AddPersonalBookmarkInput {
  const title = input.title.trim();
  const topicTag = input.topicTag.trim();
  const rawNote = input.note?.trim();

  if (title.length < 1 || title.length > 120) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Bookmark title must be between 1 and 120 characters.',
    );
  }
  if (topicTag.length < 1 || topicTag.length > 60) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Bookmark topic tag must be between 1 and 60 characters.',
    );
  }
  if (!VALID_BOOKMARK_KINDS.has(input.resourceKind)) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Invalid bookmark resource kind.',
    );
  }
  if (rawNote !== undefined && rawNote.length > 400) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Bookmark note must be 400 characters or fewer.',
    );
  }

  return rawNote && rawNote.length > 0
    ? {
        title,
        topicTag,
        resourceKind: input.resourceKind,
        note: rawNote,
      }
    : {
        title,
        topicTag,
        resourceKind: input.resourceKind,
      };
}

export function assertValidNoteInput(
  input: UpsertPersonalNoteInput,
): UpsertPersonalNoteInput {
  const title = input.title.trim();
  const topicTag = input.topicTag.trim();
  const body = input.body.trim();

  if (title.length < 1 || title.length > 120) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Note title must be between 1 and 120 characters.',
    );
  }
  if (topicTag.length < 1 || topicTag.length > 60) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Note topic tag must be between 1 and 60 characters.',
    );
  }
  if (body.length < 1 || body.length > 10000) {
    throw new LearnerWorkspaceError(
      'INVALID_WORKSPACE_INPUT',
      'Note body must be between 1 and 10,000 characters.',
    );
  }

  const id = input.id ? assertValidWorkspaceId(input.id, 'noteId') : undefined;

  return id ? { id, title, topicTag, body } : { title, topicTag, body };
}
