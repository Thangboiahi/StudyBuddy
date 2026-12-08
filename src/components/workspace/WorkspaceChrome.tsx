'use client';

import { type FormEvent, type ReactNode } from 'react';

import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/lib/cn';

export interface WorkspaceSecondaryAction {
  readonly id: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly href?: string;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
}

export interface WorkspaceInfoPopoverConfig {
  readonly label: string;
  readonly title: string;
  readonly body?: string;
  readonly children?: ReactNode;
}

export interface WorkspacePageHeaderProps {
  readonly groupLabel?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly badge?: ReactNode;
  readonly badges?: ReactNode;
  readonly actions?: ReactNode;
  readonly secondaryActions?: ReadonlyArray<WorkspaceSecondaryAction>;
  readonly infoPopover?: WorkspaceInfoPopoverConfig;
  readonly className?: string;
}

export interface InfoChipPopoverProps {
  readonly label: string;
  readonly title: string;
  readonly body?: string;
  readonly children?: ReactNode;
  readonly align?: 'start' | 'end';
  readonly className?: string;
}

export function InfoChipPopover({
  label,
  title,
  body,
  children,
  align = 'start',
  className,
}: InfoChipPopoverProps) {
  return (
    <Popover
      align={align}
      ariaLabel={title}
      className={className}
      trigger={({ open, toggle, ariaProps }) => (
        <button
          type="button"
          onClick={toggle}
          className={cn(
            'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sb-focus-ring)]',
            open
              ? 'border-[color:var(--sb-brand-primary)] bg-[color:var(--sb-surface)] text-[color:var(--sb-text-primary)]'
              : 'border-[color:var(--sb-border)] bg-[color:var(--sb-surface-muted)] text-[color:var(--sb-text-secondary)] hover:border-[color:var(--sb-brand-primary)] hover:text-[color:var(--sb-text-primary)]',
          )}
          {...ariaProps}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5 shrink-0 text-[color:var(--sb-brand-primary)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <circle cx="8" cy="8" r="6.25" />
            <path d="M8 7.25v3.5M8 5.25h.01" strokeLinecap="round" />
          </svg>
          <span>{label}</span>
        </button>
      )}
    >
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[color:var(--sb-text-primary)]">{title}</p>
        {body ? (
          <p className="text-xs leading-relaxed text-[color:var(--sb-text-secondary)]">{body}</p>
        ) : null}
        {children ? (
          <div className="text-xs leading-relaxed text-[color:var(--sb-text-secondary)]">
            {children}
          </div>
        ) : null}
      </div>
    </Popover>
  );
}

export interface CardActionMenuProps {
  readonly items: ReadonlyArray<WorkspaceSecondaryAction>;
  readonly ariaLabel?: string;
  readonly label?: string;
  readonly align?: 'start' | 'end';
  readonly className?: string;
}

export function CardActionMenu({
  items,
  ariaLabel = 'More options',
  label,
  align = 'end',
  className,
}: CardActionMenuProps) {
  const menuItems: DropdownMenuItem[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    destructive: item.destructive,
    disabled: item.disabled,
    onSelect: () => {
      if (item.onSelect) {
        item.onSelect();
      } else if (item.href && typeof window !== 'undefined') {
        window.location.assign(item.href);
      }
    },
  }));

  return (
    <DropdownMenu
      align={align}
      ariaLabel={ariaLabel}
      items={menuItems}
      className={className}
      trigger={({ open, toggle, ariaProps }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={ariaLabel}
          data-action-labels={items.map((item) => item.label).join(' · ')}
          data-action-hrefs={items.map((item) => item.href).filter(Boolean).join(' ')}
          className={cn(
            'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sb-focus-ring)]',
            open
              ? 'border-[color:var(--sb-brand-primary)] bg-[color:var(--sb-surface-muted)] text-[color:var(--sb-text-primary)]'
              : 'border-[color:var(--sb-border)] bg-[color:var(--sb-surface)] text-[color:var(--sb-text-secondary)] hover:bg-[color:var(--sb-surface-muted)] hover:text-[color:var(--sb-text-primary)]',
          )}
          {...ariaProps}
        >
          {label ? <span>{label}</span> : null}
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-4 w-4 shrink-0"
            fill="currentColor"
          >
            <circle cx="3.5" cy="8" r="1.25" />
            <circle cx="8" cy="8" r="1.25" />
            <circle cx="12.5" cy="8" r="1.25" />
          </svg>
        </button>
      )}
    />
  );
}

export interface CompactFilterCategory {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
}

export interface CompactFilterBarProps {
  readonly searchValue: string;
  readonly onSearchChange: (value: string) => void;
  readonly searchPlaceholder?: string;
  readonly searchAriaLabel?: string;
  readonly categories?: ReadonlyArray<CompactFilterCategory>;
  readonly activeCategory?: string;
  readonly onCategoryChange?: (categoryId: string) => void;
  readonly activeFilterCount?: number;
  readonly activeAdvancedFilterCount?: number;
  readonly onReset?: () => void;
  readonly filterLabel?: string;
  readonly filterTitle?: string;
  readonly advancedFilterContent?: ReactNode;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly className?: string;
}

export function CompactFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  searchAriaLabel,
  categories,
  activeCategory,
  onCategoryChange,
  activeFilterCount = 0,
  activeAdvancedFilterCount,
  onReset,
  filterLabel = 'Filters',
  filterTitle = 'Filter items',
  advancedFilterContent,
  children,
  actions,
  className,
}: CompactFilterBarProps) {
  const effectiveFilterCount = activeAdvancedFilterCount ?? activeFilterCount;
  const effectiveFilterContent = advancedFilterContent ?? children;
  const hasActiveFilters =
    effectiveFilterCount > 0 || searchValue.trim().length > 0;

  return (
    <div
      role="search"
      className={cn(
        'flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[color:var(--sb-border)] bg-[color:var(--sb-surface)] p-2.5',
        className,
      )}
    >
      <div className="relative min-w-[13rem] flex-1">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[color:var(--sb-text-muted)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5L14 14" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchAriaLabel ?? searchPlaceholder}
          className="min-h-11 w-full rounded-lg border border-[color:var(--sb-border)] bg-[color:var(--sb-bg)] pr-3 pl-9 text-sm text-[color:var(--sb-text-primary)] placeholder:text-[color:var(--sb-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sb-focus-ring)]"
        />
      </div>

      {categories && categories.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const isSelected = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onCategoryChange?.(cat.id)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                  isSelected
                    ? 'border-[color:var(--sb-brand-primary)] bg-[color:var(--sb-brand-primary)] text-white'
                    : 'border-[color:var(--sb-border)] bg-[color:var(--sb-surface)] text-[color:var(--sb-text-secondary)] hover:bg-[color:var(--sb-surface-muted)]',
                )}
              >
                <span>{cat.label}</span>
                {typeof cat.count === 'number' ? (
                  <span className="text-[11px] opacity-80">({cat.count})</span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {effectiveFilterContent ? (
          <Popover
            align="end"
            ariaLabel={filterTitle}
            trigger={({ open, toggle, ariaProps }) => (
              <button
                type="button"
                onClick={toggle}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sb-focus-ring)]',
                  open || effectiveFilterCount > 0
                    ? 'border-[color:var(--sb-brand-primary)] bg-[color:var(--sb-surface-muted)] text-[color:var(--sb-text-primary)]'
                    : 'border-[color:var(--sb-border)] bg-[color:var(--sb-surface)] text-[color:var(--sb-text-secondary)] hover:bg-[color:var(--sb-surface-muted)] hover:text-[color:var(--sb-text-primary)]',
                )}
                {...ariaProps}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path d="M2 3.5h12M4.5 8h7M6.5 12.5h3" strokeLinecap="round" />
                </svg>
                <span>
                  {filterLabel}
                  {effectiveFilterCount > 0 ? ` (${effectiveFilterCount})` : ''}
                </span>
              </button>
            )}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[color:var(--sb-border)] pb-2">
                <p className="text-xs font-semibold text-[color:var(--sb-text-primary)]">
                  {filterTitle}
                </p>
                {onReset && hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={onReset}
                    className="text-xs font-semibold text-[color:var(--sb-brand-primary)] hover:underline"
                  >
                    Reset all
                  </button>
                ) : null}
              </div>
              <div className="space-y-3">{effectiveFilterContent}</div>
            </div>
          </Popover>
        ) : null}

        {onReset && hasActiveFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-11 items-center rounded-lg border border-[color:var(--sb-border)] bg-[color:var(--sb-surface-muted)] px-3 py-2 text-xs font-semibold text-[color:var(--sb-text-secondary)] transition-colors hover:text-[color:var(--sb-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sb-focus-ring)]"
          >
            Reset
          </button>
        ) : null}

        {actions}
      </div>
    </div>
  );
}

/**
 * Compact, uniform page header for authenticated `/app/*` workspaces.
 * Replaces multi-paragraph hero blocks with scannable 1-line subtitles,
 * optional `infoPopover` chip, primary `actions`, and a compact `More` menu for `secondaryActions`.
 */
export function WorkspacePageHeader({
  groupLabel,
  title,
  subtitle,
  badge,
  badges,
  actions,
  secondaryActions,
  infoPopover,
  className,
}: WorkspacePageHeaderProps) {
  const effectiveBadges = badge ?? badges;
  return (
    <header
      className={cn(
        'flex flex-col gap-3 border-b border-[color:var(--sb-border)] pb-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {groupLabel || effectiveBadges || infoPopover ? (
          <div className="flex flex-wrap items-center gap-2">
            {groupLabel ? (
              <p className="text-[11px] font-semibold tracking-wider text-[color:var(--sb-brand-primary)] uppercase">
                {groupLabel}
              </p>
            ) : null}
            {effectiveBadges}
            {infoPopover ? (
              <InfoChipPopover
                label={infoPopover.label}
                title={infoPopover.title}
                body={infoPopover.body}
              >
                {infoPopover.children}
              </InfoChipPopover>
            ) : null}
          </div>
        ) : null}
        <h1 className="truncate text-xl font-bold tracking-tight text-[color:var(--sb-text-primary)] sm:text-2xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-3xl text-xs leading-relaxed text-[color:var(--sb-text-secondary)] sm:text-sm">
            {subtitle}
          </p>
        ) : null}
      </div>

      {actions || (secondaryActions && secondaryActions.length > 0) ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
          {secondaryActions && secondaryActions.length > 0 ? (
            <CardActionMenu
              items={secondaryActions}
              label="More"
              ariaLabel="More actions"
            />
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

export interface ActionDrawerFormProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string;
  readonly submitLabel?: string;
  readonly submittingLabel?: string;
  readonly isSubmitting?: boolean;
  readonly submitDisabled?: boolean;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  readonly children?: ReactNode;
  readonly position?: 'right' | 'bottom';
  readonly side?: 'right' | 'left';
  readonly className?: string;
}

/**
 * Progressive-disclosure slide-over form drawer used to keep secondary creation
 * and configuration forms out of the primary reading canvas until requested.
 */
export function ActionDrawerForm({
  open,
  onClose,
  title,
  description,
  submitLabel = 'Save',
  submittingLabel = 'Saving...',
  isSubmitting = false,
  submitDisabled = false,
  onSubmit,
  children,
  position = 'right',
  side,
  className,
}: ActionDrawerFormProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      side={side ?? 'right'}
      bottomSheetOnMobile={position === 'bottom'}
      className={className}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11 rounded-lg border border-[color:var(--sb-border)] bg-[color:var(--sb-surface)] px-4 py-2 text-xs font-semibold text-[color:var(--sb-text-secondary)] transition-colors hover:bg-[color:var(--sb-surface-muted)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="sb-action-drawer-form"
            disabled={isSubmitting || submitDisabled}
            className="min-h-11 rounded-lg bg-[color:var(--sb-brand-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {isSubmitting ? submittingLabel : submitLabel}
          </button>
        </div>
      }
    >
      <form id="sb-action-drawer-form" onSubmit={onSubmit} className="space-y-4">
        {children}
      </form>
    </Drawer>
  );
}
