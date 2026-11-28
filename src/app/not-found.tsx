import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 py-12 sm:px-6">
      <section
        aria-labelledby="not-found-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <div
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)]"
          style={{
            backgroundColor: 'var(--color-brand-primary-subtle)',
            color: 'var(--color-brand-primary-ink)',
          }}
        >
          <Compass className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
          HTTP 404
        </p>
        <h1
          id="not-found-heading"
          className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-text)]"
        >
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
          The page you requested does not exist or is not available in this
          Phase 1 foundation build.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
