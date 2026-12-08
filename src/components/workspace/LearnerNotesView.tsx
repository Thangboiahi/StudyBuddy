'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Edit3,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import { Button, Input, Modal, Textarea, useToast } from '@/components/ui';
import {
  CardActionMenu,
  CompactFilterBar,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';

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
          description="Cloud database credentials are not configured in this environment. Personal study notes are paused until storage is connected."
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

      <WorkspacePageHeader
        groupLabel="My Learning · Notes"
        title="Personal Study Notes"
        subtitle="Private, searchable notes and revision summaries — PERSONAL WORKSPACE ONLY, study notes are strictly private."
        infoPopover={{
          label: 'Private to your account',
          title: 'Personal workspace privacy',
          body: 'Personal study notes belong exclusively to your account and are never visible to schools, teachers, or guardians unless you explicitly share them.',
        }}
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={openCreateModal}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Note</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'refresh-notes',
            label: isRefreshing ? 'Refreshing...' : 'Refresh Notes',
            onSelect: () => void handleRefresh(),
          },
          {
            id: 'go-overview',
            label: 'Learner Overview',
            href: '/app',
          },
          {
            id: 'go-bookmarks',
            label: 'Saved Bookmarks',
            href: '/app/bookmarks',
          },
          {
            id: 'go-goals',
            label: 'Personal Goals',
            href: '/app/goals',
          },
          {
            id: 'go-history',
            label: 'Practice History',
            href: '/app/history',
          },
        ]}
      />

      {/* Search and Filters Toolbar */}
      {allNotes.length > 0 ? (
        <CompactFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search notes by title, topic, or content..."
          searchAriaLabel="Search notes by keyword or topic"
          categories={[
            { id: 'all', label: 'All topics', count: allNotes.length },
            ...uniqueTopics.map((topic) => ({
              id: topic,
              label: topic,
              count: allNotes.filter(
                (item) => item.topicTag.toLowerCase() === topic.toLowerCase(),
              ).length,
            })),
          ]}
          activeCategory={selectedTopic}
          onCategoryChange={setSelectedTopic}
          activeFilterCount={selectedTopic !== 'all' ? 1 : 0}
          onReset={() => {
            setSearchQuery('');
            setSelectedTopic('all');
          }}
        />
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
          description="Capture concept takeaways, formula sheets, or retrieval cues. All notes remain completely private to your account."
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

                  <CardActionMenu
                    ariaLabel={`More options for ${note.title}`}
                    items={[
                      {
                        id: `edit-${note.id}`,
                        label: 'Edit Note',
                        onSelect: () => openEditModal(note),
                      },
                      {
                        id: `delete-${note.id}`,
                        label: 'Delete Note',
                        destructive: true,
                        onSelect: () => void handleDeleteNote(note),
                      },
                    ]}
                  />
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
        description="Private notes are saved strictly to your account and never shared without permission."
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
    </div>
  );
}
