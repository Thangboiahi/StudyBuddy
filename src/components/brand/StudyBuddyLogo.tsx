import { cn } from '@/lib/cn';

export type LogoStatus =
  | 'idle'
  | 'loading'
  | 'syncing'
  | 'success'
  | 'warning'
  | 'error'
  | 'offline';

export interface StudyBuddyLogoProps {
  readonly size?: number;
  readonly status?: LogoStatus;
  readonly animated?: boolean;
  readonly showWordmark?: boolean;
  readonly showParentBrand?: boolean;
  readonly decorative?: boolean;
  readonly label?: string;
  readonly className?: string;
}

export function StudyBuddyLogo({
  size = 32,
  status,
  animated = false,
  showWordmark = false,
  showParentBrand = false,
  decorative = false,
  label,
  className,
}: StudyBuddyLogoProps) {
  const resolvedStatus: LogoStatus = status ?? (animated ? 'loading' : 'idle');
  const isAnimated = resolvedStatus !== 'idle' && resolvedStatus !== 'offline';
  const defaultBrandLabel = showParentBrand
    ? 'Study Buddy by DD oodle'
    : 'Study Buddy';
  const wordmarkTitle = label ?? 'Study Buddy';
  const computedAriaLabel =
    label ??
    (resolvedStatus !== 'idle'
      ? `${defaultBrandLabel} — ${resolvedStatus}`
      : defaultBrandLabel);

  const svgElement = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-status={resolvedStatus}
      data-animated={isAnimated ? 'true' : 'false'}
      className={cn('sb-logo shrink-0', isAnimated && 'sb-logo-animated')}
      aria-hidden={decorative || showWordmark ? true : undefined}
      focusable={decorative || showWordmark ? 'false' : undefined}
      role={!decorative && !showWordmark ? 'img' : undefined}
      aria-label={!decorative && !showWordmark ? computedAriaLabel : undefined}
    >
      <circle
        className="sb-logo-ring"
        cx="24"
        cy="24"
        r="21"
        fill="none"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <g className="sb-logo-mark">
        <g transform="translate(24 24) scale(0.84) translate(-24 -24)">
          {/* Segment 1: Left open-book / wing geometric shape (Primary channel) */}
          <path
            d="M7 16.5C7 14.8431 8.34315 13.5 10 13.5H19.5C21.433 13.5 23 15.067 23 17V37.5C23 38.6046 22.1046 39.5 21 39.5H10C8.34315 39.5 7 38.1569 7 36.5V16.5Z"
            className="sb-logo-seg-1"
            fill="var(--color-brand-primary)"
          />
          {/* Segment 2: Right open-book / wing geometric shape (Secondary channel) */}
          <path
            d="M25 17C25 15.067 26.567 13.5 28.5 13.5H38C39.6569 13.5 41 14.8431 41 16.5V36.5C41 38.1569 39.6569 39.5 38 39.5H27C25.8954 39.5 25 38.6046 25 37.5V17Z"
            className="sb-logo-seg-2"
            fill="var(--color-brand-secondary)"
          />
          {/* Segment 3: Top center compass / spark diamond node (Accent channel) */}
          <path
            d="M24 4.5L29.5 10L24 15.5L18.5 10L24 4.5Z"
            className="sb-logo-seg-3"
            fill="var(--color-brand-accent)"
          />
        </g>
      </g>
    </svg>
  );

  if (showWordmark) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-2 font-semibold tracking-tight whitespace-nowrap text-[var(--color-text)]',
          className,
        )}
        aria-hidden={decorative ? true : undefined}
      >
        {svgElement}
        {showParentBrand ? (
          <span className="inline-flex flex-col items-start justify-center gap-0.5 leading-none">
            <span>{wordmarkTitle}</span>
            <span className="text-[11px] leading-none font-medium text-[var(--color-text-muted)]">
              by DD oodle
            </span>
          </span>
        ) : (
          <span>{wordmarkTitle}</span>
        )}
      </span>
    );
  }

  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
    >
      {svgElement}
    </span>
  );
}
