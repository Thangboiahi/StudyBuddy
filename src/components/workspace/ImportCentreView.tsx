'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import { Button, Input, Select, Textarea, useToast } from '@/components/ui';
import { WorkspacePageHeader } from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  IMPORT_ARTIFACT_OPTIONS,
  type ImportArtifactKindView,
  type ImportJobRecordView,
  type MaterializationSummaryView,
  type MaterializedDraftTargetTypeView,
} from './promptStudioClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface ImportCentreViewProps {
  readonly initialImports: readonly ImportJobRecordView[] | null;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function downloadJsonReport(job: ImportJobRecordView): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const payload = JSON.stringify(
    {
      jobId: job.id,
      status: job.status,
      artifactKind: job.artifactKind,
      sourceSchemaVersion: job.sourceSchemaVersion,
      report: job.report,
    },
    null,
    2,
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `study-buddy-import-report-${job.id}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
}

export function ImportCentreView({
  initialImports,
  persistenceConfigured = true,
  initialError = null,
}: ImportCentreViewProps) {
  const { pushToast } = useToast();

  const [imports, setImports] = useState<readonly ImportJobRecordView[] | null>(
    initialImports,
  );
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    initialImports && initialImports.length > 0
      ? (initialImports[0]?.id ?? null)
      : null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);

  const [rawPayload, setRawPayload] = useState('');
  const [expectedKind, setExpectedKind] = useState<
    '' | ImportArtifactKindView
  >('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [payloadError, setPayloadError] = useState<string | undefined>(
    undefined,
  );
  const [isStaging, setIsStaging] = useState(false);
  const [approvingJobId, setApprovingJobId] = useState<string | null>(null);
  const [materializingJobId, setMaterializingJobId] = useState<string | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncOnline = () => {
      setIsOffline(!window.navigator.onLine);
    };
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  async function handleRefreshImports() {
    if (isRefreshing) {
      return;
    }
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to refresh staged JSON import jobs.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/imports', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      const payload = (await response.json().catch(() => ({}))) as {
        imports?: ImportJobRecordView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.imports) {
        throw new Error(
          payload.error?.message ?? 'Unable to load import jobs.',
        );
      }

      setImports(payload.imports);
      if (payload.imports.length > 0 && !selectedJobId) {
        setSelectedJobId(payload.imports[0]?.id ?? null);
      }
      setIsOffline(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to refresh imports.';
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

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      setRawPayload(text);
      setPayloadError(undefined);
      pushToast({
        variant: 'info',
        title: 'File loaded',
        description: `${file.name} loaded into the staging editor for validation.`,
      });
    } catch {
      pushToast({
        variant: 'danger',
        title: 'File read failed',
        description: 'Unable to read the selected .json file.',
      });
    }
  }

  async function handleStageDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isStaging) {
      return;
    }

    if (!rawPayload.trim()) {
      setPayloadError('Paste JSON or upload a .json file before staging.');
      return;
    }
    setPayloadError(undefined);

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to run server-side validation and stage a draft.',
      });
      return;
    }

    setIsStaging(true);
    try {
      const response = await fetch('/api/workspace/imports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'stage',
          rawPayload,
          expectedKind: expectedKind || undefined,
          workspaceScope: 'personal',
          idempotencyKey: idempotencyKey.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        record?: ImportJobRecordView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.record) {
        throw new Error(
          payload.error?.message ?? 'Unable to stage JSON import payload.',
        );
      }

      const staged = payload.record;
      setImports((current) => {
        const list = current ?? [];
        const withoutDup = list.filter((item) => item.id !== staged.id);
        return [staged, ...withoutDup];
      });
      setSelectedJobId(staged.id);

      if (staged.status === 'validated_draft') {
        pushToast({
          variant: 'success',
          title: 'Draft staged and validated',
          description:
            staged.report.warningsCount > 0
              ? `Valid draft with ${staged.report.warningsCount} warning(s). Review before approving.`
              : 'Ready for your explicit approval.',
        });
      } else {
        pushToast({
          variant: 'warning',
          title: 'Validation errors found',
          description: `${staged.report.errorsCount} error(s) blocked draft approval. Inspect the report below.`,
        });
      }
    } catch (error) {
      pushToast({
        variant: 'danger',
        title: 'Staging failed',
        description:
          error instanceof Error ? error.message : 'Unable to stage draft.',
      });
    } finally {
      setIsStaging(false);
    }
  }

  async function handleApproveDraft(jobId: string) {
    if (approvingJobId) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect before approving a draft import.',
      });
      return;
    }

    setApprovingJobId(jobId);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/imports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'approve',
          jobId,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        record?: ImportJobRecordView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.record) {
        throw new Error(
          payload.error?.message ?? 'Unable to approve import draft.',
        );
      }

      const approved = payload.record;
      setImports((current) =>
        (current ?? []).map((item) =>
          item.id === approved.id ? approved : item,
        ),
      );
      setSelectedJobId(approved.id);

      pushToast({
        variant: 'success',
        title: 'Draft approved',
        description:
          'Draft approved safely without auto-publishing or altering your calendar.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to approve draft.';
      setActionError(message);
      pushToast({
        variant: 'danger',
        title: 'Approval failed',
        description: message,
      });
    } finally {
      setApprovingJobId(null);
    }
  }

  async function handleMaterializeDraft(jobId: string) {
    if (materializingJobId || approvingJobId) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect before materialising a draft to your workspace.',
      });
      return;
    }

    setMaterializingJobId(jobId);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/imports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'materialize',
          jobId,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        record?: ImportJobRecordView;
        materialization?: MaterializationSummaryView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.record) {
        throw new Error(
          payload.error?.message ?? 'Unable to materialise draft into workspace.',
        );
      }

      const updated = payload.record;
      setImports((current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      );
      setSelectedJobId(updated.id);

      pushToast({
        variant: 'success',
        title: 'Materialised as personal draft',
        description:
          payload.materialization?.summary ??
          'Draft created in your personal workspace. It was NOT auto-published or auto-scheduled.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to materialise import draft.';
      setActionError(message);
      pushToast({
        variant: 'danger',
        title: 'Materialisation failed',
        description: message,
      });
    } finally {
      setMaterializingJobId(null);
    }
  }

  function handleReloadSnapshotForFix(job: ImportJobRecordView) {
    setRawPayload(job.rawInputSnapshot);
    setExpectedKind(job.artifactKind);
    setPayloadError(undefined);
    setActionError(null);
    pushToast({
      variant: 'info',
      title: 'Snapshot loaded for repair',
      description:
        'Fix the highlighted validation issues in the JSON editor and re-stage.',
    });
  }

  function resolveDestinationHref(
    targetType: MaterializedDraftTargetTypeView | null | undefined,
  ): string {
    if (targetType === 'syllabus_draft') return '/app/syllabus';
    if (targetType === 'learning_resource_draft') return '/app/resources';
    if (targetType === 'personal_goal_draft') return '/app/goals';
    if (targetType === 'personal_note_draft') return '/app/notes';
    return '/app';
  }

  if (!persistenceConfigured || (!imports && !isRefreshing)) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant={loadError ? 'error' : 'empty'}
          badgeLabel={
            loadError ? 'Import Centre error' : 'Persistence setup needed'
          }
          title={
            loadError
              ? 'Unable to load JSON Import Centre'
              : 'Import persistence is not configured in this environment'
          }
          description={
            loadError ??
            'Configure Firebase Admin credentials and Firestore to stage and review versioned JSON import drafts.'
          }
          actionLabel={loadError ? 'Retry loading' : 'Manage Account'}
          onAction={loadError ? () => void handleRefreshImports() : undefined}
          actionHref={loadError ? undefined : '/app/account'}
          secondaryActionLabel="Open Prompt Studio"
          secondaryActionHref="/app/prompt-studio"
        />
      </div>
    );
  }

  if (isRefreshing && !imports) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <SkeletonCard />
        <SkeletonList rows={3} />
      </div>
    );
  }

  const jobList = imports ?? [];
  const activeJob =
    jobList.find((item) => item.id === selectedJobId) ?? jobList[0] ?? null;

  const step1Done = rawPayload.trim().length > 0 || activeJob !== null;
  const step2Done = activeJob !== null && activeJob.report.valid;
  const step3Done =
    activeJob !== null &&
    (activeJob.status === 'approved_imported' ||
      Boolean(activeJob.materializedAt));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can inspect loaded validation reports. Reconnect to stage or approve JSON drafts."
          actionLabel="Retry sync"
          onAction={() => void handleRefreshImports()}
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Sync issue"
          title="Could not refresh import history"
          description={loadError}
          actionLabel="Retry"
          onAction={() => void handleRefreshImports()}
        />
      ) : null}

      <WorkspacePageHeader
        groupLabel="My Learning"
        title="JSON Import Centre"
        subtitle="Check pasted or uploaded JSON files for format, required fields, and duplicates before adding them as safe drafts."
        infoPopover={{
          label: 'Nothing changes until you review and approve',
          title: 'Draft-first import safety',
          body: 'Imported syllabuses, study plans, and questions always start as private drafts. They are never auto-published or auto-scheduled onto your calendar.',
        }}
        badges={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0 Study Buddy AI credits</span>
            </span>
            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
              Draft-Only Pipeline (v1.0.0)
            </span>
          </>
        }
        actions={
          <Link
            href="/app/prompt-studio"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Open Prompt Studio</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        }
        secondaryActions={[
          {
            id: 'load-sample-json',
            label: 'Load Sample JSON',
            onSelect: () => {
              setRawPayload(
                JSON.stringify(
                  {
                    schema_version: '1.0.0',
                    artifact_type: 'study_plan',
                    title: 'Sample Revision Plan',
                    status: 'draft',
                    auto_schedule: false,
                    sessions: [
                      {
                        title: 'Core Concepts Review',
                        duration_minutes: 45,
                      },
                    ],
                  },
                  null,
                  2,
                ),
              );
              setPayloadError(undefined);
            },
          },
          {
            id: 'open-prompt-helper',
            label: 'Prompt Helper',
            href: '/app/prompt-studio',
          },
          {
            id: 'refresh-imports',
            label: isRefreshing ? 'Refreshing...' : 'Refresh History',
            onSelect: () => void handleRefreshImports(),
          },
        ]}
      />

      {/* Visual 3-Step Staging Bar */}
      <nav
        aria-label="JSON import staging progress"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {[
          {
            step: '1. Supply JSON',
            caption: 'Paste payload or upload .json file',
            done: step1Done,
            active: !step1Done,
          },
          {
            step: '2. Validate Schema',
            caption: '6-stage syntax & provenance check',
            done: step2Done,
            active: step1Done && !step2Done,
          },
          {
            step: '3. Approve Draft',
            caption: 'Approve & materialise safely',
            done: step3Done,
            active: step2Done && !step3Done,
          },
        ].map((item) => (
          <div
            key={item.step}
            className={cn(
              'flex items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3',
              item.done
                ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)]'
                : item.active
                  ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)]',
            )}
          >
            <CheckCircle2
              className={cn(
                'h-4 w-4 shrink-0',
                item.done
                  ? 'text-[var(--color-success-ink)]'
                  : item.active
                    ? 'text-[var(--color-brand-primary-ink)]'
                    : 'text-[var(--color-text-muted)]',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--color-text)]">
                {item.step}
              </p>
              <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                {item.caption}
              </p>
            </div>
          </div>
        ))}
      </nav>

      {/* 2-Column Staging & Report Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Supply & Stage JSON (6 cols) */}
        <section
          aria-labelledby="stage-json-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-6"
        >
          <h2
            id="stage-json-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Stage &amp; Validate JSON Draft
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Study plans enter strictly as drafts and never overwrite your
            calendar. Unknown fields are preserved in{' '}
            <code className="font-mono">unsupportedFields</code>.
          </p>

          <form
            onSubmit={(event) => void handleStageDraft(event)}
            className="mt-4 space-y-4"
            noValidate
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Artifact kind (optional)"
                name="expectedKind"
                options={IMPORT_ARTIFACT_OPTIONS}
                value={expectedKind}
                onChange={(event) =>
                  setExpectedKind(
                    event.target.value as '' | ImportArtifactKindView,
                  )
                }
              />
              <Input
                label="Idempotency key (optional)"
                name="idempotencyKey"
                placeholder="e.g., chem-syllabus-batch-1"
                maxLength={128}
                value={idempotencyKey}
                onChange={(event) => setIdempotencyKey(event.target.value)}
              />
            </div>

            <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-3 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary-subtle)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-focus)]">
              <span className="inline-flex items-center gap-2">
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Upload .json file or paste payload below</span>
              </span>
              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]">
                Browse .json
              </span>
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(event) => void handleFileUpload(event)}
              />
            </label>

            <Textarea
              label="JSON payload"
              name="rawPayload"
              rows={10}
              className="font-mono text-xs"
              placeholder='{"schema_version":"1.0.0","artifact_type":"study_plan","title":"...","status":"draft","auto_schedule":false,"sessions":[{"title":"..."}]}'
              value={rawPayload}
              onChange={(event) => {
                setRawPayload(event.target.value);
                if (payloadError) {
                  setPayloadError(undefined);
                }
              }}
              error={payloadError}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={isStaging}
              loadingLabel="Validating & staging..."
            >
              <FileJson2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Validate &amp; Stage Draft</span>
            </Button>
          </form>
        </section>

        {/* Right Pane: Validation Report & Recent Staged History (6 cols) */}
        <div className="space-y-6 lg:col-span-6">
          {activeJob ? (
            <section
              aria-labelledby="validation-report-heading"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-text)]">
                      {activeJob.status === 'approved_imported' ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-[var(--color-brand-secondary-ink)]"
                          aria-hidden="true"
                        />
                      ) : activeJob.status === 'rejected_invalid' ? (
                        <AlertTriangle
                          className="h-3.5 w-3.5 text-[var(--color-danger-ink)]"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{activeJob.status}</span>
                    </span>
                    <span className="font-mono text-xs text-[var(--color-text-muted)]">
                      {activeJob.artifactKind} · v{activeJob.sourceSchemaVersion}
                    </span>
                  </div>
                  <h2
                    id="validation-report-heading"
                    className="mt-2 text-base font-semibold text-[var(--color-text)]"
                  >
                    Preview: {activeJob.report.previewSummary.title}
                  </h2>
                  <p className="mt-0.5 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {activeJob.report.previewSummary.itemCount} item(s) ·{' '}
                    {activeJob.report.errorsCount} error(s) ·{' '}
                    {activeJob.report.warningsCount} warning(s) · Draft only:{' '}
                    {activeJob.report.previewSummary.draftOnly ? 'yes' : 'no'}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => downloadJsonReport(activeJob)}
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Download Report (.json)</span>
                </Button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {activeJob.report.valid &&
                activeJob.status === 'validated_draft' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    isLoading={approvingJobId === activeJob.id}
                    loadingLabel="Approving..."
                    onClick={() => void handleApproveDraft(activeJob.id)}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Approve &amp; stage draft</span>
                  </Button>
                ) : null}

                {activeJob.report.valid && !activeJob.materializedAt ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    isLoading={materializingJobId === activeJob.id}
                    loadingLabel="Materialising..."
                    onClick={() => void handleMaterializeDraft(activeJob.id)}
                  >
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Materialise to workspace</span>
                  </Button>
                ) : null}

                {activeJob.status === 'rejected_invalid' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => handleReloadSnapshotForFix(activeJob)}
                  >
                    <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Load snapshot to fix</span>
                  </Button>
                ) : null}
              </div>

              {actionError ? (
                <div className="mt-4">
                  <StateSurface
                    compact
                    variant="error"
                    badgeLabel="Draft action blocked"
                    title="Could not complete draft action"
                    description={actionError}
                    actionLabel="Dismiss error"
                    onAction={() => setActionError(null)}
                  />
                </div>
              ) : null}

              {activeJob.materializedAt ? (
                <div
                  role="status"
                  className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                        Personal draft materialised (
                        {activeJob.materializedTargetType})
                      </p>
                      <p className="text-xs text-[var(--color-text)]">
                        {activeJob.materializedSummary ??
                          'Draft created in your personal workspace.'}
                      </p>
                      <p className="text-xs font-medium text-[var(--color-text-muted)]">
                        Safety check: drafts are NOT auto-published or
                        auto-scheduled to your calendar.
                        {activeJob.materializedTargetIds &&
                        activeJob.materializedTargetIds.length > 0
                          ? ` Created draft ID(s): ${activeJob.materializedTargetIds.join(', ')}`
                          : ''}
                      </p>
                    </div>
                    <Link
                      href={resolveDestinationHref(
                        activeJob.materializedTargetType,
                      )}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>Open personal draft</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : null}

              {activeJob.report.unsupportedFields.length > 0 ? (
                <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Preserved Unknown / Extension Fields (
                    {activeJob.report.unsupportedFields.length})
                  </p>
                  <p className="mt-1 font-mono text-xs text-[var(--color-text-muted)]">
                    {activeJob.report.unsupportedFields.join(', ')}
                  </p>
                </div>
              ) : null}

              {activeJob.report.issues.length === 0 ? (
                <p className="mt-4 text-xs text-[var(--color-text-muted)]">
                  All 6 validation stages passed with zero errors and zero
                  warnings.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                  {activeJob.report.issues.map((issue, idx) => (
                    <li
                      key={`${issue.code}-${issue.path}-${idx}`}
                      className="py-2.5 text-xs first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 font-mono font-semibold text-[var(--color-text)]">
                          {issue.severity.toUpperCase()}
                        </span>
                        <span className="font-mono text-[var(--color-text-muted)]">
                          [{issue.stage}] {issue.path} ({issue.code})
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--color-text)]">
                        {issue.message}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          <section
            aria-labelledby="recent-imports-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="recent-imports-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Recent Staged &amp; Approved Imports
              </h2>
              <span className="text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
                {jobList.length} total
              </span>
            </div>

            {jobList.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No imports staged yet"
                  title="Stage your first external-AI JSON output on the left"
                  description="Generate a schema-aligned prompt in Prompt Studio, run it in your external AI tool, and paste the JSON here for validation."
                  actionLabel="Go to Prompt Studio"
                  actionHref="/app/prompt-studio"
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {jobList.map((job) => (
                  <li
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-medium text-[var(--color-text)]">
                        {job.report.previewSummary.title}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-[var(--color-text-muted)]">
                        {job.artifactKind} · {job.status} ·{' '}
                        {job.report.errorsCount} err /{' '}
                        {job.report.warningsCount} warn
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={selectedJobId === job.id ? 'primary' : 'secondary'}
                        onClick={() => setSelectedJobId(job.id)}
                      >
                        Inspect
                      </Button>
                      {job.report.valid && job.status === 'validated_draft' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          isLoading={approvingJobId === job.id}
                          loadingLabel="Approving..."
                          onClick={() => void handleApproveDraft(job.id)}
                        >
                          Approve
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
