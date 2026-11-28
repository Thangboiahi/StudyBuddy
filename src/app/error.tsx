'use client';

import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';

export default function RootError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return <RouteErrorBoundary error={error} reset={reset} />;
}
