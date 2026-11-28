'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface CollapsibleProps {
  readonly title: string;
  readonly description?: string;
  readonly defaultOpen?: boolean;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: ReactNode;
  readonly className?: string;
  readonly id?: string;
}

export function Collapsible({
  title,
  description,
  defaultOpen = false,
  open,
  onOpenChange,
  children,
  className,
  id,
}: CollapsibleProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);

  const isOpen = open !== undefined ? open : uncontrolledOpen;

  const toggleOpen = () => {
    const next = !isOpen;
    if (open === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <div
      className={cn(
        'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
        className,
      )}
    >
      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggleOpen}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[var(--radius-lg)] px-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[var(--color-text)]">{title}</span>
          {description ? (
            <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
              {description}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-[var(--color-text-muted)] transition-transform duration-150',
            isOpen && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        hidden={!isOpen}
        className="border-t border-[var(--color-divider)] px-4 py-3 text-sm text-[var(--color-text)]"
      >
        {children}
      </div>
    </div>
  );
}
