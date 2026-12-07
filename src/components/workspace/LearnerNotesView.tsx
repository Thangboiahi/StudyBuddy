'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  FileText,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import { Button, Input, Modal, Textarea, useToast } from '@/components/ui';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface PersonalNoteView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal';
  readonly ownerUserId: string;
  readonly title: string;
  readonly topicTag: string;
  readonly body: string;
  readonly updatedAt: string;
}

export interface LearnerNotesViewProps {
  readonly initialNotes: readonly PersonalNoteView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatUpdatedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

export function LearnerNotesView({
  initialNotes,
  persistenceConfigured = true,
  initialError = null,
}: LearnerNotesViewProps) {
  const { pushToast } = useToast();
  const searchInputId = useId();

  const [notes, setNotes] = useState<readonly PersonalNoteView[] | null>(
    initialNotes,
  );
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTopic, setNoteTopic] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [titleError, setTitleError] = useState<string | undefined>();
  const [topicError, setTopicError] = useState<string | undefined>();
  const [bodyError, setBodyError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  async function handleRefresh(): Promise<void> {
    setIsRefreshing(true);
    setLoadError(null);

    try {
      const response = await fetch('/api/workspace/learner/notes', {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message ?? `Failed to fetch notes (${response.status})`,
        );
      }

      const data = (await response.json()) as { notes: PersonalNoteView[] };
      setNotes(data.notes);
      pushToast({
        title: 'Notes refreshed',
        description: 'Personal study notes are up to date.',
        variant: 'info',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh notes right now.';
      setLoadError(message);
      pushToast({
        title: 'Refresh failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  function openCreateModal(): void {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteTopic('');
    setNoteBody('');
    setTitleError(undefined);
    setTopicError(undefined);
    setBodyError(undefined);
    setIsModalOpen(true);
  }

  function openEditModal(note: PersonalNoteView): void {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteTopic(note.topicTag);
    setNoteBody(note.body);
    setTitleError(undefined);
    setTopicError(undefined);
    setBodyError(undefined);
    setIsModalOpen(true);
  }

  function closeModal(): void {
    setIsModalOpen(false);
    setEditingNoteId(null);
  }

  async function handleSubmitNote(event: FormEvent): Promise<void> {
    event.preventDefault();

    const trimmedTitle = noteTitle.trim();
    const trimmedTopic = noteTopic.trim();
    const trimmedBody = noteBody.trim();

    let hasError = false;
    if (!trimmedTitle) {
      setTitleError('Title is required.');
      hasError = true;
    } else if (trimmedTitle.length > 120) {
      setTitleError('Title must be 120 characters or fewer.');
      hasError = true;
    }

    if (!trimmedTopic) {
      setTopicError('Topic tag is required.');
      hasError = true;
    } else if (trimmedTopic.length > 60) {
      setTopicError('Topic tag must be 60 characters or fewer.');
      hasError = true;
    }

    if (!trimmedBody) {
      setBodyError('Note content is required.');
      hasError = true;
    } else if (trimmedBody.length > 10000) {
      setBodyError('Note content must be 10,000 characters or fewer.');
      hasError = true;
    }

    if (hasError) {
      return;
    }

    setIsSaving(true);
    try {
      const payload: {
        id?: string;
        title: string;
        topicTag: string;
        body: string;
      } = {
        title: trimmedTitle,
        topicTag: trimmedTopic,
        body: trimmedBody,
      };

      if (editingNoteId) {
        payload.id = editingNoteId;
      }

      const response = await fetch('/api/workspace/learner/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          errorPayload?.error?.message ??
            `Failed to save note (${response.status})`,
        );
      }

      const data = (await response.json()) as { note: PersonalNoteView };
      const saved = data.note;

      setNotes((current) => {
        if (!current) {
          return [saved];
        }
        if (editingNoteId) {
          return current.map((item) => (item.id === saved.id ? saved : item));
        }
        return [saved, ...current];
      });

      pushToast({
        title: editingNoteId ? 'Note updated' : 'Note created',
        description: `"${saved.title}" saved to your personal workspace.`,
        variant: 'success',
      });

      closeModal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not save personal study note.';
      pushToast({
        title: 'Save failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteNote(note: PersonalNoteView): Promise<void> {
    setDeletingId(note.id);
    try {
      const response = await fetch(
        `/api/workspace/learner/notes?noteId=${encodeURIComponent(note.id)}`,
        {
          method: 'DELETE',
          headers: {
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          },
        },
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message ?? `Failed to delete note (${response.status})`,
        );
      }

      setNotes((current) =>
        current ? current.filter((item) => item.id !== note.id) : null,
      );

      pushToast({
        title: 'Note removed',
        description: `"${note.title}" removed from your personal notes.`,
        variant: 'info',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not remove study note.';
      pushToast({
        title: 'Delete failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setDeletingId(null);
    }
  }

  // Derive topic tags for filter chips
  const allNotes = notes ?? [];
  const uniqueTopics = Array.from(
    new Set(allNotes.map((item) => item.topicTag)),
  ).sort();

  // Filter notes based on search & topic
  const filteredNotes = allNotes.filter((item) => {
    const matchesTopic =
      selectedTopic === 'all' ||
      item.topicTag.toLowerCase() === selectedTopic.toLowerCase();
    if (!matchesTopic) {
      return false;
    }

    if (!searchQuery.trim()) {
      return true;
    }

    const query = searchQuery.toLowerCase().trim();
    return (
      item.title.toLowerCase().includes(query) ||
      item.topicTag.toLowerCase().includes(query) ||
      item.body.toLowerCase().includes(query)
    );
  });

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Persistence unavailable"
          title="Personal study notes storage is not configured"
          description="Firebase Admin Firestore credentials are not configured in this environment. Personal study notes fail closed until server persistence is connected."
          actionLabel="Back to Learner Overview"
          actionHref="/app"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Offline Banner */}
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can browse already loaded notes. Reconnect to create, edit, or delete notes."
          actionLabel="Retry sync"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      {/* Sync Error Banner */}
      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not load personal notes"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefresh()}
        />
      ) : null}

      {/* Header Card */}
      <section
        aria-labelledby="learner-notes-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <Link
                href="/app"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Learner Overview</span>
              </Link>
              <span className="text-[var(--color-text-muted)]" aria-hidden="true">
                /
              </span>
              <span className="text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                Study Notes
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <FileText
                className="h-6 w-6 text-[var(--color-brand-primary-ink)] shrink-0"
                aria-hidden="true"
              />
              <h1
                id="learner-notes-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Personal Study Notes
              </h1>
            </div>

            <p className="text-xs text-[var(--color-text-muted)]">
              Private, searchable notes and revision summaries scoped strictly to
              your Universal Account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <Button
              size="sm"
              variant="primary"
              onClick={openCreateModal}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>New Note</span>
            </Button>
          </div>
        </div>

        {/* Boundary Notice */}
        <div
          role="note"
          aria-label="Personal notes privacy boundary"
          className="mt-5 flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold tracking-wide text-[var(--color-text)]">
              PERSONAL WORKSPACE ONLY — Study notes are strictly private
            </p>
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              Personal study notes belong exclusively to your Universal Account (
              <code className="font-mono text-[var(--color-text)]">
                workspaceScope: personal
              </code>
              ) and are never merged into or visible to institutional
              administrators or teachers unless you explicitly publish or share
              them.
            </p>
          </div>
        </div>
      </section>

      {/* Search and Filters Toolbar */}
      {allNotes.length > 0 ? (
        <section
          aria-labelledby="notes-toolbar-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] space-y-3"
        >
          <h2 id="notes-toolbar-heading" className="sr-only">
            Filter and search personal notes
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <label htmlFor={searchInputId} className="sr-only">
                Search notes by keyword or topic
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                placeholder="Search notes by title, topic, or content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] pl-9 pr-3 py-2 text-xs text-[var(--color-text)] placeholder-[var(--color-text-muted)] transition-colors focus:border-[var(--color-brand-primary)] focus:bg-[var(--color-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="text-xs text-[var(--color-text-muted)] shrink-0">
              Showing {filteredNotes.length} of {allNotes.length} note
              {allNotes.length === 1 ? '' : 's'}
            </div>
          </div>

          {/* Topic filter chips */}
          {uniqueTopics.length > 0 ? (
            <div
              role="group"
              aria-label="Filter by topic tag"
              className="flex flex-wrap items-center gap-1.5 pt-1"
            >
              <button
                type="button"
                onClick={() => setSelectedTopic('all')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedTopic === 'all'
                    ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] font-semibold'
                    : 'bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]'
                } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]`}
              >
                <span>All topics</span>
                <span className="text-[10px] opacity-80">({allNotes.length})</span>
              </button>

              {uniqueTopics.map((topic) => {
                const count = allNotes.filter(
                  (item) => item.topicTag.toLowerCase() === topic.toLowerCase(),
                ).length;
                const isSelected =
                  selectedTopic.toLowerCase() === topic.toLowerCase();

                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] font-semibold'
                        : 'bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]'
                    } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]`}
                  >
                    <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{topic}</span>
                    <span className="text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Notes List / Empty States */}
      {isRefreshing ? (
        <div className="space-y-4">
          <SkeletonList rows={3} />
        </div>
      ) : allNotes.length === 0 ? (
        <StateSurface
          variant="empty"
          badgeLabel="No study notes"
          title="No personal study notes yet"
          description="Capture concept takeaways, formula sheets, or retrieval cues. All notes remain completely private to your Universal Account."
          actionLabel="Create your first note"
          onAction={openCreateModal}
        />
      ) : filteredNotes.length === 0 ? (
        <StateSurface
          compact
          variant="empty"
          badgeLabel="No results"
          title="No notes match your filter"
          description={`No study notes found matching "${searchQuery}". Try a different keyword or reset topic filters.`}
          actionLabel="Clear filters"
          onAction={() => {
            setSearchQuery('');
            setSelectedTopic('all');
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="group flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] transition-shadow hover:shadow-[var(--shadow-md)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-brand-primary-ink)]">
                    <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{note.topicTag}</span>
                  </span>

                  <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                    {formatUpdatedDate(note.updatedAt)}
                  </span>
                </div>

                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  {note.title}
                </h2>

                <div className="whitespace-pre-wrap text-xs leading-5 text-[var(--color-text-muted)] line-clamp-6">
                  {note.body}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--color-divider)] pt-3">
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  {note.body.length} character{note.body.length === 1 ? '' : 's'}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEditModal(note)}
                    aria-label={`Edit note: ${note.title}`}
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="text-xs">Edit</span>
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={deletingId === note.id}
                    onClick={() => void handleDeleteNote(note)}
                    aria-label={`Delete note: ${note.title}`}
                  >
                    <Trash2
                      className="h-3.5 w-3.5 shrink-0 text-[var(--color-feedback-error)]"
                      aria-hidden="true"
                    />
                    <span className="text-xs text-[var(--color-feedback-error)]">
                      Delete
                    </span>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal: Create / Edit Note */}
      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingNoteId ? 'Edit Study Note' : 'Create Personal Study Note'}
        description="Private notes are saved strictly to your Universal Account and never shared without permission."
      >
        <form onSubmit={(e) => void handleSubmitNote(e)} className="space-y-4" noValidate>
          <Input
            label="Note Title"
            name="noteTitle"
            placeholder="e.g., Implicit Differentiation Rules"
            maxLength={120}
            value={noteTitle}
            onChange={(e) => {
              setNoteTitle(e.target.value);
              if (titleError) {
                setTitleError(undefined);
              }
            }}
            error={titleError}
            required
          />

          <Input
            label="Topic Tag"
            name="noteTopic"
            placeholder="e.g., Mathematics, Physics, History"
            maxLength={60}
            value={noteTopic}
            onChange={(e) => {
              setNoteTopic(e.target.value);
              if (topicError) {
                setTopicError(undefined);
              }
            }}
            error={topicError}
            required
          />

          <Textarea
            label="Note Content"
            name="noteBody"
            placeholder="Write your study notes, formulas, definitions, worked steps, or reflection prompts..."
            rows={7}
            maxLength={10000}
            value={noteBody}
            onChange={(e) => {
              setNoteBody(e.target.value);
              if (bodyError) {
                setBodyError(undefined);
              }
            }}
            error={bodyError}
            required
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={closeModal}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              loadingLabel={editingNoteId ? 'Updating...' : 'Saving...'}
            >
              {editingNoteId ? 'Save Changes' : 'Create Note'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Links Section */}
      <section
        aria-labelledby="notes-quick-links-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="notes-quick-links-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Learner Workspace Navigation
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/app"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Learner Overview</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/goals"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Personal Goals</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/bookmarks"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Saved Bookmarks</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/app/history"
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Practice History</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
