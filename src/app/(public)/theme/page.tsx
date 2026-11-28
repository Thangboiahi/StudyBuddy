import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ThemeEditorWorkbench } from '@/components/theme/ThemeEditorWorkbench';

export const metadata: Metadata = {
  title: 'Theme Studio',
  description:
    'Configure AI Study Buddy light/dark/system modes, curated WCAG 2.2 AA presets, and three primary brand colour channels with JSON export and import.',
};

export default function ThemeStudioPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-divider)] pb-6">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--color-brand-primary-ink)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Theme Studio
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
            Customize the three primary brand channels while keeping surfaces,
            neutral typography, borders, and semantic status tokens accessible
            across light and dark modes.
          </p>
        </div>
      </div>

      <ThemeEditorWorkbench />
    </main>
  );
}
