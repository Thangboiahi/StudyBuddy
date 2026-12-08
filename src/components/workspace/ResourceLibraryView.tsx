'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Book,
  ExternalLink,
  FileText,
  HelpCircle,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import { Button, Input, Select, Textarea, useToast } from '@/components/ui';
import {
  ActionDrawerForm,
  CardActionMenu,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';

export type ResourceKind =
  | 'book_reference'
  | 'document'
  | 'article'
  | 'video'
  | 'question_bank_ref'
  | 'test_ref'
  | 'guide';

export type ResourceVisibility =
  | 'private'
  | 'public_free'
  | 'public_paid'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export interface ResourceSyllabusMapping {
  readonly syllabusId: string;
  readonly subjectId?: string;
  readonly unitId?: string;
  readonly topicId?: string;
  readonly subtopicId?: string;
}

export interface LearningResource {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly title: string;
  readonly resourceKind: ResourceKind;
  readonly visibility: ResourceVisibility;
  readonly summary: string;
  readonly sourceUrlOrRef: string | null;
  readonly editionOrVersion: string | null;
  readonly provenanceNote: string;
  readonly licenceNote: string | null;
  readonly syllabusMappings: ResourceSyllabusMapping[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface EvaluatedResourceView extends LearningResource {
  readonly access?: {
    readonly allowed: boolean;
    readonly reasonCode: string;
  };
}

export interface ResourceLibraryViewProps {
  readonly initialResources: readonly EvaluatedResourceView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
  readonly preselectedTopicId?: string;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function getResourceKindIcon(kind: ResourceKind) {
  switch (kind) {
    case 'book_reference':
      return Book;
    case 'video':
      return Video;
    case 'question_bank_ref':
    case 'test_ref':
      return HelpCircle;
    case 'article':
    case 'guide':
    case 'document':
    default:
      return FileText;
  }
}

function formatVisibilityBadge(visibility: ResourceVisibility): {
  label: string;
  badgeClass: string;
} {
  switch (visibility) {
    case 'public_free':
      return {
        label: 'Public Free',
        badgeClass:
          'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)] border-[var(--color-success)]',
      };
    case 'public_paid':
      return {
        label: 'Public Paid',
        badgeClass:
          'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)] border-[var(--color-brand-accent)]',
      };
    case 'institution_restricted':
      return {
        label: 'Institution Restricted',
        badgeClass:
          'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)] border-[var(--color-brand-primary)]',
      };
    case 'private':
    default:
      return {
        label: 'Private',
        badgeClass:
          'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
      };
  }
}

function formatAccessBadge(access?: { allowed: boolean; reasonCode: string }): {
  label: string;
  badgeClass: string;
  icon: typeof ShieldCheck;
} {
  if (!access) {
    return {
      label: 'Access Unknown',
      badgeClass:
        'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
      icon: Lock,
    };
  }

  if (access.allowed) {
    const isOwner = access.reasonCode === 'GRANTED_OWNER';
    const isEntitled = access.reasonCode === 'GRANTED_ENTITLEMENT';
    return {
      label: isOwner
        ? 'Owner Access'
        : isEntitled
          ? 'Entitled / Licensed'
          : 'Free Access',
      badgeClass:
        'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)] border-[var(--color-success)]',
      icon: isOwner || isEntitled ? ShieldCheck : Unlock,
    };
  }

  return {
    label: `Access Denied (${access.reasonCode.replace('DENIED_', '')})`,
    badgeClass:
      'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)] border-[var(--color-warning)]',
    icon: Lock,
  };
}

export function matchesResourceQuery(
  resource: EvaluatedResourceView,
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  if (
    resource.title.toLowerCase().includes(q) ||
    resource.summary.toLowerCase().includes(q) ||
    resource.provenanceNote.toLowerCase().includes(q) ||
    (resource.sourceUrlOrRef?.toLowerCase().includes(q) ?? false) ||
    (resource.editionOrVersion?.toLowerCase().includes(q) ?? false)
  ) {
    return true;
  }

  return resource.syllabusMappings.some(
    (m) =>
      m.syllabusId.toLowerCase().includes(q) ||
      (m.subjectId?.toLowerCase().includes(q) ?? false) ||
      (m.unitId?.toLowerCase().includes(q) ?? false) ||
      (m.topicId?.toLowerCase().includes(q) ?? false) ||
      (m.subtopicId?.toLowerCase().includes(q) ?? false),
  );
}

export function filterResources(
  resources: readonly EvaluatedResourceView[],
  options: {
    readonly query?: string;
    readonly kindFilter?: string;
    readonly visibilityFilter?: string;
    readonly topicFilter?: string;
  } = {},
): EvaluatedResourceView[] {
  const query = options.query ?? '';
  const kindFilter = options.kindFilter ?? 'all';
  const visibilityFilter = options.visibilityFilter ?? 'all';
  const topicFilter = options.topicFilter?.trim().toLowerCase() ?? '';

  return resources.filter((res) => {
    if (kindFilter !== 'all' && res.resourceKind !== kindFilter) {
      return false;
    }
    if (visibilityFilter !== 'all' && res.visibility !== visibilityFilter) {
      return false;
    }
    if (topicFilter) {
      const matchesTopic = res.syllabusMappings.some(
        (m) =>
          (m.topicId?.toLowerCase().includes(topicFilter) ?? false) ||
          m.syllabusId.toLowerCase().includes(topicFilter),
      );
      if (!matchesTopic) return false;
    }
    return matchesResourceQuery(res, query);
  });
}

export function ResourceLibraryView({
  initialResources,
  persistenceConfigured = true,
  initialError = null,
  preselectedTopicId,
}: ResourceLibraryViewProps) {
  const [resources, setResources] = useState<EvaluatedResourceView[]>(() =>
    initialResources ? [...initialResources] : [],
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>(
    preselectedTopicId || '',
  );
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  // Drawer states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [targetResourceId, setTargetResourceId] = useState<string>(
    initialResources?.[0]?.id ?? '',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState<ResourceKind>('document');
  const [newVisibility, setNewVisibility] =
    useState<ResourceVisibility>('public_free');
  const [newSummary, setNewSummary] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newEdition, setNewEdition] = useState('');
  const [newProvenance, setNewProvenance] = useState(
    'Curated resource reference',
  );
  const [newLicence, setNewLicence] = useState('');
  const [newMappingSyllabusId, setNewMappingSyllabusId] =
    useState('syl-cs-core');
  const [newMappingTopicId, setNewMappingTopicId] = useState(
    preselectedTopicId || 'topic-hash-tables',
  );

  // Map to Topic form state
  const [mapSyllabusId, setMapSyllabusId] = useState('syl-cs-core');
  const [mapTopicId, setMapTopicId] = useState('');
  const [mapSubjectId, setMapSubjectId] = useState('');
  const [mapUnitId, setMapUnitId] = useState('');
  const [mapSubtopicId, setMapSubtopicId] = useState('');

  const { pushToast } = useToast();
  const searchInputId = useId();

  useEffect(() => {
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

  const targetResource =
    resources.find((item) => item.id === targetResourceId) ??
    resources[0] ??
    null;

  const refreshResources = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const url = new URL('/api/workspace/resources', window.location.origin);
      if (topicFilter) url.searchParams.set('topicId', topicFilter);

      const response = await fetch(url.toString(), {
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to load resources.',
        );
      }

      const data = (await response.json()) as {
        resources: EvaluatedResourceView[];
      };
      setResources(data.resources);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to refresh resources.';
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsSubmitting(true);
    try {
      const mappings: ResourceSyllabusMapping[] = [];
      if (newMappingSyllabusId.trim()) {
        mappings.push({
          syllabusId: newMappingSyllabusId.trim(),
          topicId: newMappingTopicId.trim() || undefined,
        });
      }

      const response = await fetch('/api/workspace/resources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create',
          title: newTitle.trim(),
          resourceKind: newKind,
          visibility: newVisibility,
          summary: newSummary.trim() || undefined,
          sourceUrlOrRef: newSourceUrl.trim() || null,
          editionOrVersion: newEdition.trim() || null,
          provenanceNote: newProvenance.trim() || 'User created',
          licenceNote: newLicence.trim() || null,
          syllabusMappings: mappings.length > 0 ? mappings : undefined,
        }),
      });

      if (!response.ok) {
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to create resource.',
        );
      }

      const result = (await response.json()) as { resource: LearningResource };
      const withAccess: EvaluatedResourceView = {
        ...result.resource,
        access: {
          allowed: true,
          reasonCode: 'GRANTED_OWNER',
        },
      };

      setResources((prev) => [withAccess, ...prev]);
      setIsCreateOpen(false);

      setNewTitle('');
      setNewSummary('');
      setNewSourceUrl('');
      setNewEdition('');
      setNewLicence('');

      pushToast({
        title: 'Resource Created',
        description: `Resource "${result.resource.title}" saved and mapped.`,
        variant: 'success',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to create resource.';
      pushToast({
        title: 'Creation Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenMapDrawer = (res?: EvaluatedResourceView) => {
    const selected = res ?? resources[0] ?? null;
    if (selected) {
      setTargetResourceId(selected.id);
      setMapSyllabusId(selected.syllabusMappings[0]?.syllabusId || 'syl-cs-core');
    }
    setMapTopicId('');
    setMapSubjectId('');
    setMapUnitId('');
    setMapSubtopicId('');
    setIsMapOpen(true);
  };

  const handleMapResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetResource || !mapSyllabusId.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/workspace/resources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'map',
          resourceId: targetResource.id,
          mapping: {
            syllabusId: mapSyllabusId.trim(),
            topicId: mapTopicId.trim() || undefined,
            subjectId: mapSubjectId.trim() || undefined,
            unitId: mapUnitId.trim() || undefined,
            subtopicId: mapSubtopicId.trim() || undefined,
          },
        }),
      });

      if (!response.ok) {
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to map resource to topic.',
        );
      }

      const result = (await response.json()) as { resource: LearningResource };
      setResources((prev) =>
        prev.map((r) =>
          r.id === result.resource.id
            ? { ...r, ...result.resource, access: r.access }
            : r,
        ),
      );
      setIsMapOpen(false);

      pushToast({
        title: 'Mapping Added',
        description: `Resource mapped to ${mapTopicId || mapSyllabusId} without duplicating file.`,
        variant: 'success',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to map resource.';
      pushToast({
        title: 'Mapping Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    kindFilter !== 'all' ||
    visibilityFilter !== 'all' ||
    topicFilter.trim().length > 0;

  const resetFilters = () => {
    setSearchQuery('');
    setKindFilter('all');
    setVisibilityFilter('all');
    setTopicFilter('');
  };

  const filteredResources = filterResources(resources, {
    query: searchQuery,
    kindFilter,
    visibilityFilter,
    topicFilter,
  });

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          title="Persistence Not Configured"
          description="Syllabus and resource persistence is not configured. Please supply Firebase Admin credentials."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          title="Unable to Load Resources"
          description={loadError}
          actionLabel="Retry"
          onAction={refreshResources}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="My Learning"
        title="Reusable Resource Library"
        subtitle="Topic-mapped textbooks, documents, videos, and references linked across multiple syllabuses without file duplication."
        infoPopover={{
          label: 'Shared across topics — each paid pack unlocks separately',
          title: 'Reusable resources & separate access',
          body: 'One resource can be linked across multiple topics and syllabuses without duplicating files. Public syllabuses never automatically unlock paid or private resource packs.',
        }}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={resources.length === 0}
              onClick={() => handleOpenMapDrawer()}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Map to Topic</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Resource</span>
            </Button>
          </>
        }
        secondaryActions={[
          {
            id: 'open-syllabus-explorer',
            label: 'Syllabus Explorer',
            href: '/app/syllabus',
          },
          {
            id: 'map-resource-topic',
            label: 'Map to Topic',
            disabled: resources.length === 0,
            onSelect: () => handleOpenMapDrawer(),
          },
          {
            id: 'refresh-resources',
            label: isLoading ? 'Refreshing...' : 'Refresh Resources',
            onSelect: () => void refreshResources(),
          },
        ]}
      />

      {isOffline ? (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-4 py-2.5 text-xs text-[var(--color-warning-ink)]"
        >
          You appear to be offline. Showing cached resources; adding resources
          or mappings requires a connection.
        </div>
      ) : null}

      {/* Streamlined Filter Toolbar */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Input
              id={searchInputId}
              label="Search resources"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, citation, or topic..."
            />
          </div>

          <div className="lg:col-span-3">
            <Select
              label="Type"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'book_reference', label: 'Book References' },
                { value: 'document', label: 'Documents' },
                { value: 'article', label: 'Articles' },
                { value: 'video', label: 'Videos' },
                { value: 'question_bank_ref', label: 'Question Banks' },
                { value: 'test_ref', label: 'Practice Tests' },
                { value: 'guide', label: 'Guides' },
              ]}
            />
          </div>

          <div className="lg:col-span-3">
            <Select
              label="Visibility"
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Access' },
                { value: 'public_free', label: 'Public Free' },
                { value: 'public_paid', label: 'Public Paid' },
                { value: 'private', label: 'Private' },
                {
                  value: 'institution_restricted',
                  label: 'Institution Restricted',
                },
              ]}
            />
          </div>

          <div className="lg:col-span-2">
            <Input
              label="Topic ID"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              placeholder="topic-..."
            />
          </div>
        </div>

        {topicFilter || hasActiveFilters ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[var(--color-text-muted)]">
              <span className="tabular-nums">
                Showing{' '}
                <strong className="text-[var(--color-text)]">
                  {filteredResources.length}
                </strong>{' '}
                of {resources.length} resources
              </span>
              {topicFilter ? (
                <span className="inline-flex items-center gap-1 text-[var(--color-brand-primary-ink)]">
                  <Tag className="h-3 w-3" />
                  <span>
                    Topic/Syllabus:{' '}
                    <strong className="font-mono">{topicFilter}</strong>
                  </span>
                </span>
              ) : null}
            </div>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset filters</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Resource Cards Grid */}
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : filteredResources.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
          <StateSurface
            variant="empty"
            title={
              hasActiveFilters && resources.length > 0
                ? 'No Matching Resources'
                : 'No Resources Found'
            }
            description={
              hasActiveFilters && resources.length > 0
                ? 'No learning resources match the active search or filter criteria. Reset filters to view all library items.'
                : 'No learning resources have been added yet. Add a book reference, document, or video link to begin building your library.'
            }
            actionLabel={
              hasActiveFilters && resources.length > 0
                ? 'Reset filters'
                : '+ Add Resource'
            }
            onAction={
              hasActiveFilters && resources.length > 0
                ? resetFilters
                : () => setIsCreateOpen(true)
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredResources.map((resource) => {
            const Icon = getResourceKindIcon(resource.resourceKind);
            const visBadge = formatVisibilityBadge(resource.visibility);
            const accessBadge = formatAccessBadge(resource.access);

            return (
              <article
                key={resource.id}
                className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:border-[var(--color-brand-primary)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-brand-primary-ink)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs text-[var(--color-text-muted)]">
                        {resource.resourceKind.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-medium ${visBadge.badgeClass}`}
                    >
                      {visBadge.label}
                    </span>
                  </div>

                  <h3 className="mt-3 line-clamp-2 text-sm font-semibold text-[var(--color-text)]">
                    {resource.title}
                  </h3>

                  {resource.summary ? (
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--color-text-muted)]">
                      {resource.summary}
                    </p>
                  ) : null}

                  <div className="mt-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-medium ${accessBadge.badgeClass}`}
                    >
                      <accessBadge.icon className="h-3 w-3" aria-hidden="true" />
                      <span>{accessBadge.label}</span>
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 border-t border-[var(--color-divider)] pt-2.5 text-xs text-[var(--color-text-muted)]">
                    {resource.editionOrVersion ? (
                      <div>
                        Edition:{' '}
                        <span className="text-[var(--color-text)]">
                          {resource.editionOrVersion}
                        </span>
                      </div>
                    ) : null}
                    {resource.sourceUrlOrRef ? (
                      <div className="line-clamp-1">
                        Source:{' '}
                        <span className="font-mono text-[var(--color-text)]">
                          {resource.sourceUrlOrRef}
                        </span>
                      </div>
                    ) : null}
                    <div>
                      Provenance:{' '}
                      <span className="text-[var(--color-text)]">
                        {resource.provenanceNote}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-[var(--color-divider)] pt-2.5">
                    <div className="mb-1.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
                      Mapped Topics ({resource.syllabusMappings.length})
                    </div>
                    {resource.syllabusMappings.length === 0 ? (
                      <p className="text-xs italic text-[var(--color-text-muted)]">
                        Not yet mapped to any syllabus topic.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {resource.syllabusMappings.map((m, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setTopicFilter(m.topicId || m.syllabusId)
                            }
                            className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-[11px] text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary-ink)]"
                            title={`Filter by ${m.topicId || m.syllabusId}`}
                          >
                            {m.topicId || m.syllabusId}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--color-divider)] pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenMapDrawer(resource)}
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Map to Topic</span>
                  </Button>

                  <div className="flex items-center gap-2">
                    {resource.sourceUrlOrRef &&
                    resource.sourceUrlOrRef.startsWith('http') ? (
                      <a
                        href={resource.sourceUrlOrRef}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-brand-primary-ink)] hover:underline"
                      >
                        <span>Open link</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                    <CardActionMenu
                      ariaLabel={`Actions for ${resource.title}`}
                      items={[
                        {
                          id: `map-${resource.id}`,
                          label: 'Map to Topic',
                          onSelect: () => handleOpenMapDrawer(resource),
                        },
                        ...(resource.sourceUrlOrRef &&
                        resource.sourceUrlOrRef.startsWith('http')
                          ? [
                              {
                                id: `open-${resource.id}`,
                                label: 'Open Resource',
                                href: resource.sourceUrlOrRef,
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Resource Drawer */}
      <ActionDrawerForm
        open={isCreateOpen}
        onClose={() => !isSubmitting && setIsCreateOpen(false)}
        title="Add Reusable Learning Resource"
        description="Register a learning resource and map it to syllabus topics without file duplication."
        submitLabel="Add Resource"
        isSubmitting={isSubmitting}
        submitDisabled={!newTitle.trim()}
        onSubmit={handleCreateResource}
      >
        <Input
          label="Resource Title *"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="e.g. Campbell Biology — Chapter 6"
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Resource Kind *"
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as ResourceKind)}
            options={[
              { value: 'book_reference', label: 'Book / Textbook Reference' },
              { value: 'document', label: 'Document / PDF' },
              { value: 'article', label: 'Article / Web Reference' },
              { value: 'video', label: 'Lecture Video / Recording' },
              { value: 'question_bank_ref', label: 'Question Bank Reference' },
              { value: 'test_ref', label: 'Practice Test Reference' },
              { value: 'guide', label: 'Study Guide' },
            ]}
          />
          <Select
            label="Visibility / Access Level *"
            value={newVisibility}
            onChange={(e) =>
              setNewVisibility(e.target.value as ResourceVisibility)
            }
            options={[
              {
                value: 'public_free',
                label: 'Public Free (Accessible to all learners)',
              },
              {
                value: 'public_paid',
                label: 'Public Paid (Requires purchased entitlement)',
              },
              { value: 'private', label: 'Private (Owner only)' },
              {
                value: 'institution_restricted',
                label: 'Institution Restricted',
              },
            ]}
          />
        </div>

        <Textarea
          label="Summary / Notes"
          value={newSummary}
          onChange={(e) => setNewSummary(e.target.value)}
          placeholder="Summary of chapters, page ranges, or concept coverage..."
          rows={2}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Source URL or Citation ISBN"
            value={newSourceUrl}
            onChange={(e) => setNewSourceUrl(e.target.value)}
            placeholder="https://... or ISBN"
            className="font-mono"
          />
          <Input
            label="Edition / Version"
            value={newEdition}
            onChange={(e) => setNewEdition(e.target.value)}
            placeholder="12th Edition"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Provenance Note"
            value={newProvenance}
            onChange={(e) => setNewProvenance(e.target.value)}
            placeholder="Publisher verified / Teacher curated"
          />
          <Input
            label="Licence Note"
            value={newLicence}
            onChange={(e) => setNewLicence(e.target.value)}
            placeholder="Fair use academic citation"
          />
        </div>

        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
          <div className="text-xs font-semibold text-[var(--color-text)]">
            Initial Topic Mapping
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              label="Syllabus ID"
              value={newMappingSyllabusId}
              onChange={(e) => setNewMappingSyllabusId(e.target.value)}
              placeholder="syl-cs-core"
              className="font-mono"
            />
            <Input
              label="Topic ID"
              value={newMappingTopicId}
              onChange={(e) => setNewMappingTopicId(e.target.value)}
              placeholder="topic-hash-tables"
              className="font-mono"
            />
          </div>
        </div>
      </ActionDrawerForm>

      {/* Map to Topic Drawer */}
      <ActionDrawerForm
        open={isMapOpen}
        onClose={() => !isSubmitting && setIsMapOpen(false)}
        title="Map Resource to Syllabus Topic"
        description="Attach an additional syllabus topic mapping without duplicating the resource record."
        submitLabel="Attach Mapping"
        isSubmitting={isSubmitting}
        submitDisabled={!targetResource || !mapSyllabusId.trim()}
        onSubmit={handleMapResource}
      >
        {resources.length > 0 ? (
          <Select
            label="Target Resource"
            value={targetResource?.id ?? ''}
            onChange={(e) => setTargetResourceId(e.target.value)}
            options={resources.map((res) => ({
              value: res.id,
              label: `${res.title} (${res.syllabusMappings.length} mapped)`,
            }))}
          />
        ) : null}

        {targetResource ? (
          <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs">
            <div>
              <span className="font-semibold text-[var(--color-text)]">
                Canonical ID:
              </span>{' '}
              <span className="font-mono text-[var(--color-text-muted)]">
                {targetResource.id}
              </span>
            </div>
            <div className="text-[var(--color-text-muted)]">
              Current mappings: {targetResource.syllabusMappings.length}
            </div>
          </div>
        ) : null}

        <Input
          label="Target Syllabus ID *"
          value={mapSyllabusId}
          onChange={(e) => setMapSyllabusId(e.target.value)}
          placeholder="syl-cs-core"
          required
          className="font-mono"
        />

        <Input
          label="Target Topic ID"
          value={mapTopicId}
          onChange={(e) => setMapTopicId(e.target.value)}
          placeholder="e.g. topic-arrays-hashing"
          className="font-mono"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Subject ID"
            value={mapSubjectId}
            onChange={(e) => setMapSubjectId(e.target.value)}
            placeholder="subj-cs-dsa"
            className="font-mono"
          />
          <Input
            label="Unit ID"
            value={mapUnitId}
            onChange={(e) => setMapUnitId(e.target.value)}
            placeholder="unit-linear"
            className="font-mono"
          />
          <Input
            label="Subtopic ID"
            value={mapSubtopicId}
            onChange={(e) => setMapSubtopicId(e.target.value)}
            placeholder="subtopic-1"
            className="font-mono"
          />
        </div>
      </ActionDrawerForm>
    </div>
  );
}
