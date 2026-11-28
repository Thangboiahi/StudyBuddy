import { cn } from '@/lib/cn';

export interface StudyBuddyLogoProps {
  readonly size?: number;
  readonly animated?: boolean;
  readonly showWordmark?: boolean;
  readonly decorative?: boolean;
  readonly label?: string;
  readonly className?: string;
}

export function StudyBuddyLogo({
  size = 32,
  animated = false,
  showWordmark = false,
  decorative = false,
  label = 'AI Study Buddy',
  className,
}: StudyBuddyLogoProps) {
  const svgElement = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-animated={animated ? 'true' : 'false'}
      className={cn('shrink-0', animated && 'sb-logo-animated')}
      aria-hidden={decorative || showWordmark ? true : undefined}
      focusable={decorative || showWordmark ? 'false' : undefined}
      role={!decorative && !showWordmark ? 'img' : undefined}
      aria-label={!decorative && !showWordmark ? label : undefined}
    >
      {/* Segment 1: Left open-book / wing geometric shape (Primary channel) */}
      <path
        d="M7 16.5C7 14.8431 8.34315 13.5 10 13.5H19.5C21.433 13.5 23 15.067 23 17V37.5C23 38.6046 22.1046 39.5 21 39.5H10C8.34315 39.5 7 38.1569 7 36.5V16.5Z"
        className="sb-logo-seg-1"
        style={{ fill: 'var(--color-brand-primary)' }}
      />
      {/* Segment 2: Right open-book / wing geometric shape (Secondary channel) */}
      <path
        d="M25 17C25 15.067 26.567 13.5 28.5 13.5H38C39.6569 13.5 41 14.8431 41 16.5V36.5C41 38.1569 39.6569 39.5 38 39.5H27C25.8954 39.5 25 38.6046 25 37.5V17Z"
        className="sb-logo-seg-2"
        style={{ fill: 'var(--color-brand-secondary)' }}
      />
      {/* Segment 3: Top center compass / spark diamond node (Accent channel) */}
      <path
        d="M24 4.5L29.5 10L24 15.5L18.5 10L24 4.5Z"
        className="sb-logo-seg-3"
        style={{ fill: 'var(--color-brand-accent)' }}
      />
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
        <span>{label}</span>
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
