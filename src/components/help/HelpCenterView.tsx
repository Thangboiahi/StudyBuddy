'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { useOptionalOnboarding } from '@/components/onboarding/onboarding-context';
import { getAllTours } from '@/components/onboarding/tour-definitions';
import { Button } from '@/components/ui/Button';
import { MetricStatTile } from '@/components/ui/DataViz';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/FormControls';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { WorkspacePageHeader } from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  KEYBOARD_SHORTCUTS,
  SAMPLE_TEMPLATES,
  buildArticleMarkdown,
  filterHelpArticles,
  filterSampleTemplates,
  getHelpArticleBySlug,
  getHelpCategoryLabel,
  type HelpCategoryId,
  type SampleTemplate,
} from './help-content';

export type HelpCenterTabId = 'tutorials' | 'templates' | 'shortcuts';

export interface HelpCenterViewProps {
  readonly initialArticleSlug?: string | null;
  readonly initialTab?: HelpCenterTabId;
  readonly userRoles?: readonly string[];
}

function triggerUtf8Download(
  filename: string,
  content: string,
  mimeType: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(objectUrl);
}

export function HelpCenterView({
  initialArticleSlug = null,
  initialTab = 'tutorials',
  userRoles = [],
}: HelpCenterViewProps) {
  const onboarding = useOptionalOnboarding();
  const tours = useMemo(() => getAllTours(), []);

  const validInitialArticle = getHelpArticleBySlug(initialArticleSlug);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    validInitialArticle?.slug ?? null,
  );
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [guideQuery, setGuideQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | 'all'>('all');
  const [templateQuery, setTemplateQuery] = useState('');
  const [copiedTemplateId, setCopiedTemplateId] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const filteredArticles = useMemo(
    () => filterHelpArticles(guideQuery, selectedCategory),
    [guideQuery, selectedCategory],
  );

  const filteredTemplates = useMemo(
    () => filterSampleTemplates(templateQuery),
    [templateQuery],
  );

  const activeArticle = useMemo(
    () => getHelpArticleBySlug(selectedSlug),
    [selectedSlug],
  );

  const hasGuideFilters =
    guideQuery.trim().length > 0 || selectedCategory !== 'all';
  const hasTemplateFilters = templateQuery.trim().length > 0;

  function resetGuideFilters() {
    setGuideQuery('');
    setSelectedCategory('all');
  }

  function resetTemplateFilters() {
    setTemplateQuery('');
  }

  async function handleCopyTemplate(template: SampleTemplate) {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== 'function'
    ) {
      setCopyFeedback(
        'Clipboard API is unavailable in this browser context. Use Download File instead.',
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(template.content);
      setCopiedTemplateId(template.id);
      setCopyFeedback(`Copied "${template.title}" to clipboard.`);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          setCopiedTemplateId((prev) => (prev === template.id ? null : prev));
        }, 2400);
      }
    } catch {
      setCopyFeedback(
        'Unable to access clipboard automatically. Use Download File or copy from the preview.',
      );
    }
  }

  function handleDownloadArticle(slug: string) {
    const article = getHelpArticleBySlug(slug);
    if (!article) {
      return;
    }
    triggerUtf8Download(
      article.filename,
      buildArticleMarkdown(article),
      'text/markdown',
    );
  }

  function handlePrintGuide() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  const headerBadges =
    userRoles.length > 0 ? (
      <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
        {userRoles.length} active {userRoles.length === 1 ? 'role' : 'roles'}
      </span>
    ) : null;

  const tutorialsTabContent = (
    <div className="space-y-5 pt-4">
      <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <Input
              label="Search tutorials and guides"
              type="search"
              value={guideQuery}
              onChange={(event) => setGuideQuery(event.target.value)}
              placeholder="Search JSON validation, Prompt Studio, Error Notebook, privacy, exams..."
            />
          </div>
          {hasGuideFilters ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={resetGuideFilters}
              className="self-start sm:self-end"
            >
              Reset filters
            </Button>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Filter guides by category"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={cn(
              'inline-flex min-h-10 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
              selectedCategory === 'all'
                ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
            )}
          >
            All Guides ({HELP_ARTICLES.length})
          </button>

          {HELP_CATEGORIES.map((category) => {
            const active = selectedCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category.id)}
                className={cn(
                  'inline-flex min-h-10 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  active
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
        <p>
          Showing <strong className="text-[var(--color-text)]">{filteredArticles.length}</strong> of{' '}
          {HELP_ARTICLES.length} Blueprint guides
        </p>
        <p>Click any guide to open full checklist, Print, or Download .md</p>
      </div>

      {filteredArticles.length === 0 ? (
        <StateSurface
          variant="empty"
          title="No matching guides found"
          description="Try clearing your search terms or switching back to All Guides."
          actionLabel="Reset filters"
          onAction={resetGuideFilters}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredArticles.map((article) => (
            <article
              key={article.slug}
              className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                    {getHelpCategoryLabel(article.category)}
                  </span>
                  <span className="text-xs font-medium text-[var(--color-text-muted)]">
                    {article.readMinutes} min read
                  </span>
                </div>

                <h2 className="text-base font-bold text-[var(--color-text)]">
                  {article.title}
                </h2>
                <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                  {article.summary}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {article.audienceRoles.map((roleLabel) => (
                    <span
                      key={roleLabel}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]"
                    >
                      {roleLabel}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3">
                <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                  {article.sections.length} sections
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownloadArticle(article.slug)}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>.md</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedSlug(article.slug)}
                  >
                    Read Guide
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  const templatesTabContent = (
    <div className="space-y-5 pt-4">
      <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <Input
            label="Search starter templates"
            type="search"
            value={templateQuery}
            onChange={(event) => setTemplateQuery(event.target.value)}
            placeholder="Filter syllabus, study plan, question bank, or 0-credit prompt..."
          />
        </div>
        {hasTemplateFilters ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={resetTemplateFilters}
            className="self-start sm:self-end"
          >
            Reset filters
          </Button>
        ) : null}
      </div>

      {copyFeedback ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--color-brand-secondary-ink)]"
        >
          {copyFeedback}
        </div>
      ) : null}

      {filteredTemplates.length === 0 ? (
        <StateSurface
          variant="empty"
          title="No matching templates"
          description="Clear the template filter to browse all 4 JSON v1.0.0 and external-AI starter recipes."
          actionLabel="Reset filters"
          onAction={resetTemplateFilters}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredTemplates.map((template) => {
            const isCopied = copiedTemplateId === template.id;
            return (
              <section
                key={template.id}
                aria-labelledby={`template-heading-${template.id}`}
                className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                      {template.badge}
                    </span>
                    <span className="font-mono text-xs text-[var(--color-text-muted)]">
                      {template.filename}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2
                      id={`template-heading-${template.id}`}
                      className="text-base font-bold text-[var(--color-text)]"
                    >
                      {template.title}
                    </h2>
                    <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                      {template.summary}
                    </p>
                  </div>

                  <pre className="sb-scroll-surface max-h-56 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 font-mono text-xs leading-5 text-[var(--color-text)]">
                    <code>{template.content}</code>
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        void handleCopyTemplate(template);
                      }}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Template</span>
                        </>
                      )}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        triggerUtf8Download(
                          template.filename,
                          template.content,
                          template.mimeType,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download File</span>
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {template.secondaryHref && template.secondaryLabel ? (
                      <Link
                        href={template.secondaryHref}
                        className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                      >
                        {template.secondaryLabel}
                      </Link>
                    ) : null}
                    <Link
                      href={template.targetHref}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-primary-ink)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>{template.targetLabel}</span>
                      <WorkspaceIcon id="chevron-right" size={14} />
                    </Link>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );

  const shortcutsTabContent = (
    <div className="space-y-5 pt-4">
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <h2 className="text-base font-bold text-[var(--color-text)]">
          Global Keyboard Navigation &amp; Overlay Controls
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Every Study Buddy overlay, tablist, and spotlight walkthrough preserves keyboard focus restoration and honors reduced-motion OS preferences.
        </p>

        {/* Mobile stacked cards (< sm) */}
        <div className="mt-4 space-y-3 sm:hidden">
          {KEYBOARD_SHORTCUTS.map((shortcut) => (
            <div
              key={shortcut.keys}
              className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-text)]">
                  {shortcut.keys}
                </kbd>
                <span className="text-xs font-medium text-[var(--color-text-muted)]">
                  {shortcut.scope}
                </span>
              </div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {shortcut.action}
              </p>
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                {shortcut.note}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop & Tablet table (>= sm) */}
        <div className="mt-4 hidden overflow-x-auto sm:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                <th className="py-2.5 pr-4 font-semibold">Shortcut</th>
                <th className="py-2.5 pr-4 font-semibold">Scope</th>
                <th className="py-2.5 pr-4 font-semibold">Action</th>
                <th className="py-2.5 font-semibold">Behaviour</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-divider)]">
              {KEYBOARD_SHORTCUTS.map((shortcut) => (
                <tr key={shortcut.keys}>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 font-mono text-xs font-semibold text-[var(--color-text)]">
                      {shortcut.keys}
                    </kbd>
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium text-[var(--color-text-muted)]">
                    {shortcut.scope}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[var(--color-text)]">
                    {shortcut.action}
                  </td>
                  <td className="py-3 text-xs leading-5 text-[var(--color-text-muted)]">
                    {shortcut.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-[var(--color-text)]">
              Three-Channel Theme Studio &amp; Contrast Guard
            </h3>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Adjust Light/Dark/System appearance, tune the 3 primary colour channels, and verify WCAG 2.2 AA contrast ratios across your workspaces.
            </p>
          </div>
          <div>
            <Link
              href="/theme"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <WorkspaceIcon id="palette" size={16} />
              <span>Open Theme Studio</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-[var(--color-text)]">
              Account Identity, Active Roles &amp; Privacy Boundary
            </h3>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Inspect your server-verified role grants, institutional memberships, theme sync, and guardian supervision fail-closed status.
            </p>
          </div>
          <div>
            <Link
              href="/app/account"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <WorkspaceIcon id="user" size={16} />
              <span>Account &amp; Privacy Preferences</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );

  const tabItems: TabItem[] = [
    {
      id: 'tutorials',
      label: `Tutorials & Guides (${HELP_ARTICLES.length})`,
      content: tutorialsTabContent,
    },
    {
      id: 'templates',
      label: `Sample Templates (${SAMPLE_TEMPLATES.length})`,
      content: templatesTabContent,
    },
    {
      id: 'shortcuts',
      label: 'Keyboard Shortcuts',
      content: shortcutsTabContent,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Help & Tutorials"
        title="Tutorials, Guides & Templates"
        subtitle="Printable Blueprint workflow guides, schema v1.0.0 starter JSON & prompt templates, interactive workspace tours, and keyboard shortcuts."
        badges={headerBadges}
        actions={
          <>
            {onboarding ? (
              <Button
                variant="primary"
                onClick={() => onboarding.openWizard()}
              >
                <WorkspaceIcon id="sparkles" size={16} />
                <span>Run 60-Second Setup</span>
              </Button>
            ) : null}
            <Link
              href="/app/prompt-studio"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <WorkspaceIcon id="code" size={16} />
              <span>Browse Prompt Studio</span>
            </Link>
          </>
        }
      />

      {/* Quick Launch & Stats Strip */}
      <section
        aria-label="Help center overview"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <MetricStatTile
          label="Blueprint Guides"
          value={String(HELP_ARTICLES.length)}
          caption="Searchable, printable & Markdown export"
          tone="primary"
        />
        <MetricStatTile
          label="Sample Templates"
          value={String(SAMPLE_TEMPLATES.length)}
          caption="Valid v1.0.0 JSON & 0-credit Prompt"
          tone="secondary"
        />
        <MetricStatTile
          label="Interactive Tours"
          value={String(tours.length)}
          caption="Spotlight walkthroughs across core loops"
          tone="accent"
        />
        <MetricStatTile
          label="External AI Credits"
          value="0 Credits"
          caption="Prompt Studio + JSON Import stay free"
          tone="success"
        />
      </section>

      {/* Direct tour launchers */}
      <section
        aria-labelledby="help-tour-launchers-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            <h2
              id="help-tour-launchers-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Replay an Interactive Spotlight Tour
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Launch any guided tour directly on its destination workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tours.map((tour) => (
              <Link
                key={tour.id}
                href={tour.entryPath}
                onClick={() => onboarding?.queueTourForNavigation(tour.id)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] hover:text-[var(--color-brand-primary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <WorkspaceIcon id="play" size={14} />
                <span>{tour.shortLabel}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Tabs
        items={tabItems}
        value={activeTab}
        onValueChange={setActiveTab}
        ariaLabel="Help center sections"
      />

      {/* Guide Reader Slide-Over Drawer */}
      <Drawer
        open={Boolean(activeArticle)}
        onClose={() => setSelectedSlug(null)}
        side="right"
        bottomSheetOnMobile
        className="sm:max-w-2xl"
        title={activeArticle?.title ?? 'Guide Reader'}
        description={activeArticle?.summary}
        footer={
          <Button variant="secondary" onClick={() => setSelectedSlug(null)}>
            Close Guide
          </Button>
        }
      >
        {activeArticle ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-divider)] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                  {getHelpCategoryLabel(activeArticle.category)}
                </span>
                <span className="text-xs font-medium text-[var(--color-text-muted)]">
                  {activeArticle.readMinutes} min read
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDownloadArticle(activeArticle.slug)}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download .md</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrintGuide}
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print Guide</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeArticle.audienceRoles.map((roleLabel) => (
                <span
                  key={roleLabel}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]"
                >
                  {roleLabel}
                </span>
              ))}
            </div>

            <div className="space-y-5">
              {activeArticle.sections.map((section) => (
                <section key={section.heading} className="space-y-2">
                  <h3 className="text-base font-bold text-[var(--color-text)]">
                    {section.heading}
                  </h3>
                  <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                    {section.body}
                  </p>
                  {section.checklist && section.checklist.length > 0 ? (
                    <ul className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
                      {section.checklist.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-sm leading-5 text-[var(--color-text)]"
                        >
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success-ink)]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
