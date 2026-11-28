import Link from 'next/link';
import { Lock, ShieldAlert } from 'lucide-react';

interface WorkspaceAccessBoundaryProps {
  readonly workspaceLabel: string;
  readonly status: 401 | 403;
  readonly reason: 'unauthenticated' | 'forbidden' | 'missing_tenant_scope';
}

export function WorkspaceAccessBoundary({
  workspaceLabel,
  status,
  reason,
}: WorkspaceAccessBoundaryProps) {
  const isUnauthenticated = status === 401 || reason === 'unauthenticated';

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
            ? 'This protected workspace enforces server-side session verification and fails closed when no verified session is present. Live authentication flows will be wired in Phase 2.'
            : 'Your verified account does not currently hold the required role or tenant scope for this workspace. Personal learner data remains isolated from institutional scopes.'}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            Return to public landing
          </Link>
        </div>
      </section>
    </main>
  );
}
