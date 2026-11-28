'use client';

import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';

export default function InstitutionWorkspaceError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={error}
      reset={reset}
      title="Unable to load Institution Workspace"
      homeHref="/"
    />
  );
}
