'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { useOptionalOnboarding } from '@/components/onboarding/onboarding-context';
import type { TourId } from '@/components/onboarding/types';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import {
  getContextualGuideForPath,
  getHelpArticleBySlug,
  getHelpCategoryLabel,
  type HelpArticle,
} from './help-content';

export interface ContextualGuideDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly pathname?: string;
  readonly onStartTour?: (tourId: TourId) => void;
}

export function ContextualGuideDrawer({
  open,
  onClose,
  pathname,
  onStartTour,
}: ContextualGuideDrawerProps) {
  const routerPathname = usePathname();
  const onboarding = useOptionalOnboarding();

  const resolvedPathname = pathname ?? routerPathname ?? '/app';
  const guide = getContextualGuideForPath(resolvedPathname);
  const startTourHandler = onStartTour ?? onboarding?.startTour;

  const relatedArticles: HelpArticle[] = [];
  for (const slug of guide.relatedArticleSlugs) {
    const match = getHelpArticleBySlug(slug);
    if (match) {
      relatedArticles.push(match);
    }
  }

  function handleLaunchTour(tourId: TourId) {
    onClose();
    if (!startTourHandler || typeof window === 'undefined') {
      return;
    }
    window.setTimeout(() => {
      startTourHandler(tourId);
    }, 0);
  }

  function handleLinkNavigate() {
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        onClose();
      }, 0);
    } else {
      onClose();
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="right"
      bottomSheetOnMobile
      title={guide.title}
      description={guide.eyebrow}
      footer={
        <>
          <Link
            href="/app/help"
            onClick={handleLinkNavigate}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
          >
            <WorkspaceIcon id="book" size={16} />
            <span>Browse Full Help Center</span>
          </Link>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm leading-6 text-[var(--color-text-muted)]">
          {guide.summary}
        </p>

        {/* Quick steps */}
        <section aria-labelledby="contextual-guide-steps-heading" className="space-y-2.5">
          <h3
            id="contextual-guide-steps-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]"
          >
            How this workspace works
          </h3>
          <ol className="space-y-2">
            {guide.quickSteps.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-subtle)] text-xs font-bold text-[var(--color-brand-primary-ink)]">
                  {index + 1}
                </span>
                <span className="text-sm leading-5 text-[var(--color-text)]">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* Key integrity & privacy callout */}
        <section
          aria-labelledby="contextual-guide-rule-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] p-4"
        >
          <div className="flex items-start gap-2.5">
            <WorkspaceIcon
              id="shield"
              size={18}
              className="mt-0.5 text-[var(--color-brand-secondary-ink)]"
            />
            <div className="min-w-0 space-y-1">
              <h3
                id="contextual-guide-rule-heading"
                className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-secondary-ink)]"
              >
                Key Privacy &amp; Integrity Rule
              </h3>
              <p className="text-sm leading-5 text-[var(--color-text)]">
                {guide.keyRule}
              </p>
            </div>
          </div>
        </section>

        {/* Optional 1-click spotlight tour trigger */}
        {guide.relatedTourId && startTourHandler ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-[var(--color-text)]">
                  Interactive Spotlight Walkthrough
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Highlight key controls step by step on this workspace.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleLaunchTour(guide.relatedTourId!)}
              >
                <WorkspaceIcon id="play" size={15} />
                <span>Start Interactive Page Tour</span>
              </Button>
            </div>
          </div>
        ) : null}

        {/* Keyboard shortcuts strip */}
        <section
          aria-labelledby="contextual-guide-shortcuts-heading"
          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5"
        >
          <h3
            id="contextual-guide-shortcuts-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]"
          >
            Keyboard Shortcuts
          </h3>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs">
              <span className="text-[var(--color-text-muted)]">Command Palette</span>
              <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-text)]">
                Cmd / Ctrl + K
              </kbd>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs">
              <span className="text-[var(--color-text-muted)]">Close Dialogs</span>
              <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-text)]">
                Esc
              </kbd>
            </div>
          </div>
        </section>

        {/* Related guides */}
        {relatedArticles.length > 0 ? (
          <section aria-labelledby="contextual-guide-related-heading" className="space-y-2">
            <h3
              id="contextual-guide-related-heading"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]"
            >
              Related Deep-Dive Guides
            </h3>
            <ul className="space-y-2">
              {relatedArticles.map((article) => (
                <li key={article.slug}>
                  <Link
                    href={`/app/help?article=${article.slug}`}
                    onClick={handleLinkNavigate}
                    className="flex min-h-11 items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {article.title}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {getHelpCategoryLabel(article.category)} · {article.readMinutes} min read
                      </p>
                    </div>
                    <WorkspaceIcon
                      id="chevron-right"
                      size={16}
                      className="mt-0.5 text-[var(--color-text-muted)]"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Drawer>
  );
}
