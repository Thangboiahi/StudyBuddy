import type { Metadata } from 'next';
import Link from 'next/link';
import { UiPreviewShowcase } from '@/components/ui/UiPreviewShowcase';

export const metadata: Metadata = {
  title: 'UI Controls & Shell Preview',
  description:
    'Interactive QA gallery for the AI Study Buddy responsive app shell, accessible custom form controls, overlays, and CSS-styled native scroll surfaces.',
};

export default function UiPreviewPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col gap-3 border-b border-[var(--color-divider)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Phase 1 · P1-04 Design System QA
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Responsive Shell, Controls &amp; Overlays
          </h1>
          <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
            Semantic HTML controls, keyboard-accessible overlays, safe-area sticky bars, and native scroll surfaces built with zero third-party UI dependencies.
          </p>
        </div>

        <Link
          href="/theme"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
        >
          Customize Theme Tokens
        </Link>
      </div>

      <UiPreviewShowcase />
    </main>
  );
}
