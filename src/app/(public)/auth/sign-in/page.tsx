import Link from 'next/link';
import { DemoSignInSwitcher } from '@/components/auth/DemoSignInSwitcher';
import { SignInForm } from '@/components/auth/SignInForm';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { Tabs } from '@/components/ui/Tabs';
import {
  getFirebaseClientConfig,
  isPublicDemoModeEnabled,
} from '@/lib/env/public';
import { sanitizeReturnTo } from '@/lib/security/redirect';

interface SignInPageProps {
  readonly searchParams: Promise<{ readonly returnTo?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const resolvedParams = await searchParams;
  const returnTo = sanitizeReturnTo(resolvedParams.returnTo, '/app');
  const isConfigured = Boolean(getFirebaseClientConfig());
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <main
      className={
        demoEnabled
          ? 'mx-auto flex w-full max-w-3xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12'
          : 'mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:px-6 sm:py-14'
      }
    >
      <section
        aria-labelledby="sign-in-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <StudyBuddyLogo size={32} showWordmark showParentBrand />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-2.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Back
          </Link>
        </div>

        <h1
          id="sign-in-heading"
          className="text-xl font-semibold tracking-tight text-[var(--color-text)] sm:text-2xl"
        >
          Sign in to Study Buddy
        </h1>
        <p className="mt-1.5 text-sm leading-6 text-[var(--color-text-muted)]">
          One universal account across personal learning, creator tools, and
          optional institutional memberships.
        </p>

        <div className="mt-6">
          {demoEnabled ? (
            <Tabs
              defaultValue="demo"
              ariaLabel="Sign-in method"
              items={[
                {
                  id: 'demo',
                  label: 'Demo Personas (8)',
                  content: <DemoSignInSwitcher />,
                },
                {
                  id: 'firebase',
                  label: 'Email / Google Sign In',
                  content: (
                    <div className="pt-2">
                      <SignInForm
                        returnTo={returnTo}
                        isConfigured={isConfigured}
                      />
                    </div>
                  ),
                },
              ]}
            />
          ) : (
            <SignInForm returnTo={returnTo} isConfigured={isConfigured} />
          )}
        </div>
      </section>
    </main>
  );
}
