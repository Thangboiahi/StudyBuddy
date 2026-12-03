'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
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
import { Button, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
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
          'bg-[var(--color-status-success-subtle)] text-[var(--color-status-success-fg)] border-[var(--color-status-success-border)]',
      };
    case 'public_paid':
      return {
        label: 'Public Paid',
        badgeClass:
          'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent)] border-[var(--color-brand-accent)]',
      };
    case 'institution_restricted':
      return {
        label: 'Institution Restricted',
        badgeClass:
          'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)] border-[var(--color-brand-primary)]',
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
      badgeClass: 'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
      icon: Lock,
    };
  }

  if (access.allowed) {
    const isOwner = access.reasonCode === 'GRANTED_OWNER';
    const isEntitled = access.reasonCode === 'GRANTED_ENTITLEMENT';
    return {
      label: isOwner ? 'Owner Access' : isEntitled ? 'Entitled / Licensed' : 'Free Access',
      badgeClass:
        'bg-[var(--color-status-success-subtle)] text-[var(--color-status-success-fg)] border-[var(--color-status-success-border)]',
      icon: isOwner || isEntitled ? ShieldCheck : Unlock,
    };
  }

  return {
    label: `Access Denied (${access.reasonCode.replace('DENIED_', '')})`,
    badgeClass:
      'bg-[var(--color-status-warning-subtle)] text-[var(--color-status-warning-fg)] border-[var(--color-status-warning-border)]',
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
  const [resources, setResources] = useState<EvaluatedResourceView[]>(
    () => (initialResources ? [...initialResources] : []),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>(preselectedTopicId || '');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [targetResource, setTargetResource] = useState<EvaluatedResourceView | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState<ResourceKind>('document');
  const [newVisibility, setNewVisibility] = useState<ResourceVisibility>('public_free');
  const [newSummary, setNewSummary] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newEdition, setNewEdition] = useState('');
  const [newProvenance, setNewProvenance] = useState('Curated resource reference');
  const [newLicence, setNewLicence] = useState('');
  const [newMappingSyllabusId, setNewMappingSyllabusId] = useState('syl-cs-core');
  const [newMappingTopicId, setNewMappingTopicId] = useState(preselectedTopicId || 'topic-hash-tables');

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
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to load resources.');
      }

      const data = (await response.json()) as { resources: EvaluatedResourceView[] };
      setResources(data.resources);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to refresh resources.';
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
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to create resource.');
      }

      const result = (await response.json()) as { resource: LearningResource };
      // Assign default owner access locally
      const withAccess: EvaluatedResourceView = {
        ...result.resource,
        access: {
          allowed: true,
          reasonCode: 'GRANTED_OWNER',
        },
      };

      setResources((prev) => [withAccess, ...prev]);
      setIsCreateOpen(false);

      // Reset form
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
      const message = err instanceof Error ? err.message : 'Failed to create resource.';
      pushToast({
        title: 'Creation Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenMapModal = (res: EvaluatedResourceView) => {
    setTargetResource(res);
    setMapSyllabusId(res.syllabusMappings[0]?.syllabusId || 'syl-cs-core');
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
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to map resource to topic.');
      }

      const result = (await response.json()) as { resource: LearningResource };
      setResources((prev) =>
        prev.map((r) => (r.id === result.resource.id ? { ...r, ...result.resource, access: r.access } : r)),
      );
      setIsMapOpen(false);

      pushToast({
        title: 'Mapping Added',
        description: `Resource mapped to ${mapTopicId || mapSyllabusId} without duplicating file.`,
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to map resource.';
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
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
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
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb & Controls */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Link
              href="/app"
              className="inline-flex items-center gap-1 hover:text-[var(--color-text)] transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Learner Workspace</span>
            </Link>
            <span>/</span>
            <span className="text-[var(--color-text)] font-medium">Resource Library</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Reusable Resource Library
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Topic-mapped learning materials, citations, documents, videos, and references without file duplication.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/app/syllabus">
            <Button variant="secondary" size="sm">
              <Book className="mr-1.5 h-4 w-4" />
              Syllabus Explorer
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={refreshResources}
            disabled={isLoading}
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Resource
          </Button>
        </div>
      </div>

      {isOffline && (
        <div
          role="status"
          className="mb-4 rounded-[var(--radius-md)] border border-[var(--color-status-warning-border)] bg-[var(--color-status-warning-subtle)] px-4 py-2.5 text-xs text-[var(--color-status-warning-fg)]"
        >
          You appear to be offline. Showing cached resources; adding resources or mappings requires a connection.
        </div>
      )}

      {/* ADR-0009 Non-Transitivity & Reusability Notice */}
      <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary)]" aria-hidden="true" />
          <div className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            <strong className="font-semibold text-[var(--color-text)]">
              Resource Reusability &amp; Non-Transitivity (ADR-0009):
            </strong>{' '}
            Resources can be mapped to multiple topics across different syllabuses without duplicating files or database records. A public or shared syllabus never grants implicit access to paid, private, or institution-restricted resources referenced within it.
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Input
              id={searchInputId}
              label="Search resources"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search resources..."
              className="text-xs"
            />
          </div>

          <div>
            <Select
              label="Type"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="text-xs py-1"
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

          <div>
            <Select
              label="Visibility"
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value)}
              className="text-xs py-1"
              options={[
                { value: 'all', label: 'All Access' },
                { value: 'public_free', label: 'Public Free' },
                { value: 'public_paid', label: 'Public Paid' },
                { value: 'private', label: 'Private' },
                { value: 'institution_restricted', label: 'Institution Restricted' },
              ]}
            />
          </div>

          <div>
            <Input
              label="Topic ID"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              placeholder="Filter by topic ID..."
              className="text-xs"
            />
          </div>
        </div>

        {(topicFilter || hasActiveFilters) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2.5 text-xs">
            <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
              <span>
                Showing <strong className="text-[var(--color-text)]">{filteredResources.length}</strong> of{' '}
                {resources.length} resources
              </span>
              {topicFilter && (
                <span className="inline-flex items-center gap-1 text-[var(--color-brand-primary)]">
                  <Tag className="h-3 w-3" />
                  <span>
                    Topic/Syllabus: <strong className="font-mono">{topicFilter}</strong>
                  </span>
                </span>
              )}
            </div>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 px-2 text-xs"
              >
                <X className="mr-1 h-3 w-3" />
                Reset filters
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Resource Cards Grid */}
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : filteredResources.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
          <StateSurface
            variant="empty"
            title={hasActiveFilters && resources.length > 0 ? 'No Matching Resources' : 'No Resources Found'}
            description={
              hasActiveFilters && resources.length > 0
                ? 'No learning resources match the active search or filter criteria. Reset filters to view all library items.'
                : 'No learning resources have been added yet. Add a book reference, document, or video link to begin building your library.'
            }
            actionLabel={hasActiveFilters && resources.length > 0 ? 'Reset filters' : 'Add Resource'}
            onAction={hasActiveFilters && resources.length > 0 ? resetFilters : () => setIsCreateOpen(true)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredResources.map((resource) => {
            const Icon = getResourceKindIcon(resource.resourceKind);
            const visBadge = formatVisibilityBadge(resource.visibility);
            const accessBadge = formatAccessBadge(resource.access);

            return (
              <div
                key={resource.id}
                className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm hover:border-[var(--color-brand-primary)] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="rounded p-1.5 bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-brand-primary)]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-mono text-[var(--color-text-muted)]">
                        {resource.resourceKind.replace('_', ' ')}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center text-[10px] font-medium border rounded px-1.5 py-0.5 ${visBadge.badgeClass}`}
                    >
                      {visBadge.label}
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-semibold text-[var(--color-text)] line-clamp-2">
                    {resource.title}
                  </h3>

                  {resource.summary && (
                    <p className="mt-1 text-xs text-[var(--color-text-muted)] line-clamp-2 leading-relaxed">
                      {resource.summary}
                    </p>
                  )}

                  {/* Access Status Badge */}
                  <div className="mt-2.5">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-medium border rounded px-1.5 py-0.5 ${accessBadge.badgeClass}`}
                    >
                      <accessBadge.icon className="h-2.5 w-2.5" />
                      {accessBadge.label}
                    </span>
                  </div>

                  {/* Provenance and Citation details */}
                  <div className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-2.5 text-[11px] text-[var(--color-text-muted)]">
                    {resource.editionOrVersion && (
                      <div>
                        Edition: <span className="text-[var(--color-text)]">{resource.editionOrVersion}</span>
                      </div>
                    )}
                    {resource.sourceUrlOrRef && (
                      <div className="line-clamp-1">
                        Source: <span className="font-mono text-[var(--color-text)]">{resource.sourceUrlOrRef}</span>
                      </div>
                    )}
                    <div>
                      Provenance: <span className="text-[var(--color-text)]">{resource.provenanceNote}</span>
                    </div>
                  </div>

                  {/* Topic Mappings */}
                  <div className="mt-3 border-t border-[var(--color-border)] pt-2">
                    <div className="text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">
                      Mapped Topics ({resource.syllabusMappings.length})
                    </div>
                    {resource.syllabusMappings.length === 0 ? (
                      <div className="text-[10px] italic text-[var(--color-text-muted)]">
                        Not yet mapped to any syllabus topic.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {resource.syllabusMappings.map((m, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setTopicFilter(m.topicId || m.syllabusId)}
                            className="inline-flex items-center text-[10px] font-mono rounded bg-[var(--color-surface-raised)] border border-[var(--color-border)] px-1.5 py-0.5 text-[var(--color-text)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition-colors"
                            title={`Filter by ${m.topicId || m.syllabusId}`}
                          >
                            {m.topicId || m.syllabusId}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action footer */}
                <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center justify-between">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => handleOpenMapModal(resource)}
                  >
                    <Layers className="mr-1 h-3 w-3" />
                    Map to Topic
                  </Button>

                  {resource.sourceUrlOrRef && resource.sourceUrlOrRef.startsWith('http') && (
                    <a
                      href={resource.sourceUrlOrRef}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[var(--color-brand-primary)] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Link</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Resource Modal */}
      <Modal
        open={isCreateOpen}
        onClose={() => !isSubmitting && setIsCreateOpen(false)}
        title="Add Reusable Learning Resource"
        description="Register a learning resource in the library and map it to syllabus topics without file duplication."
      >
        <form onSubmit={handleCreateResource} className="space-y-4">
          <div>
            <Input
              label="Resource Title *"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Campbell Biology — Chapter 6 A Tour of the Cell"
              required
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Select
                label="Resource Kind *"
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as ResourceKind)}
                className="text-sm"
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
            </div>

            <div>
              <Select
                label="Visibility / Access Level *"
                value={newVisibility}
                onChange={(e) => setNewVisibility(e.target.value as ResourceVisibility)}
                className="text-sm"
                options={[
                  { value: 'public_free', label: 'Public Free (Accessible to all learners)' },
                  { value: 'public_paid', label: 'Public Paid (Requires purchased entitlement)' },
                  { value: 'private', label: 'Private (Owner only)' },
                  { value: 'institution_restricted', label: 'Institution Restricted' },
                ]}
              />
            </div>
          </div>

          <div>
            <Textarea
              label="Summary / Notes"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Summary of chapters, page ranges, or specific concept coverage..."
              rows={2}
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Source URL or Citation ISBN"
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="https://... or Pearson ISBN 978-0134093413"
                className="text-sm font-mono"
              />
            </div>
            <div>
              <Input
                label="Edition / Version"
                value={newEdition}
                onChange={(e) => setNewEdition(e.target.value)}
                placeholder="12th Edition"
                className="text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Provenance Note"
                value={newProvenance}
                onChange={(e) => setNewProvenance(e.target.value)}
                placeholder="Publisher verified / Teacher curated"
                className="text-sm"
              />
            </div>
            <div>
              <Input
                label="Licence Note"
                value={newLicence}
                onChange={(e) => setNewLicence(e.target.value)}
                placeholder="Fair use academic citation"
                className="text-sm"
              />
            </div>
          </div>

          {/* Initial Topic Mapping */}
          <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
            <div className="text-xs font-semibold text-[var(--color-text)] mb-2">
              Initial Topic Mapping
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Input
                  label="Syllabus ID"
                  value={newMappingSyllabusId}
                  onChange={(e) => setNewMappingSyllabusId(e.target.value)}
                  placeholder="syl-cs-core"
                  className="text-xs font-mono"
                />
              </div>
              <div>
                <Input
                  label="Topic ID"
                  value={newMappingTopicId}
                  onChange={(e) => setNewMappingTopicId(e.target.value)}
                  placeholder="topic-hash-tables"
                  className="text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !newTitle.trim()}
            >
              {isSubmitting ? 'Saving...' : 'Add Resource'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Map to Topic Modal */}
      <Modal
        open={isMapOpen}
        onClose={() => !isSubmitting && setIsMapOpen(false)}
        title="Map Resource to Syllabus Topic"
        description="Associate this resource with an additional syllabus topic without creating a duplicate record."
      >
        <form onSubmit={handleMapResource} className="space-y-4">
          {targetResource && (
            <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs space-y-1.5">
              <div>
                <span className="font-semibold text-[var(--color-text)]">Selected Resource:</span>{' '}
                <span className="text-[var(--color-text-muted)]">{targetResource.title}</span>
              </div>
              <div className="text-[11px] text-[var(--color-text-muted)]">
                Canonical ID: <span className="font-mono text-[var(--color-text)]">{targetResource.id}</span>
                {' • '}Current mappings: {targetResource.syllabusMappings.length}
              </div>
            </div>
          )}

          <div>
            <Input
              label="Target Syllabus ID *"
              value={mapSyllabusId}
              onChange={(e) => setMapSyllabusId(e.target.value)}
              placeholder="syl-cs-core"
              required
              className="text-sm font-mono"
            />
          </div>

          <div>
            <Input
              label="Target Topic ID"
              value={mapTopicId}
              onChange={(e) => setMapTopicId(e.target.value)}
              placeholder="e.g. topic-arrays-hashing or topic-mechanics"
              className="text-sm font-mono"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Input
                label="Subject ID (Optional)"
                value={mapSubjectId}
                onChange={(e) => setMapSubjectId(e.target.value)}
                placeholder="subj-cs-dsa"
                className="text-xs font-mono"
              />
            </div>
            <div>
              <Input
                label="Unit ID (Optional)"
                value={mapUnitId}
                onChange={(e) => setMapUnitId(e.target.value)}
                placeholder="unit-linear-structures"
                className="text-xs font-mono"
              />
            </div>
            <div>
              <Input
                label="Subtopic ID (Optional)"
                value={mapSubtopicId}
                onChange={(e) => setMapSubtopicId(e.target.value)}
                placeholder="subtopic-chaining"
                className="text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsMapOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !mapSyllabusId.trim()}
            >
              {isSubmitting ? 'Mapping...' : 'Attach Mapping'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
