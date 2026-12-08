import Link from 'next/link';

export interface WorkspaceAccessBoundaryProps {
  readonly status: 401 | 403 | 'unauthenticated' | 'forbidden';
  readonly workspaceLabel?: string;
  readonly workspaceTitle?: string;
  readonly reason?: string;
  readonly message?: string;
  readonly reasonCode: string;
  readonly signInUrl?: string;
  readonly requiredRoles?: readonly string[];
}

export function WorkspaceAccessBoundary({
  status,
  workspaceLabel,
  workspaceTitle,
  reason,
  message,
  reasonCode,
  signInUrl = '/auth/sign-in',
  requiredRoles,
}: WorkspaceAccessBoundaryProps) {
  const isUnauthenticated = status === 401 || status === 'unauthenticated';
  const spaceName = workspaceTitle ?? workspaceLabel ?? 'this workspace';
  const detailMessage =
    message ?? reason ?? 'Additional role access is required for this area.';

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[75dvh] max-w-xl flex-col justify-center px-4 py-12 sm:px-6"
    >
      <section
        aria-labelledby="access-boundary-heading"
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--color-warning)]"
          />
          <span>
            {isUnauthenticated ? 'Sign in needed' : 'Role access required'}
          </span>
        </div>

        <h1
          id="access-boundary-heading"
          className="text-xl font-bold tracking-tight text-[var(--color-text)] sm:text-2xl"
        >
          {isUnauthenticated
            ? 'Sign in to continue'
            : "You don't have access to this space"}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
          {isUnauthenticated
            ? `Sign in to open ${spaceName} and pick up right where you left off.`
            : `This area (${spaceName}) is for a different role. Switch workspaces or ask your institution admin for access.`}
        </p>

        <details className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-xs text-[var(--color-text-muted)]">
          <summary className="cursor-pointer font-medium text-[var(--color-text)] select-none">
            Details
          </summary>
          <div className="mt-2 space-y-1">
            <p>{detailMessage}</p>
            <p>
              Reference: <code className="font-mono">{reasonCode}</code>
            </p>
            {requiredRoles && requiredRoles.length > 0 ? (
              <p>
                Required role:{' '}
                <code className="font-mono">{requiredRoles.join(' | ')}</code>
              </p>
            ) : null}
          </div>
        </details>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isUnauthenticated ? (
            <Link
              href={signInUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              Sign in
            </Link>
          ) : (
            <Link
              href="/app"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              Go to Today dashboard
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
          >
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
