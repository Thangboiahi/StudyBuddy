'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';

export type ToastVariant = 'info' | 'success' | 'warning' | 'danger';

export interface ToastInput {
  readonly title: string;
  readonly description?: string;
  readonly variant?: ToastVariant;
  readonly persistent?: boolean;
  readonly durationMs?: number;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export interface ToastRecord extends ToastInput {
  readonly id: string;
  readonly variant: ToastVariant;
  readonly persistent: boolean;
}

interface ToastContextValue {
  readonly toasts: readonly ToastRecord[];
  readonly pushToast: (input: ToastInput) => string;
  readonly dismissToast: (id: string) => void;
  readonly clearToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_META: Record<
  ToastVariant,
  {
    readonly label: string;
    readonly icon: typeof Info;
    readonly bgToken: string;
    readonly textToken: string;
    readonly borderToken: string;
  }
> = {
  info: {
    label: 'Info',
    icon: Info,
    bgToken: 'var(--color-info-subtle)',
    textToken: 'var(--color-info-ink)',
    borderToken: 'var(--color-info)',
  },
  success: {
    label: 'Success',
    icon: CheckCircle2,
    bgToken: 'var(--color-success-subtle)',
    textToken: 'var(--color-success-ink)',
    borderToken: 'var(--color-success)',
  },
  warning: {
    label: 'Warning',
    icon: AlertTriangle,
    bgToken: 'var(--color-warning-subtle)',
    textToken: 'var(--color-warning-ink)',
    borderToken: 'var(--color-warning)',
  },
  danger: {
    label: 'Error',
    icon: AlertCircle,
    bgToken: 'var(--color-danger-subtle)',
    textToken: 'var(--color-danger-ink)',
    borderToken: 'var(--color-danger)',
  },
};

export function ToastProvider({
  children,
  includeViewport = true,
}: {
  readonly children: ReactNode;
  readonly includeViewport?: boolean;
}) {
  const [toasts, setToasts] = useState<readonly ToastRecord[]>([]);
  const counterRef = useRef(0);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    if (typeof window !== 'undefined') {
      for (const timer of timersRef.current.values()) {
        window.clearTimeout(timer);
      }
    }
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const pushToast = useCallback(
    (input: ToastInput): string => {
      counterRef.current += 1;
      const id = `sb-toast-${counterRef.current}`;
      const variant: ToastVariant = input.variant ?? 'info';
      const persistent = input.persistent ?? variant === 'danger';
      const durationMs = input.durationMs ?? 5000;

      const record: ToastRecord = {
        ...input,
        id,
        variant,
        persistent,
      };

      setToasts((current) => [...current, record]);

      if (!persistent && typeof window !== 'undefined') {
        const timer = window.setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((current) => current.filter((item) => item.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [],
  );

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      if (typeof window !== 'undefined') {
        for (const timer of activeTimers.values()) {
          window.clearTimeout(timer);
        }
      }
      activeTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, pushToast, dismissToast, clearToasts }}>
      {children}
      {includeViewport ? <ToastViewport /> : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export function ToastViewport({ className }: { readonly className?: string }) {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Notifications"
      className={cn(
        'sb-safe-bottom pointer-events-none fixed right-4 bottom-20 z-[var(--z-toast)] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 lg:bottom-4',
        className,
      )}
    >
      {toasts.map((toast) => {
        const meta = VARIANT_META[toast.variant];
        const Icon = meta.icon;
        const isError = toast.variant === 'danger';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            className="pointer-events-auto rounded-[var(--radius-lg)] border bg-[var(--color-overlay)] p-3.5 text-[var(--color-text)] shadow-[var(--shadow-overlay)]"
            style={{
              borderColor: meta.borderToken,
            }}
          >
            <div className="flex items-start gap-3">
              <span
                className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)]"
                style={{
                  backgroundColor: meta.bgToken,
                  color: meta.textToken,
                }}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className="text-xs font-semibold uppercase tracking-wide"
                  style={{ color: meta.textToken }}
                >
                  {meta.label}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--color-text)]">
                  {toast.title}
                </p>
                {toast.description ? (
                  <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                    {toast.description}
                  </p>
                ) : null}

                {toast.actionLabel && toast.onAction ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="mt-2 inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    {toast.actionLabel}
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label={`Dismiss ${meta.label.toLowerCase()} notification`}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
