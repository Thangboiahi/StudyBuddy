'use client';

import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { cn } from '@/lib/cn';

export interface WorkspacePageHeaderProps {
  readonly groupLabel?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly badges?: ReactNode;
  readonly actions?: ReactNode;
  readonly className?: string;
}

export function WorkspacePageHeader({
  groupLabel,
  title,
  subtitle,
  badges,
  actions,
  className,
}: WorkspacePageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 border-b border-[var(--color-divider)] pb-5 xl:flex-row xl:items-end xl:justify-between',
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        {groupLabel || badges ? (
          <div className="flex flex-wrap items-center gap-2">
            {groupLabel ? (
              <span className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                {groupLabel}
              </span>
            ) : null}
            {badges}
          </div>
        ) : null}

        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
          {title}
        </h1>

        {subtitle ? (
          <p className="max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
            {subtitle}
          </p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2 xl:max-w-[54%] xl:justify-end">
          {actions}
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
  readonly cancelLabel?: string;
  readonly isSubmitting?: boolean;
  readonly submitDisabled?: boolean;
  readonly onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  readonly children?: ReactNode;
  readonly className?: string;
}

export function ActionDrawerForm({
  open,
  onClose,
  title,
  description,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  isSubmitting = false,
  submitDisabled = false,
  onSubmit,
  children,
  className,
}: ActionDrawerFormProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="right"
      bottomSheetOnMobile
      title={title}
      description={description}
      className={className}
      footer={
        onSubmit ? undefined : (
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
        )
      }
    >
      {onSubmit ? (
        <form onSubmit={onSubmit} className="space-y-4">
          {children}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-divider)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              loadingLabel="Saving..."
              disabled={submitDisabled || isSubmitting}
            >
              {submitLabel}
            </Button>
          </div>
        </form>
      ) : (
        children
      )}
    </Drawer>
  );
}
