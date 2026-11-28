'use client';

import { AlertCircle, RotateCcw } from 'lucide-react';
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        className="flex min-h-dvh items-center justify-center p-4 antialiased sm:p-6"
        style={{
          backgroundColor: 'var(--color-bg, Canvas)',
          color: 'var(--color-text, CanvasText)',
        }}
      >
        <main
          role="alert"
          aria-live="assertive"
          className="w-full max-w-lg rounded-xl border p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--color-surface, Canvas)',
            borderColor: 'var(--color-border, GrayText)',
          }}
        >
          <div className="flex items-start gap-3.5">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wider uppercase">
                Application error
              </p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight">
                AI Study Buddy encountered a critical error
              </h1>
              <p className="mt-2 text-sm leading-6 opacity-80">
                The page could not finish rendering. Retry below to reload the
                application cleanly.
              </p>
              {error.digest ? (
                <p className="mt-3 text-xs opacity-75">
                  Reference ID: <code className="font-mono">{error.digest}</code>
                </p>
              ) : null}
              <div className="mt-5">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--color-brand-primary, Highlight)',
                    color: 'var(--color-brand-primary-fg, HighlightText)',
                  }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
