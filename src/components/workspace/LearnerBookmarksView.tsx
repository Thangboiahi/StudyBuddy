'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Trash2,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  CompactFilterBar,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export type PersonalBookmarkResourceKindView =
  | 'note'
  | 'topic'
  | 'question'
  | 'guide';

export interface PersonalBookmarkView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly resourceKind: PersonalBookmarkResourceKindView;
  readonly note?: string;
  readonly createdAt: string;
}

export interface LearnerBookmarksViewProps {
  readonly initialBookmarks: readonly PersonalBookmarkView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const RESOURCE_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'note', label: 'Note' },
  { value: 'topic', label: 'Topic' },
  { value: 'question', label: 'Question' },
  { value: 'guide', label: 'Guide' },
];

const RESOURCE_KIND_LABELS: Record<PersonalBookmarkResourceKindView, string> = {
  note: 'Note',
  topic: 'Topic',
  question: 'Question',
  guide: 'Guide',
};

function formatSavedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function LearnerBookmarksView({
  initialBookmarks,
  persistenceConfigured = true,
  initialError = null,
}: LearnerBookmarksViewProps) {
  const { pushToast } = useToast();

  const [bookmarks, setBookmarks] = useState<
    readonly PersonalBookmarkView[] | null
  >(initialBookmarks);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  const [kindFilter, setKindFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [topicTag, setTopicTag] = useState('');
  const [resourceKind, setResourceKind] =
    useState<PersonalBookmarkResourceKindView>('note');
  const [note, setNote] = useState('');
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [topicError, setTopicError] = useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncNetwork = () => {
      setIsOffline(
        typeof navigator !== 'undefined' ? !navigator.onLine : false,
      );
    };
    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
    };
  }, []);

  async function handleRefresh() {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/learner/bookmarks', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        readonly bookmarks?: readonly PersonalBookmarkView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.bookmarks) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh personal bookmarks.',
        );
      }

      setBookmarks(payload.bookmarks);
      pushToast({
        variant: 'info',
        title: 'Bookmarks synced',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh personal bookmarks.';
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

  async function handleAddBookmark(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedTopic = topicTag.trim();
    const trimmedNote = note.trim();

    let hasError = false;
    if (trimmedTitle.length < 1 || trimmedTitle.length > 120) {
      setTitleError('Enter a bookmark title between 1 and 120 characters.');
      hasError = true;
    } else {
      setTitleError(undefined);
    }

    if (trimmedTopic.length < 1 || trimmedTopic.length > 60) {
      setTopicError('Enter a topic tag between 1 and 60 characters.');
      hasError = true;
    } else {
      setTopicError(undefined);
    }

    if (hasError) {
      return;
    }

    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline',
        description: 'Reconnect before saving a personal bookmark.',
      });
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch('/api/workspace/learner/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          topicTag: trimmedTopic,
          resourceKind,
          ...(trimmedNote.length > 0 ? { note: trimmedNote } : {}),
        }),
      });
      const payload = (await response.json()) as {
        readonly bookmark?: PersonalBookmarkView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.bookmark) {
        throw new Error(
          payload.error?.message ?? 'Unable to save personal bookmark.',
        );
      }

      const created = payload.bookmark;
      setBookmarks((current) => [created, ...(current ?? [])]);
      setTitle('');
      setTopicTag('');
      setNote('');
      setIsCreateDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Bookmark saved',
        description: created.title,
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Could not save bookmark',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to save personal bookmark.',
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRemoveBookmark(bookmark: PersonalBookmarkView) {
    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline',
        description: 'Reconnect before removing a bookmark.',
      });
      return;
    }

    setDeletingId(bookmark.id);
    try {
      const response = await fetch(
        `/api/workspace/learner/bookmarks?bookmarkId=${encodeURIComponent(bookmark.id)}`,
        {
          method: 'DELETE',
          headers: {
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
        },
      );
      const payload = (await response.json()) as {
        readonly deleted?: boolean;
      } & ApiErrorPayload;

      if (!response.ok || !payload.deleted) {
        throw new Error(
          payload.error?.message ?? 'Unable to remove personal bookmark.',
        );
      }

      setBookmarks((current) =>
        (current ?? []).filter((item) => item.id !== bookmark.id),
      );
      pushToast({
        variant: 'info',
        title: 'Bookmark removed',
        description: bookmark.title,
      });
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Remove failed',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to remove personal bookmark.',
      });
    } finally {
      setDeletingId(null);
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Persistence unavailable"
          title="Personal bookmarks storage is not configured"
          description="Cloud database credentials are not configured in this environment. Personal bookmarks are paused until storage is connected."
          actionLabel="Back to Learner Overview"
          actionHref="/app"
        />
      </div>
    );
  }

  if (loadError && !bookmarks) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Load error"
          title="Unable to load your personal bookmarks"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      </div>
    );
  }

  const allBookmarks = bookmarks ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  function filterBookmarks(kind: string): readonly PersonalBookmarkView[] {
    return allBookmarks.filter((item) => {
      if (kind !== 'all' && item.resourceKind !== kind) {
        return false;
      }
      if (normalizedQuery.length === 0) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.topicTag.toLowerCase().includes(normalizedQuery) ||
        (item.note?.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }

  function renderBookmarkList(items: readonly PersonalBookmarkView[]) {
    if (items.length === 0) {
      return (
        <StateSurface
          variant="empty"
          badgeLabel="No bookmarks"
          title={
            allBookmarks.length === 0
              ? 'No personal bookmarks saved yet'
              : 'No bookmarks match your filter'
          }
          description={
            allBookmarks.length === 0
              ? 'Save key notes, topics, questions, or guides to keep quick study references in one private place.'
              : 'Try clearing the search input or switching resource kind filters.'
          }
          actionLabel={
            allBookmarks.length === 0 ? 'Save your first bookmark' : 'Clear search'
          }
          onAction={() => {
            if (allBookmarks.length === 0) {
              setIsCreateDrawerOpen(true);
            } else {
              setSearchQuery('');
              setKindFilter('all');
            }
          }}
        />
      );
    }

    return (
      <ul className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        {items.map((bookmark) => (
          <li
            key={bookmark.id}
            className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--color-text)] sm:text-base">
                {bookmark.title}
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                <span className="font-medium text-[var(--color-brand-primary-ink)]">
                  {RESOURCE_KIND_LABELS[bookmark.resourceKind]}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{bookmark.topicTag}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  Saved {formatSavedDate(bookmark.createdAt)}
                </span>
              </p>
              {bookmark.note ? (
                <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                  {bookmark.note}
                </p>
              ) : null}
            </div>

            <Button
              size="sm"
              variant="ghost"
              isLoading={deletingId === bookmark.id}
              loadingLabel="Removing..."
              onClick={() => void handleRemoveBookmark(bookmark)}
              aria-label={`Remove bookmark ${bookmark.title}`}
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Remove</span>
            </Button>
          </li>
        ))}
      </ul>
    );
  }

  const tabItems: readonly TabItem[] = [
    {
      id: 'all',
      label: `All (${filterBookmarks('all').length})`,
      content: renderBookmarkList(filterBookmarks('all')),
    },
    {
      id: 'note',
      label: `Notes (${filterBookmarks('note').length})`,
      content: renderBookmarkList(filterBookmarks('note')),
    },
    {
      id: 'topic',
      label: `Topics (${filterBookmarks('topic').length})`,
      content: renderBookmarkList(filterBookmarks('topic')),
    },
    {
      id: 'question',
      label: `Questions (${filterBookmarks('question').length})`,
      content: renderBookmarkList(filterBookmarks('question')),
    },
    {
      id: 'guide',
      label: `Guides (${filterBookmarks('guide').length})`,
      content: renderBookmarkList(filterBookmarks('guide')),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can filter already loaded bookmarks. Reconnect before adding or removing bookmarks."
          actionLabel="Retry sync"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh personal bookmarks"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      <WorkspacePageHeader
        groupLabel="My Learning · Bookmarks"
        title="Personal Bookmarks"
        subtitle={`${allBookmarks.length} saved study reference${allBookmarks.length === 1 ? '' : 's'} — PERSONAL WORKSPACE ONLY, private study bookmarks.`}
        infoPopover={{
          label: 'Private to your account',
          title: 'Personal workspace privacy',
          body: 'Bookmarks and personal notes stay private to your account and are never shared automatically with schools or guardians.',
        }}
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={() => setIsCreateDrawerOpen(true)}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Save Bookmark</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'refresh-bookmarks',
            label: isRefreshing ? 'Refreshing...' : 'Refresh Bookmarks',
            onSelect: () => void handleRefresh(),
          },
          {
            id: 'go-overview',
            label: 'Learner Overview',
            href: '/app',
          },
          {
            id: 'go-notes',
            label: 'Study Notes',
            href: '/app/notes',
          },
          {
            id: 'go-goals',
            label: 'Personal Goals',
            href: '/app/goals',
          },
        ]}
      />

      <section
        aria-label="Search and filter bookmarks"
        className="space-y-4"
      >
        <CompactFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search titles, topic tags, or notes..."
          searchAriaLabel="Filter by keyword or topic"
          activeFilterCount={kindFilter !== 'all' ? 1 : 0}
          onReset={() => {
            setSearchQuery('');
            setKindFilter('all');
          }}
        />

        {isRefreshing ? (
          <SkeletonList rows={3} />
        ) : (
          <Tabs
            ariaLabel="Filter bookmarks by resource kind"
            items={tabItems}
            value={kindFilter}
            onValueChange={setKindFilter}
          />
        )}
      </section>

      <ActionDrawerForm
        open={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        title="Save a Bookmark"
        description="Save a note, topic, question, or guide to your private study bookmarks."
        submitLabel="Save Bookmark"
        submittingLabel="Saving..."
        isSubmitting={isCreating}
        onSubmit={handleAddBookmark}
      >
        <Input
          label="Title"
          name="bookmarkTitle"
          placeholder="e.g., Integration by parts checklist"
          maxLength={120}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (titleError) {
              setTitleError(undefined);
            }
          }}
          error={titleError}
        />
        <Input
          label="Topic tag"
          name="bookmarkTopicTag"
          placeholder="e.g., Calculus"
          maxLength={60}
          value={topicTag}
          onChange={(event) => {
            setTopicTag(event.target.value);
            if (topicError) {
              setTopicError(undefined);
            }
          }}
          error={topicError}
        />
        <Select
          label="Resource kind"
          name="bookmarkResourceKind"
          options={RESOURCE_KIND_OPTIONS}
          value={resourceKind}
          onChange={(event) =>
            setResourceKind(
              event.target.value as PersonalBookmarkResourceKindView,
            )
          }
        />
        <Textarea
          label="Personal note (optional)"
          name="bookmarkNote"
          rows={3}
          maxLength={400}
          placeholder="Capture a brief reminder or why this item matters for revision..."
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </ActionDrawerForm>
    </div>
  );
}

