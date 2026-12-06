'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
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
import { Button, Input, Select, Textarea, useToast } from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';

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
          'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)] border-[var(--color-success)]',
        icon: ShieldCheck,
      };
    case 'ai_generated_unverified':
      return {
        label: 'AI Generated (Unverified)',
        badgeClass:
          'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)] border-[var(--color-warning)]',
        icon: ShieldAlert,
      };
    case 'imported_unverified':
      return {
        label: 'Imported (Unverified)',
        badgeClass:
          'bg-[var(--color-info-subtle)] text-[var(--color-info-ink)] border-[var(--color-info)]',
        icon: Info,
      };
    case 'user_reviewed':
      return {
        label: 'User Reviewed',
        badgeClass:
          'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)] border-[var(--color-brand-primary)]',
        icon: ShieldCheck,
      };
    case 'community_reviewed':
      return {
        label: 'Community Reviewed',
        badgeClass:
          'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)] border-[var(--color-brand-accent)]',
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

export function matchesSyllabusQuery(
  syllabus: SyllabusRecord,
  rawQuery: string,
): boolean {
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
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>(() =>
    initialSyllabuses ? [...initialSyllabuses] : [],
  );
  const [selectedSyllabusId, setSelectedSyllabusId] = useState<string | null>(
    () => initialSyllabuses?.[0]?.id ?? null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  // Drawers state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isVersionOpen, setIsVersionOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newVersionLabel, setNewVersionLabel] = useState('1.0');
  const [newSourceKind, setNewSourceKind] =
    useState<SyllabusSourceKind>('personal');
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
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>(
    {},
  );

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
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to load syllabuses.',
        );
      }

      const data = (await response.json()) as { syllabuses: SyllabusRecord[] };
      setSyllabuses(data.syllabuses);
      if (
        data.syllabuses.length > 0 &&
        (!selectedSyllabusId ||
          !data.syllabuses.some((s) => s.id === selectedSyllabusId))
      ) {
        setSelectedSyllabusId(data.syllabuses[0]?.id ?? null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to refresh syllabuses.';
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
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to create syllabus draft.',
        );
      }

      const result = (await response.json()) as { syllabus: SyllabusRecord };
      setSyllabuses((prev) => [result.syllabus, ...prev]);
      setSelectedSyllabusId(result.syllabus.id);
      setIsCreateOpen(false);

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
      const message =
        err instanceof Error ? err.message : 'Failed to create syllabus.';
      pushToast({
        title: 'Creation Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenVersionDrawer = (source: SyllabusRecord) => {
    const parts = source.versionLabel.split('.');
    const nextVer =
      parts.length === 2 && !Number.isNaN(Number(parts[1]))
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
        const payload = (await response
          .json()
          .catch(() => null)) as ApiErrorPayload | null;
        throw new Error(
          payload?.error?.message || 'Failed to create new syllabus version.',
        );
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
      const message =
        err instanceof Error ? err.message : 'Failed to bump version.';
      pushToast({
        title: 'Versioning Failed',
        description: message,
        variant: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || sourceFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSourceFilter('all');
  };

  const filteredSyllabuses = filterSyllabuses(syllabuses, {
    query: searchQuery,
    sourceFilter,
  });

  const selectedSyllabus = hasActiveFilters
    ? (filteredSyllabuses.find((s) => s.id === selectedSyllabusId) ??
      filteredSyllabuses[0] ??
      null)
    : (syllabuses.find((s) => s.id === selectedSyllabusId) ??
      syllabuses[0] ??
      null);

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
          title="Unable to Load Syllabuses"
          description={loadError}
          actionLabel="Retry"
          onAction={refreshSyllabuses}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="My Learning"
        title="Syllabus & Curriculum Taxonomy"
        subtitle="Explore hierarchical 6-level curricula, verified learning objectives, and immutable syllabus versions with provenance discipline."
        actions={
          <>
            <Link
              href="/app/resources"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Resource Library</span>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={refreshSyllabuses}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!selectedSyllabus}
              onClick={() =>
                selectedSyllabus && handleOpenVersionDrawer(selectedSyllabus)
              }
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              <span>Create Version</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Syllabus</span>
            </Button>
          </>
        }
      />

      {isOffline ? (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-4 py-2.5 text-xs text-[var(--color-warning-ink)]"
        >
          You appear to be offline. Showing cached curricula; saving new drafts
          or versions requires a connection.
        </div>
      ) : null}

      {/* Principle 15 Provenance Notice */}
      <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs leading-5 text-[var(--color-text-muted)]">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
          aria-hidden="true"
        />
        <p>
          <strong className="font-semibold text-[var(--color-text)]">
            Trust &amp; Provenance Discipline (Principle 11 &amp; 15):
          </strong>{' '}
          AI-generated or imported syllabuses stay marked as unverified unless
          official evidence is explicitly attested. Version bumps create new
          immutable records without altering historical progress.
        </p>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Master Rail (4 cols) */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="space-y-3">
              <Input
                id={searchInputId}
                label="Search curricula"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, topic, or code..."
              />

              <Select
                label="Source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Sources' },
                  { value: 'official_preset', label: 'Official Presets' },
                  { value: 'personal', label: 'Personal Drafts' },
                  { value: 'community', label: 'Community' },
                  { value: 'institution', label: 'Institution' },
                  { value: 'imported', label: 'Imported' },
                ]}
              />

              {hasActiveFilters ? (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                    Showing {filteredSyllabuses.length} of {syllabuses.length}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset filters</span>
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="mt-4 border-t border-[var(--color-divider)] pt-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--color-text-muted)]">
                <span>Available Curricula</span>
                <span className="tabular-nums">{filteredSyllabuses.length}</span>
              </div>

              {isLoading ? (
                <SkeletonList rows={3} />
              ) : filteredSyllabuses.length === 0 ? (
                <div className="space-y-3 py-6 text-center">
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {hasActiveFilters
                      ? 'No syllabuses match your current search or source filter.'
                      : 'No syllabuses available yet.'}
                  </p>
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="sb-scroll-surface flex max-h-[560px] flex-col gap-2 overflow-y-auto pr-1">
                  {filteredSyllabuses.map((item) => {
                    const isSelected = item.id === selectedSyllabus?.id;
                    const badge = formatVerificationStatusBadge(
                      item.verificationStatus,
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedSyllabusId(item.id)}
                        className={cn(
                          'w-full rounded-[var(--radius-md)] border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                          isSelected
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface)]',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="line-clamp-1 text-sm font-semibold text-[var(--color-text)]">
                            {item.title}
                          </h2>
                          <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--color-text-muted)]">
                            v{item.versionLabel}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[11px] font-medium ${badge.badgeClass}`}
                          >
                            <badge.icon className="h-3 w-3" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                          <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">
                            {item.subjects.length} subject
                            {item.subjects.length === 1 ? '' : 's'}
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

        {/* Right Detail Column (8 cols) */}
        <div className="lg:col-span-8">
          {!selectedSyllabus ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
              <StateSurface
                variant="empty"
                title={
                  hasActiveFilters
                    ? 'No Matching Syllabuses'
                    : 'No Syllabus Selected'
                }
                description={
                  hasActiveFilters
                    ? 'No syllabuses match your search query or source filter. Reset filters to view all curricula.'
                    : 'Select a syllabus from the list or create a new draft to begin structuring learning topics.'
                }
                actionLabel={hasActiveFilters ? 'Reset filters' : '+ New Syllabus'}
                onAction={
                  hasActiveFilters ? resetFilters : () => setIsCreateOpen(true)
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Provenance & Issuer Header */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--color-brand-primary-ink)]">
                        Version {selectedSyllabus.versionLabel}
                      </span>
                      {selectedSyllabus.applicableYear ? (
                        <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                          · {selectedSyllabus.applicableYear}
                        </span>
                      ) : null}
                      {(() => {
                        const badge = formatVerificationStatusBadge(
                          selectedSyllabus.verificationStatus,
                        );
                        return (
                          <span
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium ${badge.badgeClass}`}
                          >
                            <badge.icon className="h-3 w-3" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                        );
                      })()}
                    </div>
                    <h2 className="mt-1.5 text-xl font-bold text-[var(--color-text)]">
                      {selectedSyllabus.title}
                    </h2>
                    {selectedSyllabus.issuerAuthority ? (
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Authority:{' '}
                        <span className="font-medium text-[var(--color-text)]">
                          {selectedSyllabus.issuerAuthority}
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenVersionDrawer(selectedSyllabus)}
                  >
                    <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Create New Version</span>
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--color-divider)] pt-3 text-xs text-[var(--color-text-muted)]">
                  {selectedSyllabus.sourceReference ? (
                    <div>
                      Source:{' '}
                      <span className="font-mono text-[var(--color-text)]">
                        {selectedSyllabus.sourceReference}
                      </span>
                    </div>
                  ) : null}
                  {selectedSyllabus.licenceNote ? (
                    <div>
                      Licence:{' '}
                      <span className="text-[var(--color-text)]">
                        {selectedSyllabus.licenceNote}
                      </span>
                    </div>
                  ) : null}
                  <div>
                    Scope:{' '}
                    <span className="capitalize text-[var(--color-text)]">
                      {selectedSyllabus.workspaceScope}
                    </span>
                  </div>
                </div>
              </div>

              {/* Curriculum Hierarchy Tree */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <BookOpen
                      className="h-4 w-4 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <span>Curriculum Hierarchy Tree</span>
                  </h3>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Subject → Unit → Topic → Subtopic → Objectives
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
                          className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleNodeExpanded(subjectKey)}
                            className="flex w-full items-center justify-between p-3.5 text-left transition-colors hover:bg-[var(--color-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                          >
                            <div className="flex items-center gap-2.5">
                              {isSubjectOpen ? (
                                <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                              )}
                              <span className="text-sm font-semibold text-[var(--color-text)]">
                                {subject.code ? (
                                  <span className="mr-1.5 font-mono text-xs text-[var(--color-brand-primary-ink)]">
                                    [{subject.code}]
                                  </span>
                                ) : null}
                                {subject.name}
                              </span>
                            </div>
                            <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                              {subject.units.length} unit
                              {subject.units.length === 1 ? '' : 's'}
                            </span>
                          </button>

                          {isSubjectOpen ? (
                            <div className="space-y-3 p-3.5 pt-0">
                              {subject.units.map((unit, uIdx) => {
                                const unitKey = `${subjectKey}-unit-${uIdx}`;
                                const isUnitOpen = expandedNodes[unitKey] ?? true;

                                return (
                                  <div
                                    key={unit.id || unitKey}
                                    className="ml-3 space-y-2.5 border-l-2 border-[var(--color-brand-primary)] pl-3.5 sm:ml-5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => toggleNodeExpanded(unitKey)}
                                      className="flex items-center gap-2 text-left text-xs font-semibold text-[var(--color-text)] hover:text-[var(--color-brand-primary-ink)]"
                                    >
                                      {isUnitOpen ? (
                                        <ChevronDown className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
                                      ) : (
                                        <ChevronRight className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
                                      )}
                                      <span>
                                        Unit {unit.order}: {unit.title}
                                      </span>
                                    </button>

                                    {isUnitOpen ? (
                                      <div className="ml-4 space-y-2 border-l border-[var(--color-divider)] pl-3">
                                        {unit.topics.map((topic, tIdx) => {
                                          const topicKey = `${unitKey}-top-${tIdx}`;
                                          const isTopicOpen =
                                            expandedNodes[topicKey] ?? false;

                                          return (
                                            <div
                                              key={topic.id || topicKey}
                                              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                                            >
                                              <div className="flex items-start justify-between gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    toggleNodeExpanded(topicKey)
                                                  }
                                                  className="flex items-center gap-1.5 text-left text-xs font-semibold text-[var(--color-text)] hover:text-[var(--color-brand-primary-ink)]"
                                                >
                                                  {isTopicOpen ? (
                                                    <ChevronDown className="h-3.5 w-3.5" />
                                                  ) : (
                                                    <ChevronRight className="h-3.5 w-3.5" />
                                                  )}
                                                  <span>
                                                    Topic {topic.order}:{' '}
                                                    {topic.title}
                                                  </span>
                                                </button>

                                                <Link
                                                  href={`/app/resources?topicId=${encodeURIComponent(topic.id)}`}
                                                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--color-brand-primary-ink)] hover:underline"
                                                >
                                                  <span>Resources</span>
                                                  <ArrowRight className="h-3 w-3" />
                                                </Link>
                                              </div>

                                              {isTopicOpen ? (
                                                <div className="mt-2.5 space-y-2 border-t border-[var(--color-divider)] pt-2.5 text-xs">
                                                  {topic.objectives.length > 0 ? (
                                                    <div>
                                                      <div className="mb-1 text-[11px] font-semibold text-[var(--color-text-muted)]">
                                                        Learning Objectives
                                                      </div>
                                                      <ul className="list-inside list-disc space-y-1 text-[var(--color-text)]">
                                                        {topic.objectives.map(
                                                          (obj) => (
                                                            <li key={obj.id}>
                                                              {obj.code ? (
                                                                <span className="mr-1 font-mono text-[11px] text-[var(--color-brand-primary-ink)]">
                                                                  [{obj.code}]
                                                                </span>
                                                              ) : null}
                                                              {obj.title}
                                                            </li>
                                                          ),
                                                        )}
                                                      </ul>
                                                    </div>
                                                  ) : null}

                                                  {topic.subtopics.length > 0 ? (
                                                    <div className="space-y-1.5">
                                                      <div className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                                                        Subtopics
                                                      </div>
                                                      {topic.subtopics.map(
                                                        (subtopic) => (
                                                          <div
                                                            key={subtopic.id}
                                                            className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] p-2.5"
                                                          >
                                                            <div className="font-medium text-[var(--color-text)]">
                                                              {subtopic.title}
                                                            </div>
                                                            {subtopic.objectives
                                                              .length > 0 ? (
                                                              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[11px] text-[var(--color-text-muted)]">
                                                                {subtopic.objectives.map(
                                                                  (o) => (
                                                                    <li
                                                                      key={o.id}
                                                                    >
                                                                      {o.title}
                                                                    </li>
                                                                  ),
                                                                )}
                                                              </ul>
                                                            ) : null}
                                                          </div>
                                                        ),
                                                      )}
                                                    </div>
                                                  ) : null}
                                                </div>
                                              ) : null}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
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

      {/* Create Syllabus Drawer */}
      <ActionDrawerForm
        open={isCreateOpen}
        onClose={() => !isSubmitting && setIsCreateOpen(false)}
        title="Create Syllabus Draft"
        description="Author a new syllabus draft with explicit provenance and Principle 15 verification tracking."
        submitLabel="Save Draft"
        isSubmitting={isSubmitting}
        submitDisabled={!newTitle.trim()}
        onSubmit={handleCreateSyllabus}
      >
        <Input
          label="Curriculum / Syllabus Title *"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="e.g. Physics Grade 11 Core Standards"
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Version Label"
            value={newVersionLabel}
            onChange={(e) => setNewVersionLabel(e.target.value)}
            placeholder="1.0"
            className="font-mono"
          />
          <Select
            label="Source Kind"
            value={newSourceKind}
            onChange={(e) =>
              setNewSourceKind(e.target.value as SyllabusSourceKind)
            }
            options={[
              { value: 'personal', label: 'Personal Plan / Notes' },
              { value: 'official_preset', label: 'Official Presets' },
              { value: 'community', label: 'Community Curated' },
              { value: 'institution', label: 'Institution Provided' },
              { value: 'imported', label: 'External Import' },
            ]}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Issuer / Authority"
            value={newIssuerAuthority}
            onChange={(e) => setNewIssuerAuthority(e.target.value)}
            placeholder="e.g. Cambridge Assessment"
          />
          <Input
            label="Applicable Year / Cohort"
            value={newApplicableYear}
            onChange={(e) => setNewApplicableYear(e.target.value)}
            placeholder="e.g. 2026–2027"
          />
        </div>
        <Input
          label="Source Reference / Official URL"
          value={newSourceReference}
          onChange={(e) => setNewSourceReference(e.target.value)}
          placeholder="https://..."
          className="font-mono"
        />
        <Input
          label="Licence Note"
          value={newLicenceNote}
          onChange={(e) => setNewLicenceNote(e.target.value)}
          placeholder="e.g. Creative Commons Attribution 4.0"
        />
        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
          <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={newIsAiGenerated}
              onChange={(e) => setNewIsAiGenerated(e.target.checked)}
              className="mt-0.5 rounded border-[var(--color-border)]"
            />
            <span>
              Content generated or assisted by AI (defaults to{' '}
              <strong>AI Generated (Unverified)</strong>)
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--color-text)]">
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
      </ActionDrawerForm>

      {/* Create Version Drawer */}
      <ActionDrawerForm
        open={isVersionOpen}
        onClose={() => !isSubmitting && setIsVersionOpen(false)}
        title="Create New Syllabus Version"
        description="Bumps the syllabus version while keeping the original version intact to preserve learner history."
        submitLabel="Create Version"
        isSubmitting={isSubmitting}
        submitDisabled={!versionBumpLabel.trim()}
        onSubmit={handleCreateVersion}
      >
        <Input
          label="New Version Label *"
          value={versionBumpLabel}
          onChange={(e) => setVersionBumpLabel(e.target.value)}
          placeholder="e.g. 2026.2 or 2.0"
          required
          className="font-mono"
        />
        <Input
          label="Updated Title"
          value={versionBumpTitle}
          onChange={(e) => setVersionBumpTitle(e.target.value)}
        />
        <Textarea
          label="Summary of Changes"
          value={versionChangeSummary}
          onChange={(e) => setVersionChangeSummary(e.target.value)}
          placeholder="e.g. Updated Topic 3 to align with new national examinations."
          rows={3}
        />
      </ActionDrawerForm>
    </div>
  );
}
