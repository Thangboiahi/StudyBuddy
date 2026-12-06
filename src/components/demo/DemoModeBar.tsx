'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronDown,
  ChevronUp,
  LogOut,
  RotateCcw,
  Users,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';
export const DEMO_UPDATED_EVENT = 'studybuddy:demo-updated';

interface PublicDemoPersonaClient {
  readonly id: string;
  readonly displayName: string;
  readonly badge: string;
  readonly description: string;
  readonly defaultRoute: string;
}

interface DemoStatusResponse {
  readonly enabled: boolean;
  readonly activePersonaId: string | null;
  readonly personas: PublicDemoPersonaClient[];
}

export function DemoModeBar() {
  const isPublicFlagEnabled = isPublicDemoModeEnabled();

  const router = useRouter();
  const { pushToast } = useToast();
  const barRef = useRef<HTMLElement | null>(null);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const [status, setStatus] = useState<DemoStatusResponse | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!isPublicFlagEnabled) {
      return;
    }
    try {
      const response = await fetch('/api/demo/status', {
        cache: 'no-store',
      });
      if (!response.ok) {
        setStatus(null);
        return;
      }
      const data = (await response.json()) as DemoStatusResponse;
      setStatus(data.enabled ? data : null);
    } catch {
      setStatus(null);
    }
  }, [isPublicFlagEnabled]);

  useEffect(() => {
    if (!isPublicFlagEnabled) {
      return;
    }
    let cancelled = false;
    fetch('/api/demo/status', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: DemoStatusResponse | null) => {
        if (!cancelled) {
          setStatus(data?.enabled ? data : null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus(null);
        }
      });

    const handleUpdated = () => {
      void refreshStatus();
    };
    window.addEventListener(DEMO_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(DEMO_UPDATED_EVENT, handleUpdated);
    };
  }, [isPublicFlagEnabled, refreshStatus]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    const node = barRef.current;

    if (!isPublicFlagEnabled || !status?.enabled || !node) {
      root.style.setProperty('--sb-demo-bar-height', '0px');
      return;
    }

    const syncHeight = () => {
      const measured = Math.ceil(node.getBoundingClientRect().height);
      root.style.setProperty('--sb-demo-bar-height', `${measured}px`);
    };

    syncHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncHeight);
      observer.observe(node);
    }

    window.addEventListener('resize', syncHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncHeight);
      root.style.setProperty('--sb-demo-bar-height', '0px');
    };
  }, [isPublicFlagEnabled, status?.enabled]);

  useEffect(() => {
    if (!switcherOpen || typeof document === 'undefined') {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        switcherRef.current &&
        event.target instanceof Node &&
        !switcherRef.current.contains(event.target)
      ) {
        setSwitcherOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSwitcherOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

  if (!isPublicFlagEnabled || !status?.enabled) {
    return null;
  }

  const activePersona =
    status.personas.find((item) => item.id === status.activePersonaId) ?? null;

  async function handleSelectPersona(personaId: string) {
    if (busyAction !== null) {
      return;
    }
    setBusyAction(personaId);
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId }),
      });

      if (!response.ok) {
        throw new Error('Failed to switch demo persona.');
      }

      const data = (await response.json()) as {
        readonly persona: PublicDemoPersonaClient;
        readonly redirectTo: string;
      };

      setStatus((prev) =>
        prev ? { ...prev, activePersonaId: data.persona.id } : prev,
      );
      setSwitcherOpen(false);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: `Switched to ${data.persona.displayName}`,
        description: data.persona.badge,
      });
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Persona switch failed',
        description: 'Could not switch demo persona. Please retry.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetData() {
    if (busyAction !== null) {
      return;
    }
    setBusyAction('reset');
    try {
      const response = await fetch('/api/demo/reset', {
        method: 'POST',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });
      if (!response.ok) {
        throw new Error('Failed to reset demo data.');
      }
      pushToast({
        variant: 'success',
        title: 'Demo data reset',
        description: 'All sandbox repositories restored to clean baseline.',
      });
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Reset failed',
        description: 'Unable to reset sandbox data right now.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExitDemo() {
    if (busyAction !== null) {
      return;
    }
    setBusyAction('exit');
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'DELETE',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });
      if (!response.ok) {
        throw new Error('Failed to exit demo.');
      }
      setStatus((prev) => (prev ? { ...prev, activePersonaId: null } : prev));
      setSwitcherOpen(false);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: 'Exited demo session',
        description: 'Demo persona cookie cleared.',
      });
      router.push('/');
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Exit failed',
        description: 'Could not clear demo session.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <aside
      ref={barRef}
      aria-label="Interactive Demo Sandbox Switcher"
      className="sticky top-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-sm)]"
      style={{ zIndex: 'calc(var(--z-sticky) + 2)' }}
    >
      <div className="mx-auto flex min-h-11 w-full max-w-7xl flex-nowrap items-center justify-between gap-2 px-3 py-0.5 sm:px-6 lg:px-8">
        {/* Left: Compact Demo status + active persona */}
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--color-brand-accent-subtle)',
              color: 'var(--color-brand-accent-ink)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--color-brand-accent)]"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Interactive Demo</span>
            <span className="sm:hidden">Demo</span>
          </span>

          {activePersona ? (
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="truncate font-semibold text-[var(--color-text)]">
                {activePersona.displayName}
              </span>
              <span className="hidden truncate rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)] md:inline-block">
                {activePersona.badge}
              </span>
            </div>
          ) : (
            <span className="hidden truncate text-xs text-[var(--color-text-muted)] sm:inline">
              No role active — pick any persona to explore
            </span>
          )}
        </div>

        {/* Right: Popover role switcher + compact Reset & Exit */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div ref={switcherRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              aria-haspopup="dialog"
              aria-controls="demo-persona-switcher-panel"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                Switch Role ({status.personas.length})
              </span>
              <span className="sm:hidden">Roles ({status.personas.length})</span>
              {switcherOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>

            {switcherOpen ? (
              <div
                id="demo-persona-switcher-panel"
                role="dialog"
                aria-label="Switch demo persona"
                className="sb-overlay-panel sb-scroll-surface fixed inset-x-3 top-[calc(var(--sb-demo-bar-height,49px)+0.375rem)] max-h-[75dvh] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] p-2 shadow-[var(--shadow-overlay)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-1.5 sm:w-[23rem]"
                style={{ zIndex: 'var(--z-modal)' }}
              >
                <div className="px-2 py-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
                  Select a live role ({status.personas.length})
                </div>
                <div role="group" aria-label="Demo personas" className="space-y-1">
                  {status.personas.map((persona) => {
                    const isActive = persona.id === status.activePersonaId;
                    const isLoadingThis = busyAction === persona.id;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => handleSelectPersona(persona.id)}
                        disabled={busyAction !== null}
                        aria-pressed={isActive}
                        className="flex min-h-11 w-full items-start justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-60 motion-reduce:transition-none"
                        style={
                          isActive
                            ? {
                                backgroundColor: 'var(--color-brand-primary-subtle)',
                                color: 'var(--color-brand-primary-ink)',
                                borderColor: 'var(--color-brand-primary)',
                              }
                            : {
                                backgroundColor: 'var(--color-surface)',
                                color: 'var(--color-text)',
                                borderColor: 'var(--color-divider)',
                              }
                        }
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold">
                            {isLoadingThis ? 'Switching...' : persona.displayName}
                          </span>
                          <span className="block truncate text-[11px] opacity-85">
                            {persona.badge}
                          </span>
                        </span>
                        {isActive ? (
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleResetData}
            disabled={busyAction !== null}
            aria-label="Reset Demo Data"
            title="Reset sandbox data"
            className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {busyAction === 'reset' ? 'Resetting...' : 'Reset'}
            </span>
          </button>

          {activePersona ? (
            <button
              type="button"
              onClick={handleExitDemo}
              disabled={busyAction !== null}
              aria-label="Exit Demo"
              title="Exit demo mode"
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium whitespace-nowrap text-[var(--color-danger-ink)] transition-colors hover:bg-[var(--color-danger-subtle)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {busyAction === 'exit' ? 'Exiting...' : 'Exit'}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
