import {
  useId,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertCircle, Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

interface FieldWrapperProps {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
  readonly hintId: string;
  readonly errorId: string;
}

function FieldError({ id, error }: { readonly id: string; readonly error: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-xs font-medium"
      style={{ color: 'var(--color-danger-ink)' }}
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{error}</span>
    </p>
  );
}

function FieldHint({ id, hint }: { readonly id: string; readonly hint: string }) {
  return (
    <p id={id} className="mt-1.5 text-xs text-[var(--color-text-muted)]">
      {hint}
    </p>
  );
}

function buildDescribedBy(
  { hint, error, hintId, errorId }: Pick<FieldWrapperProps, 'hint' | 'error' | 'hintId' | 'errorId'>,
): string | undefined {
  const ids: string[] = [];
  if (hint) {
    ids.push(hintId);
  }
  if (error) {
    ids.push(errorId);
  }
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className,
  disabled,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy({ hint, error, hintId, errorId });

  return (
    <div className="min-w-0">
      <label
        htmlFor={fieldId}
        className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
      >
        {label}
      </label>
      <input
        id={fieldId}
        disabled={disabled}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 w-full rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed disabled:bg-[var(--color-disabled)] disabled:text-[var(--color-disabled-text)]',
          error ? 'border-[var(--color-danger)]' : 'border-[var(--color-border)]',
          className,
        )}
        {...rest}
      />
      {hint ? <FieldHint id={hintId} hint={hint} /> : null}
      {error ? <FieldError id={errorId} error={error} /> : null}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  className,
  disabled,
  rows = 4,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy({ hint, error, hintId, errorId });

  return (
    <div className="min-w-0">
      <label
        htmlFor={fieldId}
        className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        disabled={disabled}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-24 w-full rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed disabled:bg-[var(--color-disabled)] disabled:text-[var(--color-disabled-text)]',
          error ? 'border-[var(--color-danger)]' : 'border-[var(--color-border)]',
          className,
        )}
        {...rest}
      />
      {hint ? <FieldHint id={hintId} hint={hint} /> : null}
      {error ? <FieldError id={errorId} error={error} /> : null}
    </div>
  );
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  readonly label: string;
  readonly options: readonly SelectOption[];
  readonly placeholder?: string;
  readonly hint?: string;
  readonly error?: string;
}

export function Select({
  label,
  options,
  placeholder,
  hint,
  error,
  id,
  className,
  disabled,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy({ hint, error, hintId, errorId });

  return (
    <div className="min-w-0">
      <label
        htmlFor={fieldId}
        className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={fieldId}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-11 w-full appearance-none rounded-[var(--radius-md)] border bg-[var(--color-surface)] py-2 pr-10 pl-3 text-sm text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed disabled:bg-[var(--color-disabled)] disabled:text-[var(--color-disabled-text)]',
            error ? 'border-[var(--color-danger)]' : 'border-[var(--color-border)]',
            className,
          )}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
          aria-hidden="true"
        />
      </div>
      {hint ? <FieldHint id={hintId} hint={hint} /> : null}
      {error ? <FieldError id={errorId} error={error} /> : null}
    </div>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

export function Checkbox({
  label,
  hint,
  error,
  id,
  disabled,
  className,
  ...rest
}: CheckboxProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy({ hint, error, hintId, errorId });

  return (
    <div className={cn('min-w-0', className)}>
      <label
        htmlFor={fieldId}
        className={cn(
          'flex min-h-11 items-start gap-3 rounded-[var(--radius-md)] py-2',
          disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        )}
      >
        <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center">
          <input
            id={fieldId}
            type="checkbox"
            disabled={disabled}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            className="peer sr-only"
            {...rest}
          />
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-transparent transition-colors peer-checked:border-[var(--color-brand-primary)] peer-checked:bg-[var(--color-brand-primary)] peer-checked:text-[var(--color-brand-primary-fg)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-focus)]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--color-text)]">{label}</span>
          {hint ? (
            <span id={hintId} className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
              {hint}
            </span>
          ) : null}
        </span>
      </label>
      {error ? <FieldError id={errorId} error={error} /> : null}
    </div>
  );
}

export interface RadioOption {
  readonly value: string;
  readonly label: string;
  readonly hint?: string;
  readonly disabled?: boolean;
}

export interface RadioGroupProps {
  readonly legend: string;
  readonly name: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly RadioOption[];
  readonly orientation?: 'vertical' | 'horizontal';
  readonly error?: string;
  readonly className?: string;
}

export function RadioGroup({
  legend,
  name,
  value,
  onChange,
  options,
  orientation = 'vertical',
  error,
  className,
}: RadioGroupProps) {
  const groupId = useId();
  const errorId = `${groupId}-error`;

  return (
    <fieldset
      className={cn('min-w-0 border-0 p-0', className)}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="mb-2 text-sm font-medium text-[var(--color-text)]">{legend}</legend>
      <div
        className={cn(
          'flex gap-2',
          orientation === 'horizontal' ? 'flex-row flex-wrap gap-3' : 'flex-col',
        )}
      >
        {options.map((option) => {
          const optionId = `${groupId}-${option.value}`;
          const isChecked = value === option.value;
          const isDisabled = Boolean(option.disabled);

          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={cn(
                'flex min-h-11 items-start gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 transition-colors',
                isChecked
                  ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]',
                isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
              )}
            >
              <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center">
                <input
                  id={optionId}
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={isChecked}
                  disabled={isDisabled}
                  onChange={() => onChange(option.value)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex h-5 w-5 items-center justify-center rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-focus)]',
                    isChecked
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-surface)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)]',
                  )}
                >
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full transition-transform',
                      isChecked
                        ? 'scale-100 bg-[var(--color-brand-primary)]'
                        : 'scale-0 bg-transparent',
                    )}
                  />
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[var(--color-text)]">
                  {option.label}
                </span>
                {option.hint ? (
                  <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
                    {option.hint}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? <FieldError id={errorId} error={error} /> : null}
    </fieldset>
  );
}

export interface SwitchProps {
  readonly label: string;
  readonly hint?: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
  readonly id?: string;
  readonly className?: string;
}

export function Switch({
  label,
  hint,
  checked,
  onCheckedChange,
  disabled = false,
  id,
  className,
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const hintId = `${switchId}-hint`;

  return (
    <div
      className={cn(
        'flex min-h-11 items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5',
        disabled && 'opacity-70',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <span id={labelId} className="block text-sm font-medium text-[var(--color-text)]">
          {label}
        </span>
        {hint ? (
          <span id={hintId} className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
            {hint}
          </span>
        ) : null}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--radius-md)] px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed"
      >
        <span className="text-xs font-medium text-[var(--color-text-muted)]">
          {checked ? 'On' : 'Off'}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors',
            checked
              ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]',
          )}
        >
          <span
            className={cn(
              'inline-block h-4 w-4 rounded-full shadow-[var(--shadow-sm)] transition-transform',
              checked
                ? 'translate-x-5.5 bg-[var(--color-brand-primary-fg)]'
                : 'translate-x-1 bg-[var(--color-text-muted)]',
            )}
          />
        </span>
      </button>
    </div>
  );
}
