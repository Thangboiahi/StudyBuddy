'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { getNextRovingIndex } from './a11y';

export interface TabItem {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
  readonly disabled?: boolean;
}

export interface TabsProps {
  readonly items: readonly TabItem[];
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onValueChange?: (value: string) => void;
  readonly ariaLabel: string;
  readonly className?: string;
}

export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
  ariaLabel,
  className,
}: TabsProps) {
  const baseId = useId();
  const initialId =
    defaultValue ??
    items.find((item) => !item.disabled)?.id ??
    items[0]?.id ??
    '';
  const [uncontrolledValue, setUncontrolledValue] = useState(initialId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeValue = value !== undefined ? value : uncontrolledValue;

  const selectTab = (nextId: string) => {
    if (value === undefined) {
      setUncontrolledValue(nextId);
    }
    onValueChange?.(nextId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = getNextRovingIndex(index, event.key, items.length, 'horizontal');
    if (nextIndex === null) {
      return;
    }

    event.preventDefault();

    let candidate = nextIndex;
    let attempts = 0;
    while (items[candidate]?.disabled && attempts < items.length) {
      const step =
        event.key === 'ArrowLeft' || event.key === 'End' ? -1 : 1;
      candidate = (candidate + step + items.length) % items.length;
      attempts += 1;
    }

    const nextItem = items[candidate];
    if (!nextItem || nextItem.disabled) {
      return;
    }

    selectTab(nextItem.id);
    tabRefs.current[candidate]?.focus();
  };

  return (
    <div className={cn('min-w-0', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="sb-scroll-surface flex items-center gap-1 overflow-x-auto border-b border-[var(--color-border)] pb-1"
      >
        {items.map((item, index) => {
          const isSelected = item.id === activeValue;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;

          return (
            <button
              key={item.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => selectTab(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed disabled:opacity-50',
                isSelected
                  ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item) => {
        const isSelected = item.id === activeValue;
        const tabId = `${baseId}-tab-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div
            key={item.id}
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId}
            tabIndex={0}
            hidden={!isSelected}
            className="mt-3 rounded-[var(--radius-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            {item.content}
          </div>
        );
      })}
    </div>
  );
}
