'use client';

import { StateSurface } from './StateSurface';

export interface RouteErrorBoundaryProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
  readonly title?: string;
  readonly homeHref?: string;
}

export function RouteErrorBoundary({
  error,
  reset,
  title = 'We ran into a problem loading this page',
  homeHref = '/',
}: RouteErrorBoundaryProps) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <StateSurface
        variant="error"
        title={title}
        description="An unexpected problem occurred while loading this route. You can retry without losing your place or return to a safe page."
        actionLabel="Try again"
        onAction={reset}
        secondaryActionLabel="Back to home"
        secondaryActionHref={homeHref}
        digest={error.digest}
      />
    </div>
  );
}
