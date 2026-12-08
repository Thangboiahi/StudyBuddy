'use client';

import Link from 'next/link';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getNextRovingIndex } from './a11y';
import { Button, type ButtonVariant } from './Button';

export interface DropdownMenuItem {
  readonly id: string;
  readonly label: string;
  readonly href?: string;
  readonly onSelect?: () => void;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
}

export interface DropdownMenuTriggerProps {
  readonly open: boolean;
  readonly toggle: () => void;
  readonly ariaProps: {
    readonly 'aria-haspopup': 'menu';
    readonly 'aria-expanded': boolean;
    readonly 'aria-controls': string;
  };
}

export interface DropdownMenuProps {
  readonly triggerLabel?: string;
  readonly triggerVariant?: ButtonVariant;
  readonly trigger?: (props: DropdownMenuTriggerProps) => ReactNode;
  readonly align?: 'start' | 'end';
  readonly items: readonly DropdownMenuItem[];
  readonly ariaLabel?: string;
  readonly className?: string;
}

export function DropdownMenu({
  triggerLabel = 'Menu',
  triggerVariant = 'secondary',
  trigger,
  align = 'start',
  items,
  ariaLabel,
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapperRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }

    const firstEnabledIndex = items.findIndex((item) => !item.disabled);
    if (firstEnabledIndex >= 0) {
      itemRefs.current[firstEnabledIndex]?.focus();
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerWrapperRef.current?.querySelector('button')?.focus();
      } else if (event.key === 'Tab') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, items]);

  const handleMenuItemKeyDown = (
    event: KeyboardEvent<HTMLElement>,
    index: number,
  ) => {
    const nextIndex = getNextRovingIndex(index, event.key, items.length, 'vertical');
    if (nextIndex === null) {
      return;
    }

    event.preventDefault();

    let candidate = nextIndex;
    let attempts = 0;
    while (items[candidate]?.disabled && attempts < items.length) {
      const step = event.key === 'ArrowUp' || event.key === 'End' ? -1 : 1;
      candidate = (candidate + step + items.length) % items.length;
      attempts += 1;
    }

    if (!items[candidate]?.disabled) {
      itemRefs.current[candidate]?.focus();
    }
  };

  const toggle = () => setOpen((current) => !current);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <div ref={triggerWrapperRef}>
        {trigger ? (
          trigger({
            open,
            toggle,
            ariaProps: {
              'aria-haspopup': 'menu',
              'aria-expanded': open,
              'aria-controls': menuId,
            },
          })
        ) : (
          <Button
            variant={triggerVariant}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={toggle}
          >
            <span>{triggerLabel}</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-150',
                open && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </Button>
        )}
      </div>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={ariaLabel ?? triggerLabel}
          className={cn(
            'sb-overlay-panel absolute top-full z-[var(--z-dropdown)] mt-2 min-w-52 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] p-1.5 shadow-[var(--shadow-overlay)]',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item, index) => {
            const itemClasses = cn(
              'flex min-h-11 w-full items-center rounded-[var(--radius-md)] px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
              item.disabled
                ? 'cursor-not-allowed opacity-50'
                : 'hover:bg-[var(--color-surface-raised)]',
            );

            const itemStyle = item.destructive
              ? { color: 'var(--color-danger-ink)' }
              : { color: 'var(--color-text)' };

            if (item.href && !item.disabled) {
              return (
                <Link
                  key={item.id}
                  ref={(element) => {
                    itemRefs.current[index] = element;
                  }}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  onKeyDown={(event) => handleMenuItemKeyDown(event, index)}
                  className={itemClasses}
                  style={itemStyle}
                >
                  {item.label}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                ref={(element) => {
                  itemRefs.current[index] = element;
                }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) {
                    return;
                  }
                  setOpen(false);
                  item.onSelect?.();
                  triggerWrapperRef.current?.querySelector('button')?.focus();
                }}
                onKeyDown={(event) => handleMenuItemKeyDown(event, index)}
                className={itemClasses}
                style={itemStyle}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
