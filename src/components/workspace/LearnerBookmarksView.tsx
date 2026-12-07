'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bookmark,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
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
          description="Firebase Admin Firestore credentials are not configured in this environment. Personal bookmarks fail closed until server persistence is connected."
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
              ? 'Save key notes, topics, questions, or guides above to keep quick study references in one private place.'
              : 'Try clearing the search input or switching resource kind filters.'
          }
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

      <section
        aria-labelledby="personal-bookmarks-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Back to Learner Overview</span>
            </Link>

            <div className="flex items-center gap-2">
              <Bookmark
                className="h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <h1
                id="personal-bookmarks-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Personal Bookmarks
              </h1>
            </div>

            <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
              {allBookmarks.length} saved study reference
              {allBookmarks.length === 1 ? '' : 's'}
            </p>
          </div>

          <Button
            size="sm"
            variant="secondary"
            isLoading={isRefreshing}
            loadingLabel="Refreshing..."
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>

        <div
          role="note"
          aria-label="Personal bookmarks privacy notice"
          className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            <strong className="font-semibold text-[var(--color-text)]">
              PERSONAL WORKSPACE ONLY — Private study bookmarks.
            </strong>{' '}
            Bookmarks and personal notes stay scoped to your Universal Account (
            <code className="font-mono text-[var(--color-text)]">
              workspaceScope: personal
            </code>
            ) and are never shared automatically with institutions or guardians.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="add-bookmark-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="add-bookmark-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Save a Bookmark
        </h2>
        <form
          onSubmit={(event) => void handleAddBookmark(event)}
          className="mt-4 space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-3">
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
          </div>

          <Textarea
            label="Personal note (optional)"
            name="bookmarkNote"
            rows={2}
            maxLength={400}
            placeholder="Capture a brief reminder or why this item matters for revision..."
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              isLoading={isCreating}
              loadingLabel="Saving..."
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Save Bookmark</span>
            </Button>
          </div>
        </form>
      </section>

      <section
        aria-label="Search and filter bookmarks"
        className="space-y-4"
      >
        <div className="relative max-w-md">
          <Input
            label="Filter by keyword or topic"
            name="bookmarkSearch"
            type="search"
            placeholder="Search titles, topic tags, or notes..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          <Search
            className="pointer-events-none absolute right-3 top-[2.65rem] h-4 w-4 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        </div>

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
    </div>
  );
}
