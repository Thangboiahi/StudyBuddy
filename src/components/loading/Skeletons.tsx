import { cn } from '@/lib/cn';

export interface SkeletonProps {
  readonly className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'sb-skeleton rounded-md border border-[var(--color-border)]/40 bg-[var(--color-surface-raised)]',
        className,
      )}
    />
  );
}

export interface SkeletonTextProps {
  readonly lines?: number;
  readonly className?: string;
}

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  const safeCount = Math.max(1, lines);
  return (
    <div aria-hidden="true" className={cn('space-y-2.5', className)}>
      {Array.from({ length: safeCount }, (_, index) => {
        const isLast = index === safeCount - 1 && safeCount > 1;
        return (
          <Skeleton
            key={index}
            className={cn('h-3.5', isLast ? 'w-3/5' : 'w-full')}
          />
        );
      })}
    </div>
  );
}

export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      <Skeleton className="h-5 w-24 rounded-full" />
      <Skeleton className="mt-3.5 h-5 w-3/4" />
      <div className="mt-3 space-y-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Skeleton className="h-9 w-24 rounded-lg" />
        <Skeleton className="h-9 w-20 rounded-lg" />
      </div>
    </div>
  );
}

export interface SkeletonListProps {
  readonly rows?: number;
  readonly className?: string;
}

export function SkeletonList({ rows = 4, className }: SkeletonListProps) {
  const safeRows = Math.max(1, rows);
  return (
    <div
      aria-hidden="true"
      className={cn(
        'divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      {Array.from({ length: safeRows }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 p-4"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-6 w-16 shrink-0 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export interface SkeletonTableProps {
  readonly rows?: number;
  readonly columns?: number;
  readonly className?: string;
}

export function SkeletonTable({
  rows = 4,
  columns = 4,
  className,
}: SkeletonTableProps) {
  const safeRows = Math.max(1, rows);
  const safeCols = Math.max(2, Math.min(6, columns));

  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      {/* Mobile stacked card placeholders (<sm) */}
      <div className="space-y-3 sm:hidden">
        {Array.from({ length: safeRows }, (_, rowIndex) => (
          <div
            key={rowIndex}
            className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-5 w-14" />
            </div>
            <Skeleton className="h-3 w-3/4" />
          </div>
        ))}
      </div>

      {/* Tablet/desktop grid (sm+) */}
      <div className="hidden space-y-3 sm:block">
        <div
          className="grid gap-3 border-b border-[var(--color-divider)] pb-3"
          style={{
            gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: safeCols }, (_, colIndex) => (
            <Skeleton key={colIndex} className="h-4 w-4/5" />
          ))}
        </div>
        {Array.from({ length: safeRows }, (_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid gap-3 py-1.5"
            style={{
              gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: safeCols }, (_, colIndex) => (
              <Skeleton
                key={colIndex}
                className={cn('h-3.5', colIndex === 0 ? 'w-11/12' : 'w-3/4')}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const CHART_BAR_HEIGHTS = [
  'h-12',
  'h-24',
  'h-16',
  'h-32',
  'h-20',
  'h-28',
] as const;

export function SkeletonChart({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3.5 w-24" />
      </div>
      <div className="mt-6 flex h-36 items-end justify-between gap-2.5 px-2">
        {CHART_BAR_HEIGHTS.map((heightClass, index) => (
          <Skeleton
            key={index}
            className={cn('w-full max-w-10 rounded-t-md rounded-b-none', heightClass)}
          />
        ))}
      </div>
      <Skeleton className="mt-2 h-2 w-full rounded-full" />
    </div>
  );
}

export function SkeletonQuestionBlock({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      <Skeleton className="h-5 w-32 rounded-full" />
      <div className="mt-4 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <div className="mt-5 space-y-2.5">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex min-h-11 items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5"
          >
            <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-4">
        <Skeleton className="h-10 w-24 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function SkeletonCalendar({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </div>

      {/* Compact stacked agenda rows (<sm) */}
      <div className="mt-4 space-y-2.5 sm:hidden">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3"
          >
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-3.5 w-2/3" />
          </div>
        ))}
      </div>

      {/* 7-column calendar grid (sm+) */}
      <div className="mt-4 hidden grid-cols-7 gap-2 sm:grid">
        {Array.from({ length: 7 }, (_, dayIdx) => (
          <Skeleton key={`hdr-${dayIdx}`} className="h-3 w-full" />
        ))}
        {Array.from({ length: 14 }, (_, cellIdx) => (
          <Skeleton key={`cell-${cellIdx}`} className="h-12 w-full rounded-md" />
        ))}
      </div>
    </div>
  );
}

export interface SkeletonFormProps {
  readonly fields?: number;
  readonly className?: string;
}

export function SkeletonForm({ fields = 3, className }: SkeletonFormProps) {
  const safeFields = Math.max(1, fields);
  return (
    <div
      aria-hidden="true"
      className={cn(
        'space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      {Array.from({ length: safeFields }, (_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
      <div className="pt-2">
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
    </div>
  );
}
