'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, KeyRound, ShieldCheck } from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { Button, Input, Tabs, useToast } from '@/components/ui';
import {
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '@/lib/firebase/client';
import { sanitizeReturnTo } from '@/lib/security/redirect';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface SignInFormProps {
  readonly returnTo: string;
  readonly isConfigured: boolean;
}

interface SessionResponseBody {
  readonly authenticated?: boolean;
  readonly redirectTo?: string;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatClientAuthError(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/network-request-failed':
      return 'Network request failed. Check your connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment before trying again.';
    default:
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Unable to complete sign-in. Please try again.';
  }
}

export function SignInForm({ returnTo, isConfigured }: SignInFormProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const safeReturnTo = sanitizeReturnTo(returnTo, '/app');

  const [mode, setMode] = useState<'sign-in' | 'register'>('sign-in');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function exchangeIdTokenForSession(idToken: string): Promise<void> {
    const response = await fetch('/api/auth/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
      },
      body: JSON.stringify({
        idToken,
        returnTo: safeReturnTo,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as SessionResponseBody;

    if (!response.ok || !data.authenticated) {
      throw new Error(
        data.error?.message ?? 'Server session verification failed.',
      );
    }

    const destination = sanitizeReturnTo(data.redirectTo, safeReturnTo);
    pushToast({
      variant: 'success',
      title: 'Signed in',
      description: 'Your server-verified session is now active.',
    });
    router.push(destination);
    router.refresh();
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isConfigured || isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Enter both your email address and password.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const idToken =
        mode === 'register'
          ? await registerWithEmail(trimmedEmail, password, displayName)
          : await signInWithEmail(trimmedEmail, password);
      await exchangeIdTokenForSession(idToken);
    } catch (error) {
      setErrorMessage(formatClientAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!isConfigured || isSubmitting) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const idToken = await signInWithGoogle();
      await exchangeIdTokenForSession(idToken);
    } catch (error) {
      setErrorMessage(formatClientAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const signInFields = (
    <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
      <Input
        label="Email address"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="learner@example.edu"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={!isConfigured || isSubmitting}
        required
      />
      <Input
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={!isConfigured || isSubmitting}
        required
      />
      <Button
        type="submit"
        variant="primary"
        fullWidth
        disabled={!isConfigured}
        isLoading={isSubmitting}
        loadingLabel="Signing in..."
      >
        Sign in to Universal Account
      </Button>
    </form>
  );

  const registerFields = (
    <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
      <Input
        label="Display name (optional)"
        type="text"
        name="displayName"
        autoComplete="name"
        placeholder="Alex Rivera"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        disabled={!isConfigured || isSubmitting}
      />
      <Input
        label="Email address"
        type="email"
        name="register-email"
        autoComplete="email"
        placeholder="learner@example.edu"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={!isConfigured || isSubmitting}
        required
      />
      <Input
        label="Password"
        type="password"
        name="register-password"
        autoComplete="new-password"
        hint="Minimum 6 characters. You only ever need one Universal Account across personal and institutional roles."
        placeholder="Create a password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={!isConfigured || isSubmitting}
        required
      />
      <Button
        type="submit"
        variant="primary"
        fullWidth
        disabled={!isConfigured}
        isLoading={isSubmitting}
        loadingLabel="Creating account..."
      >
        Create Universal Account
      </Button>
    </form>
  );

  return (
    <div className="space-y-5">
      {!isConfigured ? (
        <StateSurface
          variant="empty"
          compact
          badgeLabel="Setup required"
          title="Firebase Auth not configured in this environment"
          description="Real NEXT_PUBLIC_FIREBASE_* client settings and server FIREBASE_* credentials are required to sign in and mint a verified HTTP-only session cookie."
          secondaryActionLabel="Return to overview"
          secondaryActionHref="/"
        />
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-3.5 py-3 text-sm"
          style={{ color: 'var(--color-danger-ink)' }}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <Tabs
        ariaLabel="Authentication mode"
        value={mode}
        onValueChange={(nextValue) => {
          setMode(nextValue === 'register' ? 'register' : 'sign-in');
          setErrorMessage(null);
        }}
        items={[
          {
            id: 'sign-in',
            label: 'Sign in',
            content: signInFields,
          },
          {
            id: 'register',
            label: 'Create account',
            content: registerFields,
          },
        ]}
      />

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-[var(--color-border)]" />
        <span className="px-3 text-xs font-medium text-[var(--color-text-muted)]">
          or
        </span>
        <div className="flex-1 border-t border-[var(--color-border)]" />
      </div>

      <Button
        type="button"
        variant="secondary"
        fullWidth
        disabled={!isConfigured}
        isLoading={isSubmitting}
        loadingLabel="Connecting..."
        onClick={handleGoogleSignIn}
      >
        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Continue with Google</span>
      </Button>

      <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-3 text-xs leading-5 text-[var(--color-text-muted)]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
          aria-hidden="true"
        />
        <p>
          Protected routes verify an HTTP-only server session cookie on every
          request. Joining or leaving an institution never changes your
          universal account or private personal data.
        </p>
      </div>
    </div>
  );
}
