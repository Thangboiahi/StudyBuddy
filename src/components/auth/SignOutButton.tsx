'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Button, useToast } from '@/components/ui';
import { DEMO_UPDATED_EVENT } from '@/lib/demo/personas';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface SignOutButtonProps {
  readonly revokeAllDevices?: boolean;
  readonly label?: string;
  readonly variant?: 'secondary' | 'ghost' | 'danger';
  readonly compactOnMobile?: boolean;
}

export function SignOutButton({
  revokeAllDevices = false,
  label = 'Sign out',
  variant = 'secondary',
  compactOnMobile,
}: SignOutButtonProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const isCompactOnMobile =
    compactOnMobile ?? (label === 'Sign out' && !revokeAllDevices);

  async function handleSignOut() {
    if (isLoading) {
      return;
    }

    setIsLoading(true);
    const demoEnabled = isPublicDemoModeEnabled();

    try {
      const authLogoutPromise = fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ revokeAll: revokeAllDevices }),
      });

      if (demoEnabled) {
        const [authResult, demoResult] = await Promise.allSettled([
          authLogoutPromise,
          fetch('/api/demo/persona', {
            method: 'DELETE',
            credentials: 'include',
            headers: {
              [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            },
          }),
        ]);

        const authOk =
          authResult.status === 'fulfilled' && authResult.value.ok;
        const demoOk =
          demoResult.status === 'fulfilled' && demoResult.value.ok;

        if (!authOk && !demoOk) {
          throw new Error('Could not complete sign-out cleanly.');
        }

        window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
        pushToast({
          variant: 'info',
          title: 'Signed out',
          description:
            'Your session has been cleared. Choose another persona or sign in to continue.',
        });
        window.location.assign('/auth/sign-in');
        return;
      }

      const response = await authLogoutPromise;

      if (!response.ok) {
        throw new Error('Could not complete sign-out cleanly.');
      }

      pushToast({
        variant: 'info',
        title: 'Signed out',
        description: revokeAllDevices
          ? 'Your session cookie was cleared and device refresh tokens revoked.'
          : 'Your HTTP-only session cookie has been cleared.',
      });
      router.push('/');
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Sign-out failed',
        description: 'Please retry signing out.',
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      isLoading={isLoading}
      loadingLabel="Signing out..."
      aria-label={label}
      title={label}
      className={isCompactOnMobile ? 'min-w-11 px-2.5 sm:px-3' : undefined}
      onClick={handleSignOut}
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={isCompactOnMobile ? 'sr-only sm:not-sr-only' : undefined}>
        {label}
      </span>
    </Button>
  );
}
