import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly isLoading?: boolean;
  readonly loadingLabel?: string;
  readonly fullWidth?: boolean;
  readonly children?: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 py-2 text-xs',
  md: 'min-h-11 px-4 py-2.5 text-sm',
  lg: 'min-h-12 px-5 py-3 text-sm',
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border border-transparent font-semibold shadow-[var(--shadow-sm)] hover:opacity-95',
  secondary:
    'border border-[var(--color-border)] bg-[var(--color-surface)] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
  ghost:
    'border border-transparent bg-transparent font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
  danger: 'border border-transparent font-semibold shadow-[var(--shadow-sm)] hover:opacity-95',
};

function getVariantStyle(variant: ButtonVariant, isDisabled: boolean): CSSProperties | undefined {
  if (isDisabled) {
    return {
      backgroundColor: 'var(--color-disabled)',
      color: 'var(--color-disabled-text)',
      borderColor: 'var(--color-border)',
    };
  }

  if (variant === 'primary') {
    return {
      backgroundColor: 'var(--color-brand-primary)',
      color: 'var(--color-brand-primary-fg)',
    };
  }

  if (variant === 'danger') {
    return {
      backgroundColor: 'var(--color-danger)',
      color: 'var(--color-danger-fg)',
    };
  }

  return undefined;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  isLoading = false,
  loadingLabel,
  fullWidth = false,
  type = 'button',
  disabled = false,
  className,
  style,
  children,
  ...rest
}: ButtonProps) {
  const effectiveDisabled = Boolean(disabled || isLoading);
  const variantStyle = getVariantStyle(variant, effectiveDisabled);

  return (
    <button
      type={type}
      disabled={effectiveDisabled}
      aria-busy={isLoading ? 'true' : undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-md)] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed',
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        fullWidth && 'w-full',
        className,
      )}
      style={{
        ...variantStyle,
        ...style,
      }}
      {...rest}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>{loadingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
