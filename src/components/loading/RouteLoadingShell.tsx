import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { cn } from '@/lib/cn';
import {
  Skeleton,
  SkeletonCalendar,
  SkeletonCard,
  SkeletonList,
  SkeletonQuestionBlock,
  SkeletonText,
} from './Skeletons';

export type RouteLoadingVariant = 'public' | 'workspace' | 'list' | 'detail';

export interface RouteLoadingShellProps {
  readonly label?: string;
  readonly variant?: RouteLoadingVariant;
  readonly className?: string;
}

export function RouteLoadingShell({
  label = 'Loading page...',
  variant = 'public',
  className,
}: RouteLoadingShellProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12',
        className,
      )}
    >
      <div
        role="status"
        aria-live="polite"
        className="mb-6 flex items-center gap-2.5 text-sm font-medium text-[var(--color-text-muted)]"
      >
        <StudyBuddyLogo size={24} status="loading" decorative />
        <span>{label}</span>
      </div>

      {variant === 'public' ? (
        <div className="space-y-8">
          <div className="max-w-2xl space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : null}

      {variant === 'workspace' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <Skeleton className="h-6 w-48" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <SkeletonCard />
            <SkeletonList rows={3} />
            <SkeletonCalendar />
          </div>
        </div>
      ) : null}

      {variant === 'list' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-11 w-full sm:max-w-xs rounded-lg" />
            <Skeleton className="h-11 w-32 rounded-lg" />
          </div>
          <SkeletonList rows={5} />
        </div>
      ) : null}

      {variant === 'detail' ? (
        <div className="space-y-6">
          <Skeleton className="h-4 w-44" />
          <SkeletonText lines={3} />
          <SkeletonQuestionBlock />
        </div>
      ) : null}
    </div>
  );
}
