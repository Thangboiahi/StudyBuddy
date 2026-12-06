'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { DEMO_UPDATED_EVENT } from './DemoModeBar';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface DemoLaunchButtonProps {
  readonly fullWidth?: boolean;
}

export function DemoLaunchButton({ fullWidth = false }: DemoLaunchButtonProps) {
  const isPublicFlagEnabled =
    process.env.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE === 'true';

  const router = useRouter();
  const { pushToast } = useToast();
  const [serverEnabled, setServerEnabled] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    if (!isPublicFlagEnabled) {
      return;
    }
    let cancelled = false;
    fetch('/api/demo/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { readonly enabled?: boolean } | null) => {
        if (!cancelled && data?.enabled) {
          setServerEnabled(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerEnabled(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isPublicFlagEnabled]);

  if (!isPublicFlagEnabled || !serverEnabled) {
    return null;
  }

  async function handleLaunch() {
    if (isLaunching) {
      return;
    }
    setIsLaunching(true);
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'independent_learner' }),
      });

      if (!response.ok) {
        throw new Error('Demo mode launch failed');
      }

      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: 'Interactive Demo Active',
        description: 'Signed in as Maya Sen (Independent Learner).',
      });
      router.push('/app');
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Unable to launch demo',
        description: 'Demo sandbox mode could not be started.',
      });
    } finally {
      setIsLaunching(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLaunch}
      disabled={isLaunching}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--color-brand-accent)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none ${
        fullWidth ? 'w-full' : ''
      }`}
      style={{
        backgroundColor: 'var(--color-brand-accent-subtle)',
        color: 'var(--color-brand-accent-ink)',
      }}
    >
      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{isLaunching ? 'Launching Demo...' : 'Launch Interactive Demo'}</span>
    </button>
  );
}
