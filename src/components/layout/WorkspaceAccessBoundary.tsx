import Link from 'next/link';
import { Lock, ShieldAlert } from 'lucide-react';
import { buildSignInUrl } from '@/lib/security/redirect';

interface WorkspaceAccessBoundaryProps {
  readonly workspaceLabel: string;
  readonly status: 401 | 403;
  readonly reason: 'unauthenticated' | 'forbidden' | 'missing_tenant_scope';
  readonly reasonCode?: string;
  readonly signInUrl?: string;
}

export function WorkspaceAccessBoundary({
  workspaceLabel,
  status,
  reason,
  reasonCode,
  signInUrl,
}: WorkspaceAccessBoundaryProps) {
  const isUnauthenticated = status === 401 || reason === 'unauthenticated';
  const resolvedSignInUrl = signInUrl ?? buildSignInUrl('/app');

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-12 sm:px-6">
      <section
        aria-labelledby="workspace-access-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <div
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)]"
          style={{
            backgroundColor: isUnauthenticated
              ? 'var(--color-brand-primary-subtle)'
              : 'var(--color-danger-subtle)',
            color: isUnauthenticated
              ? 'var(--color-brand-primary-ink)'
              : 'var(--color-danger-ink)',
          }}
        >
          {isUnauthenticated ? (
            <Lock className="h-5 w-5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          )}
        </div>

        <p className="text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
          HTTP {status} · Protected Workspace Boundary
        </p>

        <h1
          id="workspace-access-heading"
          className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-text)]"
        >
          {isUnauthenticated
            ? `Sign-in required for ${workspaceLabel}`
            : `Access denied for ${workspaceLabel}`}
        </h1>

        <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
          {isUnauthenticated
            ? 'This protected workspace enforces server-verified HTTP-only session cookies and fails closed when no active verified session is present.'
            : 'Your verified universal account does not currently hold the required role or tenant scope for this workspace. Personal learner data remains isolated from institutional scopes.'}
        </p>

        {!isUnauthenticated && reasonCode ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 font-mono text-xs text-[var(--color-text-muted)]">
            <span>Policy code:</span>
            <span className="font-semibold text-[var(--color-text)]">
              {reasonCode}
            </span>
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          {isUnauthenticated ? (
            <>
              <Link
                href={resolvedSignInUrl}
                className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Sign in to continue
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Return to public landing
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/app"
                className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Go to Learner Workspace
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Return to public landing
              </Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
