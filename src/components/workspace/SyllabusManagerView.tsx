'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Info,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonList } from '@/components/loading/Skeletons';
import { Button, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
export type SyllabusSourceKind =
  | 'personal'
  | 'community'
  | 'official_preset'
  | 'institution'
  | 'imported';

export type SyllabusVerificationStatus =
  | 'draft'
  | 'ai_generated_unverified'
  | 'imported_unverified'
  | 'user_reviewed'
  | 'community_reviewed'
  | 'officially_verified';

export interface LearningObjectiveNode {
  readonly id: string;
  readonly code?: string;
  readonly title: string;
  readonly summary?: string;
}

export interface SubtopicNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly objectives: LearningObjectiveNode[];
}

export interface TopicNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly subtopics: SubtopicNode[];
  readonly objectives: LearningObjectiveNode[];
}

export interface UnitNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly topics: TopicNode[];
}

export interface SubjectNode {
  readonly id: string;
  readonly code?: string;
  readonly name: string;
  readonly order: number;
  readonly units: UnitNode[];
}

export interface SyllabusRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string | null;
  readonly tenantId: string | null;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly title: string;
  readonly versionLabel: string;
  readonly issuerAuthority: string | null;
  readonly sourceKind: SyllabusSourceKind;
  readonly sourceReference: string | null;
  readonly applicableYear: string | null;
  readonly verificationStatus: SyllabusVerificationStatus;
  readonly lastVerifiedAt: string | null;
  readonly licenceNote: string | null;
  readonly subjects: SubjectNode[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface SyllabusManagerViewProps {
  readonly initialSyllabuses: readonly SyllabusRecord[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatVerificationStatusBadge(status: SyllabusVerificationStatus): {
  label: string;
  badgeClass: string;
  icon: typeof ShieldCheck;
} {
  switch (status) {
    case 'officially_verified':
      return {
        label: 'Officially Verified',
        badgeClass:
          'bg-[var(--color-status-success-subtle)] text-[var(--color-status-success-fg)] border-[var(--color-status-success-border)]',
        icon: ShieldCheck,
      };
    case 'ai_generated_unverified':
      return {
        label: 'AI Generated (Unverified)',
        badgeClass:
          'bg-[var(--color-status-warning-subtle)] text-[var(--color-status-warning-fg)] border-[var(--color-status-warning-border)]',
        icon: ShieldAlert,
      };
    case 'imported_unverified':
      return {
        label: 'Imported (Unverified)',
        badgeClass:
          'bg-[var(--color-status-info-subtle)] text-[var(--color-status-info-fg)] border-[var(--color-status-info-border)]',
        icon: Info,
      };
    case 'user_reviewed':
      return {
        label: 'User Reviewed',
        badgeClass:
          'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)] border-[var(--color-brand-primary)]',
        icon: ShieldCheck,
      };
    case 'community_reviewed':
      return {
        label: 'Community Reviewed',
        badgeClass:
          'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent)] border-[var(--color-brand-accent)]',
        icon: ShieldCheck,
      };
    case 'draft':
    default:
      return {
        label: 'Draft',
        badgeClass:
          'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] border-[var(--color-border)]',
        icon: Info,
      };
  }
}

export function matchesSyllabusQuery(syllabus: SyllabusRecord, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  if (
    syllabus.title.toLowerCase().includes(q) ||
    syllabus.versionLabel.toLowerCase().includes(q) ||
    (syllabus.issuerAuthority?.toLowerCase().includes(q) ?? false) ||
    (syllabus.sourceReference?.toLowerCase().includes(q) ?? false)
  ) {
    return true;
  }

  return syllabus.subjects.some((subject) => {
    if (
      subject.name.toLowerCase().includes(q) ||
      (subject.code?.toLowerCase().includes(q) ?? false)
    ) {
      return true;
    }

    return subject.units.some((unit) => {
      if (unit.title.toLowerCase().includes(q)) return true;

      return unit.topics.some((topic) => {
        if (topic.title.toLowerCase().includes(q)) return true;

        const matchTopicObj = topic.objectives.some(
          (obj) =>
            obj.title.toLowerCase().includes(q) ||
            (obj.code?.toLowerCase().includes(q) ?? false),
        );
        if (matchTopicObj) return true;

        return topic.subtopics.some(
          (subtopic) =>
            subtopic.title.toLowerCase().includes(q) ||
            subtopic.objectives.some(
              (obj) =>
                obj.title.toLowerCase().includes(q) ||
                (obj.code?.toLowerCase().includes(q) ?? false),
            ),
        );
      });
    });
  });
}

export function filterSyllabuses(
  syllabuses: readonly SyllabusRecord[],
  options: { readonly query?: string; readonly sourceFilter?: string } = {},
): SyllabusRecord[] {
  const sourceFilter = options.sourceFilter ?? 'all';
  const query = options.query ?? '';

  return syllabuses.filter((s) => {
    if (sourceFilter !== 'all' && s.sourceKind !== sourceFilter) {
      return false;
    }
    return matchesSyllabusQuery(s, query);
  });
}

export function SyllabusManagerView({
  initialSyllabuses,
  persistenceConfigured = true,
  initialError = null,
}: SyllabusManagerViewProps) {
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>(
    () => (initialSyllabuses ? [...initialSyllabuses] : []),
  );
  const [selectedSyllabusId, setSelectedSyllabusId] = useState<string | null>(
    () => initialSyllabuses?.[0]?.id ?? null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isVersionOpen, setIsVersionOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newVersionLabel, setNewVersionLabel] = useState('1.0');
  const [newSourceKind, setNewSourceKind] = useState<SyllabusSourceKind>('personal');
  const [newIssuerAuthority, setNewIssuerAuthority] = useState('');
  const [newSourceReference, setNewSourceReference] = useState('');
  const [newApplicableYear, setNewApplicableYear] = useState('');
  const [newLicenceNote, setNewLicenceNote] = useState('');
  const [newIsAiGenerated, setNewIsAiGenerated] = useState(false);
  const [newHasOfficialEvidence, setNewHasOfficialEvidence] = useState(false);

  // Version form state
  const [versionBumpLabel, setVersionBumpLabel] = useState('');
  const [versionBumpTitle, setVersionBumpTitle] = useState('');
  const [versionChangeSummary, setVersionChangeSummary] = useState('');

  // Hierarchy expanded nodes state
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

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

  const refreshSyllabuses = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/syllabus', {
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to load syllabuses.');
      }

      const data = (await response.json()) as { syllabuses: SyllabusRecord[] };
      setSyllabuses(data.syllabuses);
      if (data.syllabuses.length > 0 && (!selectedSyllabusId || !data.syllabuses.some((s) => s.id === selectedSyllabusId))) {
        setSelectedSyllabusId(data.syllabuses[0]?.id ?? null);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to refresh syllabuses.';
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleNodeExpanded = (nodeId: string) => {
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  const handleCreateSyllabus = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create',
          title: newTitle.trim(),
          versionLabel: newVersionLabel.trim() || '1.0',
          sourceKind: newSourceKind,
          issuerAuthority: newIssuerAuthority.trim() || null,
          sourceReference: newSourceReference.trim() || null,
          applicableYear: newApplicableYear.trim() || null,
          licenceNote: newLicenceNote.trim() || null,
          isAiGenerated: newIsAiGenerated,
          hasOfficialEvidence: newHasOfficialEvidence,
          subjects: [
            {
              id: `subj-core-${Date.now()}`,
              name: 'Core Curriculum',
              order: 1,
              units: [
                {
                  id: `unit-foundations-${Date.now()}`,
                  title: 'Module 1 — Foundations',
                  order: 1,
                  topics: [
                    {
                      id: `topic-intro-${Date.now()}`,
                      title: 'Introductory Concepts',
                      order: 1,
                      subtopics: [],
                      objectives: [
                        {
                          id: `obj-init-${Date.now()}`,
                          title: 'Initial learning outcome orientation',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to create syllabus draft.');
      }

      const result = (await response.json()) as { syllabus: SyllabusRecord };
      setSyllabuses((prev) => [result.syllabus, ...prev]);
      setSelectedSyllabusId(result.syllabus.id);
      setIsCreateOpen(false);

      // Reset form
      setNewTitle('');
      setNewVersionLabel('1.0');
      setNewIssuerAuthority('');
      setNewSourceReference('');
      setNewApplicableYear('');
      setNewLicenceNote('');
      setNewIsAiGenerated(false);
      setNewHasOfficialEvidence(false);

      pushToast({
        title: 'Syllabus Created',
        description: `Draft "${result.syllabus.title}" has been saved.`,
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create syllabus.';
      pushToast({
        title: 'Creation Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenVersionModal = (source: SyllabusRecord) => {
    const parts = source.versionLabel.split('.');
    const nextVer = parts.length === 2 && !Number.isNaN(Number(parts[1]))
      ? `${parts[0]}.${Number(parts[1]) + 1}`
      : `${source.versionLabel}.1`;

    setVersionBumpLabel(nextVer);
    setVersionBumpTitle(`${source.title} (v${nextVer})`);
    setVersionChangeSummary('');
    setIsVersionOpen(true);
  };

  const handleCreateVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSyllabus || !versionBumpLabel.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'version',
          sourceSyllabusId: selectedSyllabus.id,
          nextVersionLabel: versionBumpLabel.trim(),
          title: versionBumpTitle.trim() || selectedSyllabus.title,
          changeSummary: versionChangeSummary.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(payload?.error?.message || 'Failed to create new syllabus version.');
      }

      const result = (await response.json()) as { syllabus: SyllabusRecord };
      setSyllabuses((prev) => [result.syllabus, ...prev]);
      setSelectedSyllabusId(result.syllabus.id);
      setIsVersionOpen(false);

      pushToast({
        title: 'New Version Created',
        description: `Version ${result.syllabus.versionLabel} created. Previous version remains preserved.`,
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to bump version.';
      pushToast({
        title: 'Versioning Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || sourceFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSourceFilter('all');
  };

  const filteredSyllabuses = filterSyllabuses(syllabuses, {
    query: searchQuery,
    sourceFilter,
  });

  const selectedSyllabus = hasActiveFilters
    ? filteredSyllabuses.find((s) => s.id === selectedSyllabusId) ?? filteredSyllabuses[0] ?? null
    : syllabuses.find((s) => s.id === selectedSyllabusId) ?? syllabuses[0] ?? null;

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
          title="Unable to Load Syllabuses"
          description={loadError}
          actionLabel="Retry"
          onAction={refreshSyllabuses}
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
            <span className="text-[var(--color-text)] font-medium">Syllabus Explorer</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Syllabus &amp; Curriculum Taxonomy
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Explore hierarchical curriculum structures, verified learning objectives, and versioned syllabi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/app/resources">
            <Button variant="secondary" size="sm">
              <Layers className="mr-1.5 h-4 w-4" />
              Resource Library
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={refreshSyllabuses}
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
            New Syllabus Draft
          </Button>
        </div>
      </div>

      {isOffline && (
        <div
          role="status"
          className="mb-4 rounded-[var(--radius-md)] border border-[var(--color-status-warning-border)] bg-[var(--color-status-warning-subtle)] px-4 py-2.5 text-xs text-[var(--color-status-warning-fg)]"
        >
          You appear to be offline. Showing cached curricula; saving new drafts or versions requires a connection.
        </div>
      )}

      {/* Principle 15 Provenance Notice */}
      <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary)]" aria-hidden="true" />
          <div className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            <strong className="font-semibold text-[var(--color-text)]">
              Trust &amp; Provenance Discipline (Principle 11 &amp; 15):
            </strong>{' '}
            AI-generated or imported syllabuses remain marked as unverified unless official authoritative evidence is explicitly verified by authorized reviewers. Syllabus version changes create new immutable version records without rewriting completed learner history.
          </div>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Syllabus List & Filtering (4 cols on lg) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
            <div className="flex flex-col gap-3">
              <div className="relative">
                <Input
                  id={searchInputId}
                  label="Search curricula"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search curricula..."
                  className="text-sm"
                />
              </div>

              <div>
                <Select
                  label="Source"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="h-8 text-xs py-1"
                  options={[
                    { value: 'all', label: 'All Sources' },
                    { value: 'official_preset', label: 'Official Presets' },
                    { value: 'personal', label: 'Personal Drafts' },
                    { value: 'community', label: 'Community' },
                    { value: 'institution', label: 'Institution' },
                    { value: 'imported', label: 'Imported' },
                  ]}
                />
              </div>
              {hasActiveFilters && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Showing {filteredSyllabuses.length} of {syllabuses.length}
                  </span>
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
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-[var(--color-border)] pt-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                <span>Available Curricula</span>
                <span>{filteredSyllabuses.length}</span>
              </div>

              {isLoading ? (
                <SkeletonList rows={3} />
              ) : filteredSyllabuses.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {hasActiveFilters
                      ? 'No syllabuses match your current search or source filter.'
                      : 'No syllabuses available yet.'}
                  </p>
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto pr-1">
                  {filteredSyllabuses.map((item) => {
                    const isSelected = item.id === selectedSyllabus?.id;
                    const badge = formatVerificationStatusBadge(item.verificationStatus);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedSyllabusId(item.id)}
                        className={`w-full text-left rounded-[var(--radius-md)] border p-3 transition-colors ${
                          isSelected
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] shadow-xs'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-sm font-semibold text-[var(--color-text)] line-clamp-1">
                            {item.title}
                          </h2>
                          <span className="shrink-0 text-[10px] font-mono rounded px-1.5 py-0.5 bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-muted)]">
                            v{item.versionLabel}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-medium border rounded px-1.5 py-0.5 ${badge.badgeClass}`}
                          >
                            <badge.icon className="h-2.5 w-2.5" />
                            {badge.label}
                          </span>
                          <span className="text-[10px] text-[var(--color-text-muted)]">
                            {item.subjects.length} subject{item.subjects.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Selected Syllabus Hierarchy & Details (8 cols on lg) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {!selectedSyllabus ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
              <StateSurface
                variant="empty"
                title={hasActiveFilters ? 'No Matching Syllabuses' : 'No Syllabus Selected'}
                description={
                  hasActiveFilters
                    ? 'No syllabuses match your search query or source filter. Reset filters to view all curricula.'
                    : 'Select a syllabus from the list or create a new draft to begin structuring learning topics.'
                }
                actionLabel={hasActiveFilters ? 'Reset filters' : 'Create Syllabus'}
                onAction={hasActiveFilters ? resetFilters : () => setIsCreateOpen(true)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Syllabus Header Card */}
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-[var(--color-brand-primary)] font-semibold">
                        Version {selectedSyllabus.versionLabel}
                      </span>
                      {selectedSyllabus.applicableYear && (
                        <span className="text-xs text-[var(--color-text-muted)]">
                          • {selectedSyllabus.applicableYear}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium border rounded px-2 py-0.5 ${
                          formatVerificationStatusBadge(selectedSyllabus.verificationStatus).badgeClass
                        }`}
                      >
                        {formatVerificationStatusBadge(selectedSyllabus.verificationStatus).label}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-xl font-bold text-[var(--color-text)]">
                      {selectedSyllabus.title}
                    </h2>
                    {selectedSyllabus.issuerAuthority && (
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Authority: <span className="text-[var(--color-text)]">{selectedSyllabus.issuerAuthority}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenVersionModal(selectedSyllabus)}
                    >
                      <GitBranch className="mr-1.5 h-3.5 w-3.5" />
                      Create New Version
                    </Button>
                  </div>
                </div>

                {/* Metadata & Licence Footnote */}
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
                  {selectedSyllabus.sourceReference && (
                    <div>
                      Source: <span className="font-mono text-[var(--color-text)]">{selectedSyllabus.sourceReference}</span>
                    </div>
                  )}
                  {selectedSyllabus.licenceNote && (
                    <div>
                      Licence: <span className="text-[var(--color-text)]">{selectedSyllabus.licenceNote}</span>
                    </div>
                  )}
                  <div>
                    Scope: <span className="capitalize text-[var(--color-text)]">{selectedSyllabus.workspaceScope}</span>
                  </div>
                </div>
              </div>

              {/* Hierarchy Tree Viewer */}
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[var(--color-brand-primary)]" />
                    Curriculum Taxonomy (6-Level Hierarchy)
                  </h3>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Subject → Unit → Topic → Subtopic → Objective
                  </span>
                </div>

                {selectedSyllabus.subjects.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--color-text-muted)]">
                    No subjects defined in this syllabus version.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {selectedSyllabus.subjects.map((subject, sIdx) => {
                      const subjectKey = `subj-${sIdx}`;
                      const isSubjectOpen = expandedNodes[subjectKey] ?? true;

                      return (
                        <div
                          key={subject.id || subjectKey}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] overflow-hidden"
                        >
                          {/* Subject Node Header */}
                          <button
                            type="button"
                            onClick={() => toggleNodeExpanded(subjectKey)}
                            className="w-full flex items-center justify-between p-3.5 text-left bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface)] transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              {isSubjectOpen ? (
                                <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                              )}
                              <span className="font-semibold text-sm text-[var(--color-text)]">
                                {subject.code && (
                                  <span className="mr-1.5 font-mono text-xs text-[var(--color-brand-primary)]">
                                    [{subject.code}]
                                  </span>
                                )}
                                {subject.name}
                              </span>
                            </div>
                            <span className="text-xs text-[var(--color-text-muted)]">
                              {subject.units.length} unit{subject.units.length === 1 ? '' : 's'}
                            </span>
                          </button>

                          {/* Subject Units */}
                          {isSubjectOpen && (
                            <div className="p-3 pt-0 space-y-3">
                              {subject.units.map((unit, uIdx) => {
                                const unitKey = `${subjectKey}-unit-${uIdx}`;
                                const isUnitOpen = expandedNodes[unitKey] ?? true;

                                return (
                                  <div
                                    key={unit.id || unitKey}
                                    className="ml-3 sm:ml-5 border-l-2 border-[var(--color-brand-primary)] pl-3 space-y-2.5"
                                  >
                                    {/* Unit Header */}
                                    <button
                                      type="button"
                                      onClick={() => toggleNodeExpanded(unitKey)}
                                      className="flex items-center gap-2 text-left font-medium text-xs text-[var(--color-text)] hover:text-[var(--color-brand-primary)]"
                                    >
                                      {isUnitOpen ? (
                                        <ChevronDown className="h-3 w-3 text-[var(--color-text-muted)]" />
                                      ) : (
                                        <ChevronRight className="h-3 w-3 text-[var(--color-text-muted)]" />
                                      )}
                                      <span>Unit {unit.order}: {unit.title}</span>
                                    </button>

                                    {/* Unit Topics */}
                                    {isUnitOpen && (
                                      <div className="space-y-2 ml-4">
                                        {unit.topics.map((topic, tIdx) => {
                                          const topicKey = `${unitKey}-top-${tIdx}`;
                                          const isTopicOpen = expandedNodes[topicKey] ?? false;

                                          return (
                                            <div
                                              key={topic.id || topicKey}
                                              className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5"
                                            >
                                              <div className="flex items-start justify-between gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() => toggleNodeExpanded(topicKey)}
                                                  className="flex items-center gap-1.5 text-left text-xs font-semibold text-[var(--color-text)] hover:text-[var(--color-brand-primary)]"
                                                >
                                                  {isTopicOpen ? (
                                                    <ChevronDown className="h-3 w-3" />
                                                  ) : (
                                                    <ChevronRight className="h-3 w-3" />
                                                  )}
                                                  <span>Topic {topic.order}: {topic.title}</span>
                                                </button>

                                                <Link
                                                  href={`/app/resources?topicId=${encodeURIComponent(topic.id)}`}
                                                  className="text-[10px] text-[var(--color-brand-primary)] hover:underline inline-flex items-center gap-1"
                                                >
                                                  <span>Resources</span>
                                                  <ArrowRight className="h-2.5 w-2.5" />
                                                </Link>
                                              </div>

                                              {/* Topic Objectives & Subtopics */}
                                              {isTopicOpen && (
                                                <div className="mt-2.5 space-y-2 border-t border-[var(--color-border)] pt-2 text-[11px]">
                                                  {topic.objectives.length > 0 && (
                                                    <div>
                                                      <div className="font-semibold text-[var(--color-text-muted)] uppercase tracking-wider text-[9px] mb-1">
                                                        Learning Objectives
                                                      </div>
                                                      <ul className="list-disc list-inside space-y-0.5 text-[var(--color-text)]">
                                                        {topic.objectives.map((obj) => (
                                                          <li key={obj.id}>
                                                            {obj.code && (
                                                              <span className="font-mono text-[10px] text-[var(--color-brand-primary)] mr-1">
                                                                [{obj.code}]
                                                             </span>
                                                            )}
                                                            {obj.title}
                                                          </li>
                                                        ))}
                                                      </ul>
                                                    </div>
                                                  )}

                                                  {topic.subtopics.length > 0 && (
                                                    <div className="mt-2 space-y-1.5">
                                                      <div className="font-semibold text-[var(--color-text-muted)] uppercase tracking-wider text-[9px]">
                                                        Subtopics
                                                      </div>
                                                      {topic.subtopics.map((subtopic) => (
                                                        <div
                                                          key={subtopic.id}
                                                          className="rounded bg-[var(--color-surface-raised)] p-2 text-[11px]"
                                                        >
                                                          <div className="font-medium text-[var(--color-text)]">
                                                            {subtopic.title}
                                                          </div>
                                                          {subtopic.objectives.length > 0 && (
                                                            <ul className="mt-1 list-disc list-inside text-[10px] text-[var(--color-text-muted)]">
                                                              {subtopic.objectives.map((o) => (
                                                                <li key={o.id}>{o.title}</li>
                                                              ))}
                                                            </ul>
                                                          )}
                                                        </div>
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Syllabus Modal */}
      <Modal
        open={isCreateOpen}
        onClose={() => !isSubmitting && setIsCreateOpen(false)}
        title="Create Syllabus Draft"
        description="Author a new syllabus draft with explicit provenance and source tracking."
      >
        <form onSubmit={handleCreateSyllabus} className="space-y-4">
          <div>
            <Input
              label="Curriculum / Syllabus Title *"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Physics Grade 11 Core Standards"
              required
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Version Label"
                value={newVersionLabel}
                onChange={(e) => setNewVersionLabel(e.target.value)}
                placeholder="1.0"
                className="text-sm font-mono"
              />
            </div>
            <div>
              <Select
                label="Source Kind"
                value={newSourceKind}
                onChange={(e) => setNewSourceKind(e.target.value as SyllabusSourceKind)}
                className="text-sm"
                options={[
                  { value: 'personal', label: 'Personal Plan / Notes' },
                  { value: 'official_preset', label: 'Official Presets' },
                  { value: 'community', label: 'Community Curated' },
                  { value: 'institution', label: 'Institution Provided' },
                  { value: 'imported', label: 'External Import' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Issuer / Authority"
                value={newIssuerAuthority}
                onChange={(e) => setNewIssuerAuthority(e.target.value)}
                placeholder="e.g. Cambridge Assessment / State Board"
                className="text-sm"
              />
            </div>
            <div>
              <Input
                label="Applicable Year / Cohort"
                value={newApplicableYear}
                onChange={(e) => setNewApplicableYear(e.target.value)}
                placeholder="e.g. 2026–2027"
                className="text-sm"
              />
            </div>
          </div>

          <div>
            <Input
              label="Source Reference / Official URL"
              value={newSourceReference}
              onChange={(e) => setNewSourceReference(e.target.value)}
              placeholder="https://..."
              className="text-sm font-mono"
            />
          </div>

          <div>
            <Input
              label="Licence Note"
              value={newLicenceNote}
              onChange={(e) => setNewLicenceNote(e.target.value)}
              placeholder="e.g. Creative Commons Attribution 4.0"
              className="text-sm"
            />
          </div>

          {/* Principle 15 Checkboxes */}
          <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 space-y-2">
            <label className="flex items-start gap-2 text-xs text-[var(--color-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={newIsAiGenerated}
                onChange={(e) => setNewIsAiGenerated(e.target.checked)}
                className="mt-0.5 rounded border-[var(--color-border)]"
              />
              <span>
                Content generated or assisted by AI (will default to <strong>AI Generated (Unverified)</strong>)
              </span>
            </label>

            <label className="flex items-start gap-2 text-xs text-[var(--color-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={newHasOfficialEvidence}
                onChange={(e) => setNewHasOfficialEvidence(e.target.checked)}
                className="mt-0.5 rounded border-[var(--color-border)]"
              />
              <span>
                Official authority document or syllabus evidence verified
              </span>
            </label>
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
              {isSubmitting ? 'Saving...' : 'Save Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Version Syllabus Modal */}
      <Modal
        open={isVersionOpen}
        onClose={() => !isSubmitting && setIsVersionOpen(false)}
        title="Create New Syllabus Version"
        description="Bumps the syllabus version. The original version remains intact to preserve learner history."
      >
        <form onSubmit={handleCreateVersion} className="space-y-4">
          <div>
            <Input
              label="New Version Label *"
              value={versionBumpLabel}
              onChange={(e) => setVersionBumpLabel(e.target.value)}
              placeholder="e.g. 2026.2 or 2.0"
              required
              className="text-sm font-mono"
            />
          </div>

          <div>
            <Input
              label="Updated Title"
              value={versionBumpTitle}
              onChange={(e) => setVersionBumpTitle(e.target.value)}
              className="text-sm"
            />
          </div>

          <div>
            <Textarea
              label="Summary of Changes"
              value={versionChangeSummary}
              onChange={(e) => setVersionChangeSummary(e.target.value)}
              placeholder="e.g. Updated Topic 3 to align with new national examinations."
              rows={3}
              className="text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsVersionOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !versionBumpLabel.trim()}
            >
              {isSubmitting ? 'Creating Version...' : 'Create Version'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
