'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Button, useToast } from '@/components/ui';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface SignOutButtonProps {
  readonly revokeAllDevices?: boolean;
  readonly label?: string;
  readonly variant?: 'secondary' | 'ghost' | 'danger';
}

export function SignOutButton({
  revokeAllDevices = false,
  label = 'Sign out',
  variant = 'secondary',
}: SignOutButtonProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  async function handleSignOut() {
    if (isLoading) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ revokeAll: revokeAllDevices }),
      });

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
      onClick={handleSignOut}
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Button>
  );
}
