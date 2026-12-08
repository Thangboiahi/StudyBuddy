'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon, type WorkspaceIconId } from '@/components/layout/WorkspaceIcons';
import { useOptionalOnboarding } from '@/components/onboarding';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Collapsible,
  Input,
  MasteryBar,
  MetricStatTile,
  ProgressRing,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import {
  ActionDrawerForm,
  CompactFilterBar,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface PersonalGoalView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly targetLabel: string;
  readonly progressPercent: number;
  readonly status: 'active' | 'completed' | 'paused';
  readonly updatedAt: string;
}

export interface PersonalFocusItemView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly scheduledWindow: string;
  readonly estimatedMinutes: number;
  readonly completed: boolean;
}

export interface PersonalDeadlineItemView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly dueLabel: string;
  readonly kind: 'goal_checkpoint' | 'revision' | 'self_assessment';
}

export interface PersonalActivityEntryView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly summary: string;
  readonly recordedAt: string;
  readonly category: 'plan' | 'practice' | 'account';
}

export interface PersonalNoteSummaryView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly body: string;
  readonly updatedAt: string;
}

export type PersonalBookmarkKindView = 'note' | 'topic' | 'question' | 'guide';

export interface PersonalBookmarkSummaryView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly resourceKind: PersonalBookmarkKindView;
  readonly note?: string;
  readonly createdAt: string;
}

export interface LearnerDashboardDataView {
  readonly profileDisplayName: string;
  readonly roles: readonly string[];
  readonly activeTenantId: string | null;
  readonly activeMembershipCount: number;
  readonly goals: readonly PersonalGoalView[];
  readonly todayFocus: readonly PersonalFocusItemView[];
  readonly deadlines: readonly PersonalDeadlineItemView[];
  readonly recentActivity: readonly PersonalActivityEntryView[];
  readonly isStarterTemplate: boolean;
}

export interface LearnerInstitutionLink {
  readonly institutionId: string;
  readonly institutionName: string;
}

export interface LearnerAccountContextMeta {
  readonly userId: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly allowedWorkspaces: readonly string[];
  readonly activeInstitutions: readonly LearnerInstitutionLink[];
}

export interface LearnerDashboardViewProps {
  readonly initialDashboard: LearnerDashboardDataView | null;
  readonly initialNotes?: readonly PersonalNoteSummaryView[];
  readonly initialBookmarks?: readonly PersonalBookmarkSummaryView[];
  readonly accountMeta: LearnerAccountContextMeta;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

type FeedFilterMode = 'all' | 'notes' | 'bookmarks';
type QuickCaptureMode = 'note' | 'bookmark';

const DEADLINE_KIND_LABELS: Record<PersonalDeadlineItemView['kind'], string> = {
  goal_checkpoint: 'Goal Checkpoint',
  revision: 'Revision',
  self_assessment: 'Self-Assessment',
};

const ACTIVITY_CATEGORY_LABELS: Record<
  PersonalActivityEntryView['category'],
  string
> = {
  plan: 'Plan',
  practice: 'Practice',
  account: 'Account',
};

const CORE_NEXT_ACTIONS: readonly {
  readonly href: string;
  readonly title: string;
  readonly description: string;
  readonly iconId: WorkspaceIconId;
  readonly badge?: string;
}[] = [
  {
    href: '/app/planner',
    title: 'Study Planner',
    description: 'Manage your daily agenda, Error Notebook, and calendar sync.',
    iconId: 'calendar',
  },
  {
    href: '/app/progress',
    title: 'Progress & Mastery',
    description: 'Compare schedule coverage against measured test mastery.',
    iconId: 'chart',
  },
  {
    href: '/app/prompt-studio',
    title: 'Prompt Studio',
    description: 'Draft structured prompts for external AI without spending credits.',
    iconId: 'sparkles',
    badge: '0 Credits',
  },
  {
    href: '/app/exams',
    title: 'Timed Practice & Exams',
    description: 'Run practice drills or timed mocks with server-authoritative timing.',
    iconId: 'timer',
  },
];

const WORKSPACE_SHORTCUT_TILES: readonly {
  readonly href: string;
  readonly label: string;
  readonly caption: string;
  readonly iconId: WorkspaceIconId;
}[] = [
  { href: '/app/goals', label: 'Personal Goals', caption: 'Targets & milestones', iconId: 'target' },
  { href: '/app/syllabus', label: 'Syllabus Explorer', caption: 'Curriculum tree', iconId: 'book' },
  { href: '/app/resources', label: 'Resource Library', caption: 'Mapped materials', iconId: 'library' },
  { href: '/app/imports', label: 'JSON Import Centre', caption: 'Validate drafts', iconId: 'upload' },
  { href: '/app/bookmarks', label: 'Saved Bookmarks', caption: 'Quick references', iconId: 'bookmark' },
  { href: '/app/history', label: 'Practice History', caption: 'Session log', iconId: 'history' },
  { href: '/app/notes', label: 'Personal Notes', caption: 'Private reflections', iconId: 'notes' },
  { href: '/app/account', label: 'Account & Preferences', caption: 'Roles & privacy', iconId: 'user' },
];

function formatShortTimestamp(isoString: string): string {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) {
    return 'Just now';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
}

export function LearnerDashboardView({
  initialDashboard,
  initialNotes = [],
  initialBookmarks = [],
  accountMeta,
  persistenceConfigured = true,
  initialError = null,
}: LearnerDashboardViewProps) {
  const { pushToast } = useToast();
  const onboarding = useOptionalOnboarding();

  const [dashboard, setDashboard] = useState<LearnerDashboardDataView | null>(
    initialDashboard,
  );
  const [notes, setNotes] = useState<readonly PersonalNoteSummaryView[]>(initialNotes);
  const [bookmarks, setBookmarks] =
    useState<readonly PersonalBookmarkSummaryView[]>(initialBookmarks);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  // Progressive disclosure drawers
  const [isGoalDrawerOpen, setIsGoalDrawerOpen] = useState(false);
  const [isCaptureDrawerOpen, setIsCaptureDrawerOpen] = useState(false);
  const [captureMode, setCaptureMode] = useState<QuickCaptureMode>('note');

  // Add Goal form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalTitleError, setGoalTitleError] = useState<string | undefined>(
    undefined,
  );
  const [goalTargetError, setGoalTargetError] = useState<string | undefined>(
    undefined,
  );
  const [isCreatingGoal, setIsCreatingGoal] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  // Quick Note / Bookmark form state
  const [captureTitle, setCaptureTitle] = useState('');
  const [captureTopicTag, setCaptureTopicTag] = useState('');
  const [captureBody, setCaptureBody] = useState('');
  const [captureBookmarkKind, setCaptureBookmarkKind] =
    useState<PersonalBookmarkKindView>('topic');
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [isSavingCapture, setIsSavingCapture] = useState(false);

  // Notes & Bookmarks feed state
  const [feedFilter, setFeedFilter] = useState<FeedFilterMode>('all');
  const [feedQuery, setFeedQuery] = useState('');
  const [deletingFeedId, setDeletingFeedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const syncOnlineStatus = () => {
      setIsOffline(!window.navigator.onLine);
    };

    syncOnlineStatus();
    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);

    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  const filteredFeedItems = useMemo(() => {
    const query = feedQuery.trim().toLowerCase();
    const combined: Array<{
      readonly kind: 'note' | 'bookmark';
      readonly id: string;
      readonly title: string;
      readonly topicTag: string;
      readonly preview: string;
      readonly meta: string;
      readonly sortDate: string;
    }> = [];

    if (feedFilter === 'all' || feedFilter === 'notes') {
      for (const note of notes) {
        combined.push({
          kind: 'note',
          id: note.id,
          title: note.title,
          topicTag: note.topicTag,
          preview: note.body,
          meta: formatShortTimestamp(note.updatedAt),
          sortDate: note.updatedAt,
        });
      }
    }

    if (feedFilter === 'all' || feedFilter === 'bookmarks') {
      for (const bm of bookmarks) {
        combined.push({
          kind: 'bookmark',
          id: bm.id,
          title: bm.title,
          topicTag: bm.topicTag,
          preview: bm.note ?? `Saved ${bm.resourceKind} reference`,
          meta: bm.resourceKind,
          sortDate: bm.createdAt,
        });
      }
    }

    const sorted = combined.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    if (!query) {
      return sorted;
    }

    return sorted.filter((item) =>
      `${item.title} ${item.topicTag} ${item.preview}`.toLowerCase().includes(query),
    );
  }, [notes, bookmarks, feedFilter, feedQuery]);

  async function handleRefreshDashboard() {
    if (isRefreshing) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description:
          'Reconnect to refresh your personal learner workspace from the server.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const [dashRes, notesRes, bookmarksRes] = await Promise.all([
        fetch('/api/workspace/learner/dashboard', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
        fetch('/api/workspace/learner/notes', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
        fetch('/api/workspace/learner/bookmarks', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
      ]);

      const payload = (await dashRes.json().catch(() => ({}))) as {
        dashboard?: LearnerDashboardDataView;
      } & ApiErrorPayload;

      if (!dashRes.ok || !payload.dashboard) {
        throw new Error(
          payload.error?.message ??
            'Unable to refresh your personal learner workspace.',
        );
      }

      setDashboard(payload.dashboard);
      if (notesRes.ok) {
        const notesPayload = (await notesRes.json().catch(() => ({}))) as {
          notes?: PersonalNoteSummaryView[];
        };
        if (notesPayload.notes) {
          setNotes(notesPayload.notes);
        }
      }
      if (bookmarksRes.ok) {
        const bookmarksPayload = (await bookmarksRes.json().catch(() => ({}))) as {
          bookmarks?: PersonalBookmarkSummaryView[];
        };
        if (bookmarksPayload.bookmarks) {
          setBookmarks(bookmarksPayload.bookmarks);
        }
      }
      setIsOffline(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to load personal learner workspace.';
      setLoadError(message);
      pushToast({
        variant: 'danger',
        title: 'Refresh failed',
        description: message,
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleToggleFocusItem(itemId: string) {
    if (!dashboard || togglingItemId) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to save focus checklist updates.',
      });
      return;
    }

    const previousFocus = dashboard.todayFocus;
    const optimisticFocus = previousFocus.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item,
    );

    setTogglingItemId(itemId);
    setDashboard({
      ...dashboard,
      todayFocus: optimisticFocus,
    });

    try {
      const response = await fetch('/api/workspace/learner/focus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ itemId }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        item?: PersonalFocusItemView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.item) {
        throw new Error(
          payload.error?.message ?? 'Could not update focus item status.',
        );
      }

      const confirmedItem = payload.item;
      setDashboard((current) => {
        if (!current) {
          return current;
        }
        return {
          ...current,
          todayFocus: current.todayFocus.map((entry) =>
            entry.id === confirmedItem.id ? confirmedItem : entry,
          ),
        };
      });
    } catch (error) {
      setDashboard((current) =>
        current
          ? {
              ...current,
              todayFocus: previousFocus,
            }
          : current,
      );
      pushToast({
        variant: 'danger',
        title: 'Focus update failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to update focus item. Reverted to last saved state.',
      });
    } finally {
      setTogglingItemId(null);
    }
  }

  async function handleCreateGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingGoal) {
      return;
    }

    const trimmedTitle = goalTitle.trim();
    const trimmedTarget = goalTarget.trim();

    let hasFieldError = false;
    if (trimmedTitle.length < 1 || trimmedTitle.length > 120) {
      setGoalTitleError('Enter a goal title between 1 and 120 characters.');
      hasFieldError = true;
    } else {
      setGoalTitleError(undefined);
    }

    if (trimmedTarget.length < 1 || trimmedTarget.length > 120) {
      setGoalTargetError('Enter a target label between 1 and 120 characters.');
      hasFieldError = true;
    } else {
      setGoalTargetError(undefined);
    }

    if (hasFieldError) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect before creating a new personal goal.',
      });
      return;
    }

    setIsCreatingGoal(true);
    try {
      const response = await fetch('/api/workspace/learner/goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          targetLabel: trimmedTarget,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        goal?: PersonalGoalView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.goal) {
        throw new Error(
          payload.error?.message ?? 'Could not save new personal goal.',
        );
      }

      const createdGoal = payload.goal;
      setDashboard((current) => {
        if (!current) {
          return current;
        }
        const activityEntry: PersonalActivityEntryView = {
          id: `local-activity-${createdGoal.id}`,
          schemaVersion: 1,
          workspaceScope: 'personal',
          ownerUserId: createdGoal.ownerUserId,
          summary: `Added personal goal: ${createdGoal.title}`,
          recordedAt: createdGoal.updatedAt,
          category: 'plan',
        };
        return {
          ...current,
          isStarterTemplate: false,
          goals: [createdGoal, ...current.goals],
          recentActivity: [activityEntry, ...current.recentActivity].slice(
            0,
            10,
          ),
        };
      });

      setGoalTitle('');
      setGoalTarget('');
      setIsGoalDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Personal goal saved',
        description: 'Stored privately in your personal space.',
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Goal creation failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to create personal goal.',
      });
    } finally {
      setIsCreatingGoal(false);
    }
  }

  function openQuickCapture(mode: QuickCaptureMode) {
    setCaptureMode(mode);
    setCaptureError(null);
    setCaptureTitle('');
    setCaptureTopicTag('');
    setCaptureBody('');
    setCaptureBookmarkKind('topic');
    setIsCaptureDrawerOpen(true);
  }

  async function handleSaveQuickCapture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingCapture) {
      return;
    }

    const title = captureTitle.trim();
    const topicTag = captureTopicTag.trim();
    const body = captureBody.trim();

    if (!title || !topicTag) {
      setCaptureError('Title and topic tag are required.');
      return;
    }
    if (captureMode === 'note' && !body) {
      setCaptureError('Write a brief study note before saving.');
      return;
    }

    setCaptureError(null);
    setIsSavingCapture(true);
    try {
      if (captureMode === 'note') {
        const response = await fetch('/api/workspace/learner/notes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
          body: JSON.stringify({ title, topicTag, body }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          note?: PersonalNoteSummaryView;
        } & ApiErrorPayload;
        if (!response.ok || !payload.note) {
          throw new Error(
            payload.error?.message ?? 'Unable to save personal note.',
          );
        }
        setNotes((prev) => [payload.note!, ...prev]);
        pushToast({
          variant: 'success',
          title: 'Personal note saved',
          description: `"${payload.note.title}" saved privately to your account.`,
        });
      } else {
        const response = await fetch('/api/workspace/learner/bookmarks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
          body: JSON.stringify({
            title,
            topicTag,
            resourceKind: captureBookmarkKind,
            ...(body ? { note: body } : {}),
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          bookmark?: PersonalBookmarkSummaryView;
        } & ApiErrorPayload;
        if (!response.ok || !payload.bookmark) {
          throw new Error(
            payload.error?.message ?? 'Unable to save personal bookmark.',
          );
        }
        setBookmarks((prev) => [payload.bookmark!, ...prev]);
        pushToast({
          variant: 'success',
          title: 'Personal bookmark saved',
          description: `"${payload.bookmark.title}" added to your private feed.`,
        });
      }
      setIsCaptureDrawerOpen(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to save item.';
      setCaptureError(message);
    } finally {
      setIsSavingCapture(false);
    }
  }

  async function handleDeleteFeedItem(kind: 'note' | 'bookmark', id: string) {
    if (deletingFeedId) {
      return;
    }
    setDeletingFeedId(id);
    try {
      const endpoint =
        kind === 'note'
          ? `/api/workspace/learner/notes?noteId=${encodeURIComponent(id)}`
          : `/api/workspace/learner/bookmarks?bookmarkId=${encodeURIComponent(id)}`;
      const response = await fetch(endpoint, {
        method: 'DELETE',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
        throw new Error(payload.error?.message ?? 'Unable to delete item.');
      }
      if (kind === 'note') {
        setNotes((prev) => prev.filter((item) => item.id !== id));
      } else {
        setBookmarks((prev) => prev.filter((item) => item.id !== id));
      }
      pushToast({
        variant: 'info',
        title: kind === 'note' ? 'Note removed' : 'Bookmark removed',
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Delete failed',
        description:
          error instanceof Error ? error.message : 'Could not delete item.',
      });
    } finally {
      setDeletingFeedId(null);
    }
  }

  if (!persistenceConfigured || (!dashboard && !isRefreshing)) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant={loadError ? 'error' : 'empty'}
          badgeLabel={
            loadError ? 'Workspace error' : 'Persistence setup needed'
          }
          title={
            loadError
              ? 'Unable to load your personal learner workspace'
              : 'Firestore persistence is not configured in this environment'
          }
          description={
            loadError ??
            'Configure Firebase Admin credentials and Firestore to load and persist your personal goals, today focus blocks, and study activity under users/{userId}.'
          }
          actionLabel={loadError ? 'Retry loading' : 'Manage Account'}
          onAction={loadError ? () => void handleRefreshDashboard() : undefined}
          actionHref={loadError ? undefined : '/app/account'}
          secondaryActionLabel="Open Theme Studio"
          secondaryActionHref="/theme"
        />
      </div>
    );
  }

  if (isRefreshing && !dashboard) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <SkeletonCard />
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonList rows={3} />
          <SkeletonList rows={3} />
        </div>
      </div>
    );
  }

  const activeDashboard = dashboard as LearnerDashboardDataView;
  const completedFocusCount = activeDashboard.todayFocus.filter(
    (item) => item.completed,
  ).length;
  const totalFocusMinutes = activeDashboard.todayFocus.reduce(
    (sum, item) => sum + item.estimatedMinutes,
    0,
  );
  const avgGoalProgress =
    activeDashboard.goals.length > 0
      ? Math.round(
          activeDashboard.goals.reduce((sum, g) => sum + g.progressPercent, 0) /
            activeDashboard.goals.length,
        )
      : 0;
  const hasAnyPersonalItems =
    activeDashboard.goals.length > 0 || activeDashboard.todayFocus.length > 0;
  const displayRoles =
    activeDashboard.roles.length > 0
      ? activeDashboard.roles
      : ['independent_learner'];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can still read loaded dashboard details. Reconnect before adding goals or syncing focus updates."
          actionLabel="Retry sync"
          onAction={() => void handleRefreshDashboard()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh personal dashboard"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefreshDashboard()}
        />
      ) : null}

      <WorkspacePageHeader
        groupLabel="Today Hub"
        title={`Welcome, ${activeDashboard.profileDisplayName}`}
        subtitle="Your daily study space — check today's focus tasks, goals, and private notes."
        infoPopover={{
          label: 'Your space is private',
          title: 'Private personal workspace',
          body: 'Your personal goals, notes, bookmarks, and focus checklist belong strictly to you — never shared with schools or guardians.',
        }}
        badges={
          <>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PERSONAL WORKSPACE ONLY</span>
            </span>
            {displayRoles.slice(0, 1).map((role) => (
              <span
                key={role}
                className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]"
              >
                {role}
              </span>
            ))}
          </>
        }
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openQuickCapture('note')}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Quick Note / Bookmark</span>
            </Button>
            <Link
              href="/app/planner"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-semibold whitespace-nowrap text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Open Study Planner</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </>
        }
        secondaryActions={[
          {
            id: 'new-goal',
            label: 'New Goal',
            onSelect: () => setIsGoalDrawerOpen(true),
          },
          {
            id: 'add-note',
            label: 'Add Note',
            onSelect: () => openQuickCapture('note'),
          },
          {
            id: 'add-bookmark',
            label: 'Add Bookmark',
            onSelect: () => openQuickCapture('bookmark'),
          },
          {
            id: 'import-json',
            label: 'Import JSON',
            href: '/app/imports',
          },
          {
            id: 'refresh-today',
            label: isRefreshing ? 'Refreshing...' : 'Refresh Today',
            onSelect: () => void handleRefreshDashboard(),
          },
        ]}
      />

      {/* First-Run Dismissible Welcome & Setup Strip */}
      {onboarding?.hydrated &&
      !onboarding.state.completedWizard &&
      !onboarding.state.dismissedBanner ? (
        <section
          aria-label="Workspace onboarding quick start"
          className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-brand-primary)]/35 bg-[var(--color-brand-primary-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-surface)] text-[var(--color-brand-primary-ink)]">
              <WorkspaceIcon id="sparkles" size={18} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                New to Study Buddy? Tailor your workspace in 60 seconds
              </h2>
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                Pick a role-based starter path or take a 5-step guided tour of
                your Today Hub. Your personal notes stay private by default.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => onboarding.openWizard()}
            >
              Start 60-Second Setup
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onboarding.startTour('today_hub')}
            >
              Take Workspace Tour
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onboarding.dismissBanner()}
            >
              Dismiss
            </Button>
          </div>
        </section>
      ) : null}

      {/* KPI & Pulse Row */}
      <section
        aria-label="Daily learning pulse"
        data-tour="today-kpi-pulse"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="flex items-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
          <ProgressRing
            value={completedFocusCount}
            max={Math.max(1, activeDashboard.todayFocus.length)}
            size={60}
            strokeWidth={6}
            label="Today's Focus"
            sublabel={
              activeDashboard.todayFocus.length > 0
                ? `${completedFocusCount}/${activeDashboard.todayFocus.length} · ${totalFocusMinutes} min`
                : 'No blocks queued'
            }
            tone="primary"
          />
        </div>

        <MetricStatTile
          label="Active Goals"
          value={activeDashboard.goals.length}
          caption={
            activeDashboard.goals.length > 0
              ? `Avg ${avgGoalProgress}% progress`
              : 'Private to your account'
          }
          icon={<WorkspaceIcon id="target" size={16} />}
          tone="secondary"
        />

        <MetricStatTile
          label="Notes & Bookmarks"
          value={notes.length + bookmarks.length}
          caption={`${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${bookmarks.length} ${bookmarks.length === 1 ? 'bookmark' : 'bookmarks'}`}
          icon={<WorkspaceIcon id="notes" size={16} />}
          tone="accent"
        />

        <MetricStatTile
          label="Upcoming Deadlines"
          value={activeDashboard.deadlines.length}
          caption={activeDashboard.deadlines[0]?.dueLabel ?? 'All clear'}
          icon={<WorkspaceIcon id="calendar" size={16} />}
          tone="primary"
        />
      </section>

      {/* Asymmetric Bento Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Column (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {!hasAnyPersonalItems ? (
            <StateSurface
              variant="empty"
              badgeLabel="Empty personal workspace"
              title="No personal goals or focus blocks yet"
              description="Start with your own study target. Study Buddy works completely independently without requiring any school or institution membership."
              actionLabel="+ Add Personal Goal"
              onAction={() => setIsGoalDrawerOpen(true)}
              secondaryActionLabel="Manage Account"
              secondaryActionHref="/app/account"
            />
          ) : null}

          {/* Continue Learning / Next Actions */}
          <section
            aria-labelledby="continue-learning-heading"
            data-tour="today-quick-actions"
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="continue-learning-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Continue Learning
              </h2>
              <span className="text-xs text-[var(--color-text-muted)]">
                Core daily loop
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CORE_NEXT_ACTIONS.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-start justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
                      <WorkspaceIcon id={action.iconId} size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--color-text)]">
                          {action.title}
                        </span>
                        {action.badge ? (
                          <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-brand-secondary-ink)]">
                            {action.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                        {action.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-text)]"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </section>

          {/* Today's Focus & Active Personal Goals */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section
              aria-labelledby="todays-focus-heading"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2
                    id="todays-focus-heading"
                    className="text-base font-semibold text-[var(--color-text)]"
                  >
                    Today&apos;s Learning Focus
                  </h2>
                  <p className="mt-0.5 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {completedFocusCount} of {activeDashboard.todayFocus.length} completed ·{' '}
                    {totalFocusMinutes} min planned
                  </p>
                </div>
              </div>

              {activeDashboard.todayFocus.length === 0 ? (
                <div className="mt-4">
                  <StateSurface
                    compact
                    variant="empty"
                    badgeLabel="No focus blocks"
                    title="No focus items scheduled for today"
                    description="Open Study Planner or add a personal goal to queue today's focus."
                  />
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                  {activeDashboard.todayFocus.map((item) => {
                    const isToggling = togglingItemId === item.id;
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p
                            className={cn(
                              'text-sm font-medium',
                              item.completed
                                ? 'text-[var(--color-text-muted)] line-through'
                                : 'text-[var(--color-text)]',
                            )}
                          >
                            {item.title}
                          </p>
                          <p className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-[var(--color-text-muted)]">
                            <span>{item.topicTag}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.scheduledWindow}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.estimatedMinutes} min</span>
                          </p>
                        </div>

                        <Button
                          size="sm"
                          variant={item.completed ? 'secondary' : 'primary'}
                          aria-pressed={item.completed}
                          isLoading={isToggling}
                          loadingLabel="Saving..."
                          onClick={() => void handleToggleFocusItem(item.id)}
                        >
                          {item.completed ? (
                            <>
                              <CheckCircle2
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Done</span>
                            </>
                          ) : (
                            <>
                              <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Mark done</span>
                            </>
                          )}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="personal-goals-heading"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target
                    className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                    aria-hidden="true"
                  />
                  <h2
                    id="personal-goals-heading"
                    className="text-base font-semibold text-[var(--color-text)]"
                  >
                    Active Personal Goals
                  </h2>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsGoalDrawerOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Add Goal</span>
                </Button>
              </div>

              {activeDashboard.goals.length === 0 ? (
                <div className="mt-4">
                  <StateSurface
                    compact
                    variant="empty"
                    badgeLabel="No goals yet"
                    title="Create your first personal learning goal"
                    description="Personal goals stay private to your Universal Account."
                  />
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                  {activeDashboard.goals.map((goal) => (
                    <li key={goal.id} className="py-3 first:pt-0 last:pb-0">
                      <MasteryBar
                        label={goal.title}
                        value={goal.progressPercent}
                        meta={`${goal.targetLabel} · ${goal.status}`}
                        tone="primary"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Core Workspace Grid */}
          <section aria-labelledby="workspace-quick-links-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="workspace-quick-links-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Core Workspace Grid
              </h2>
              <span className="text-xs text-[var(--color-text-muted)]">
                Personal &amp; learning tools
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {WORKSPACE_SHORTCUT_TILES.map((tile) => (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="flex min-h-11 flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 transition-colors hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] text-[var(--color-brand-primary-ink)]">
                    <WorkspaceIcon id={tile.iconId} size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--color-text)]">
                      {tile.label}
                    </p>
                    <p className="truncate text-xs text-[var(--color-text-muted)]">
                      {tile.caption}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {accountMeta.allowedWorkspaces.some((ws) => ws !== 'app') ||
            accountMeta.activeInstitutions.length > 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="flex items-center gap-2">
                  <Building2
                    className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Other Authorized Workspaces (Tenant &amp; Role Scoped)
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {accountMeta.activeInstitutions.map((inst) => (
                    <Link
                      key={inst.institutionId}
                      href={`/institution?tenantId=${encodeURIComponent(inst.institutionId)}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>{inst.institutionName}</span>
                      <span className="font-mono text-[var(--color-text-muted)]">
                        ({inst.institutionId})
                      </span>
                    </Link>
                  ))}
                  {accountMeta.allowedWorkspaces.includes('creator') ? (
                    <Link
                      href="/creator"
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>Creator Studio</span>
                    </Link>
                  ) : null}
                  {accountMeta.allowedWorkspaces.includes('admin') ? (
                    <Link
                      href="/admin"
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-secondary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>Platform Admin</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          {/* Upcoming Deadlines & Recent Activity */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section
              aria-labelledby="upcoming-deadlines-heading"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock
                    className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                    aria-hidden="true"
                  />
                  <h2
                    id="upcoming-deadlines-heading"
                    className="text-base font-semibold text-[var(--color-text)]"
                  >
                    Upcoming Deadlines
                  </h2>
                </div>
                <span className="text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
                  {activeDashboard.deadlines.length} queued
                </span>
              </div>

              {activeDashboard.deadlines.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  No upcoming personal deadlines scheduled.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                  {activeDashboard.deadlines.map((deadline) => (
                    <li
                      key={deadline.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--color-text)]">
                          {deadline.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                          {DEADLINE_KIND_LABELS[deadline.kind]}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[var(--color-brand-secondary-ink)]">
                        {deadline.dueLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="recent-activity-heading"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <h2
                id="recent-activity-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Recent Personal Activity
              </h2>

              {activeDashboard.recentActivity.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  Toggling a focus item or creating a goal records private activity here.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                  {activeDashboard.recentActivity.slice(0, 5).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <p className="min-w-0 flex-1 text-xs leading-5 text-[var(--color-text)]">
                        {entry.summary}
                      </p>
                      <span className="shrink-0 text-[11px] tabular-nums text-[var(--color-text-muted)]">
                        {ACTIVITY_CATEGORY_LABELS[entry.category]} ·{' '}
                        {formatShortTimestamp(entry.recordedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Secondary Rail (4 cols): Personal Notes & Bookmarks Feed */}
        <aside className="space-y-6 lg:col-span-4">
          <section
            aria-labelledby="personal-feed-heading"
            data-tour="today-personal-notes"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="personal-feed-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Notes &amp; Bookmarks
              </h2>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openQuickCapture('note')}
                >
                  + Add Note
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openQuickCapture('bookmark')}
                >
                  + Add Bookmark
                </Button>
              </div>
            </div>

            <div className="mt-3">
              <CompactFilterBar
                searchValue={feedQuery}
                onSearchChange={setFeedQuery}
                searchPlaceholder="Search title or topic..."
                searchAriaLabel="Filter notes & bookmarks"
                activeCategory={feedFilter}
                categories={[
                  { id: 'all', label: 'All', count: notes.length + bookmarks.length },
                  { id: 'notes', label: 'Notes', count: notes.length },
                  { id: 'bookmarks', label: 'Bookmarks', count: bookmarks.length },
                ]}
                onCategoryChange={(id) =>
                  setFeedFilter(id as 'all' | 'notes' | 'bookmarks')
                }
                onReset={() => {
                  setFeedQuery('');
                  setFeedFilter('all');
                }}
              />
            </div>

            {filteredFeedItems.length === 0 ? (
              <div className="mt-4 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-4 text-center">
                <p className="text-xs font-medium text-[var(--color-text)]">
                  {feedQuery.trim()
                    ? 'No matching notes or bookmarks'
                    : 'Your private feed is empty'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Capture a quick study takeaway or bookmark without leaving Today Hub.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {filteredFeedItems.slice(0, 6).map((item) => (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className="py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[11px] font-medium capitalize text-[var(--color-brand-primary-ink)]">
                            {item.kind}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                            {item.topicTag}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[var(--color-text)]">
                          {item.title}
                        </p>
                        <p className="line-clamp-2 text-xs text-[var(--color-text-muted)]">
                          {item.preview}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${item.kind} ${item.title}`}
                        disabled={deletingFeedId === item.id}
                        onClick={() => void handleDeleteFeedItem(item.kind, item.id)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-danger-subtle)] hover:text-[var(--color-danger-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-start gap-2 border-t border-[var(--color-divider)] pt-3 text-xs text-[var(--color-text-muted)]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Personal space — never visible to institutions or guardians.
              </span>
            </div>
          </section>

          <Collapsible
            title="Universal Account & Workspace Isolation Details"
            description="Inspect server-verified session metadata and account controls."
          >
            <dl className="space-y-3">
              <div>
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Universal Account ID
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs text-[var(--color-text)]">
                  {accountMeta.userId}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Verified Email
                </dt>
                <dd className="mt-0.5 truncate text-xs text-[var(--color-text)]">
                  {accountMeta.email ?? 'Not provided'}{' '}
                  {accountMeta.emailVerified ? '(Verified)' : '(Unverified)'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Authorized Workspaces
                </dt>
                <dd className="mt-0.5 font-mono text-xs text-[var(--color-text)]">
                  {accountMeta.allowedWorkspaces.join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Active Institution Context
                </dt>
                <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-text)]">
                  {activeDashboard.activeTenantId ?? 'None (Personal Only)'} ·{' '}
                  {activeDashboard.activeMembershipCount} active memberships
                </dd>
              </div>
            </dl>
            <div className="mt-4 border-t border-[var(--color-divider)] pt-3">
              <SignOutButton
                revokeAllDevices
                label="Sign out everywhere"
                variant="ghost"
              />
            </div>
          </Collapsible>
        </aside>
      </div>

      {/* Add Personal Goal Drawer */}
      <ActionDrawerForm
        open={isGoalDrawerOpen}
        onClose={() => !isCreatingGoal && setIsGoalDrawerOpen(false)}
        title="Add Personal Goal"
        description="Saved privately to your personal space, independent of any school or institution."
        submitLabel="Add Goal"
        isSubmitting={isCreatingGoal}
        onSubmit={(event) => void handleCreateGoal(event)}
      >
        <Input
          label="Goal title"
          name="goalTitle"
          placeholder="e.g., Master Calculus Derivatives"
          maxLength={120}
          value={goalTitle}
          onChange={(event) => {
            setGoalTitle(event.target.value);
            if (goalTitleError) {
              setGoalTitleError(undefined);
            }
          }}
          error={goalTitleError}
          required
        />
        <Input
          label="Target milestone"
          name="goalTarget"
          placeholder="e.g., 3 practice sets this week"
          maxLength={120}
          value={goalTarget}
          onChange={(event) => {
            setGoalTarget(event.target.value);
            if (goalTargetError) {
              setGoalTargetError(undefined);
            }
          }}
          error={goalTargetError}
          required
        />
      </ActionDrawerForm>

      {/* Quick Note / Bookmark Drawer */}
      <ActionDrawerForm
        open={isCaptureDrawerOpen}
        onClose={() => !isSavingCapture && setIsCaptureDrawerOpen(false)}
        title={captureMode === 'note' ? 'New Personal Study Note' : 'Save Personal Bookmark'}
        description="Personal space — never visible to institutions or guardians."
        submitLabel={captureMode === 'note' ? 'Save Note' : 'Save Bookmark'}
        isSubmitting={isSavingCapture}
        onSubmit={(event) => void handleSaveQuickCapture(event)}
      >
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={captureMode === 'note' ? 'primary' : 'secondary'}
            onClick={() => {
              setCaptureMode('note');
              setCaptureError(null);
            }}
          >
            Study Note
          </Button>
          <Button
            type="button"
            size="sm"
            variant={captureMode === 'bookmark' ? 'primary' : 'secondary'}
            onClick={() => {
              setCaptureMode('bookmark');
              setCaptureError(null);
            }}
          >
            Bookmark
          </Button>
        </div>

        <Input
          label="Title"
          placeholder={
            captureMode === 'note'
              ? 'e.g., Integration by Parts LIATE Rule'
              : 'e.g., MIT 18.01 Lecture 4 Notes'
          }
          maxLength={120}
          value={captureTitle}
          onChange={(e) => setCaptureTitle(e.target.value)}
          required
        />

        <Input
          label="Topic tag"
          placeholder="e.g., Calculus"
          maxLength={60}
          value={captureTopicTag}
          onChange={(e) => setCaptureTopicTag(e.target.value)}
          required
        />

        {captureMode === 'bookmark' ? (
          <Select
            label="Bookmark type"
            value={captureBookmarkKind}
            onChange={(e) =>
              setCaptureBookmarkKind(e.target.value as PersonalBookmarkKindView)
            }
            options={[
              { value: 'topic', label: 'Topic' },
              { value: 'note', label: 'Note' },
              { value: 'question', label: 'Question' },
              { value: 'guide', label: 'Guide' },
            ]}
          />
        ) : null}

        <Textarea
          label={captureMode === 'note' ? 'Study note' : 'Reference note (optional)'}
          rows={4}
          maxLength={captureMode === 'note' ? 10000 : 400}
          placeholder={
            captureMode === 'note'
              ? 'Key formula, intuition, or mistake reminder...'
              : 'Why you saved this reference...'
          }
          value={captureBody}
          onChange={(e) => setCaptureBody(e.target.value)}
          required={captureMode === 'note'}
        />

        {captureError ? (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger-ink)]">
            {captureError}
          </p>
        ) : null}
      </ActionDrawerForm>
    </div>
  );
}
