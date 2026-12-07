import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicFooter, PublicHeader } from '@/components/public';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import PublicLandingPage from '@/app/(public)/page';
import SignInPage from '@/app/(public)/auth/sign-in/page';
import { PUBLIC_DEMO_PERSONA_LIST } from '@/lib/demo/personas';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
}));

const ROOT_DIR = process.cwd();
const ORIGINAL_DEMO_FLAG = process.env.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE;

function setPublicDemoFlag(value: string | undefined) {
  const envRecord = process.env as Record<string, string | undefined>;
  if (value === undefined) {
    delete envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE;
  } else {
    envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE = value;
  }
}

function renderWithProviders(element: ReactNode): string {
  return renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(ToastProvider, null, element),
    ),
  );
}

function collectFilesRecursively(
  dirRelativePath: string,
  extensions: readonly string[],
): string[] {
  const startDir = path.join(ROOT_DIR, dirRelativePath);
  if (!fs.existsSync(startDir)) {
    return [];
  }

  const collected: string[] = [];
  const stack = [startDir];

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      continue;
    }
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (
        entry.isFile() &&
        extensions.some((ext) => entry.name.endsWith(ext))
      ) {
        collected.push(path.relative(ROOT_DIR, fullPath).replaceAll('\\', '/'));
      }
    }
  }

  return collected.sort();
}

describe('Phase 21 — Commercial Public Shell & Flagship Homepage (P21-01)', () => {
  afterEach(() => {
    setPublicDemoFlag(ORIGINAL_DEMO_FLAG);
  });

  it('renders clean commercial links in PublicHeader without internal QA routes in the top header', () => {
    setPublicDemoFlag('true');
    const html = renderWithProviders(createElement(PublicHeader));

    expect(html).toContain('Study Buddy');
    expect(html).toContain('by DD oodle');
    expect(html).toContain('Features');
    expect(html).toContain('href="/features"');
    expect(html).toContain('Institutions');
    expect(html).toContain('href="/for-institutions"');
    expect(html).toContain('Creators');
    expect(html).toContain('href="/for-creators"');
    expect(html).toContain('Pricing');
    expect(html).toContain('href="/pricing"');
    expect(html).toContain('Tour');
    expect(html).toContain('href="/tour"');
    expect(html).toContain('Sign in');
    expect(html).toContain('/auth/sign-in');
    expect(html).toContain('Try Live Demo');

    expect(html).not.toContain('/loading-preview');
    expect(html).not.toContain('/ui-preview');
    expect(html).not.toContain('/theme');
  });

  it('switches PublicHeader CTA cleanly to Open Workspace when demo mode is disabled', () => {
    setPublicDemoFlag(undefined);
    const html = renderWithProviders(createElement(PublicHeader));

    expect(html).toContain('Open Workspace');
    expect(html).toContain('href="/app"');
    expect(html).not.toContain('Try Live Demo');
  });

  it('preserves discreet Design & QA links alongside commercial columns in PublicFooter', () => {
    const html = renderWithProviders(createElement(PublicFooter));

    expect(html).toContain('Study Buddy by DD oodle');
    expect(html).toContain('Platform');
    expect(html).toContain('Built For');
    expect(html).toContain('Design &amp; Developer Tools');
    expect(html).toContain('href="/features"');
    expect(html).toContain('href="/for-institutions"');
    expect(html).toContain('href="/for-creators"');
    expect(html).toContain('href="/pricing"');
    expect(html).toContain('href="/tour"');
    expect(html).toContain('href="/theme"');
    expect(html).toContain('href="/ui-preview"');
    expect(html).toContain('href="/loading-preview"');
    expect(html).toContain('href="/auth/sign-in"');
    expect(html).toContain('href="/app"');
    expect(html).toContain('href="/app/developers"');
  });

  it('renders all flagship homepage sections cleanly with Demo Mode enabled', () => {
    setPublicDemoFlag('true');
    const html = renderWithProviders(createElement(PublicLandingPage));

    expect(html).toContain(
      'Plan smarter, master weak spots, and own your entire learning journey.',
    );
    expect(html).toContain('Launch Interactive Demo');
    expect(html).toContain('Sign In / Create Account');
    expect(html).toContain("Today&#x27;s Study Plan");
    expect(html).toContain('Error Notebook &amp; Mastery');
    expect(html).toContain('Zero-Credit Prompt Studio');
    expect(html).toContain('Six ways people use Study Buddy');
    expect(html).toContain('Launch Demo as Maya Sen');
    expect(html).toContain('Syllabus &amp; Living Study Planner');
    expect(html).toContain('Zero-Credit AI Prompt Studio');
    expect(html).toContain('Exam Engine &amp; Error Notebook');
    expect(html).toContain('Creator Marketplace &amp; Bundles');
    expect(html).toContain('Live Learning &amp; Cohorts');
    expect(html).toContain('Open Developer API &amp; Webhooks');
    expect(html).toContain('One connected loop from first plan to lasting mastery');
    expect(html).toContain('Universal Account Ownership');
    expect(html).toContain('Human-First Assessment Integrity');
    expect(html).toContain('Scoped Consent &amp; Privacy');
    expect(html).toContain('Built for Every Screen &amp; Theme');
  });

  it('renders fallback commercial CTAs cleanly when Demo Mode is disabled', () => {
    setPublicDemoFlag(undefined);
    const html = renderWithProviders(createElement(PublicLandingPage));

    expect(html).toContain('Get Started / Sign In');
    expect(html).toContain('Explore Platform');
    expect(html).toContain('Sign in to explore workspace');
    expect(html).not.toContain('Launch Interactive Demo');
    expect(html).not.toContain('Launch Demo as Maya Sen');
  });

  it('renders 8-persona DemoSignInSwitcher inside /auth/sign-in when Demo Mode is enabled and pure SignInForm when disabled (P25-01B)', async () => {
    setPublicDemoFlag('true');
    const demoElement = await SignInPage({
      searchParams: Promise.resolve({ returnTo: '/app/planner' }),
    });
    const demoHtml = renderWithProviders(demoElement);

    expect(demoHtml).toContain('Demo Personas (8)');
    expect(demoHtml).toContain('Email / Google Sign In');
    expect(demoHtml).toContain('Reset Demo Dataset');
    for (const persona of PUBLIC_DEMO_PERSONA_LIST) {
      expect(demoHtml).toContain(persona.displayName);
      expect(demoHtml).toContain(`Sign in as ${persona.displayName}`);
    }

    setPublicDemoFlag('false');
    const prodElement = await SignInPage({
      searchParams: Promise.resolve({ returnTo: '/app' }),
    });
    const prodHtml = renderWithProviders(prodElement);

    expect(prodHtml).toContain('Sign in to Study Buddy');
    expect(prodHtml).not.toContain('Demo Personas (8)');
    expect(prodHtml).not.toContain('Reset Demo Dataset');
    expect(prodHtml).not.toContain('Maya Sen');
    expect(prodHtml).not.toContain('Demo Mode is active');
  });

  it('does not mount global DemoModeBar in RootLayout (P25-01B)', () => {
    const layoutContent = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/layout.tsx'),
      'utf8',
    );
    expect(layoutContent).not.toContain('DemoModeBar');
  });

  it('enforces zero @/server/ imports and zero #hex color literals across public, auth, & demo files', () => {
    const targetFiles = [
      ...collectFilesRecursively('src/app/(public)', ['.ts', '.tsx']),
      ...collectFilesRecursively('src/components/public', ['.ts', '.tsx']),
      ...collectFilesRecursively('src/components/demo', ['.ts', '.tsx']),
      ...collectFilesRecursively('src/components/auth', ['.ts', '.tsx']),
    ];
    expect(targetFiles.length).toBeGreaterThan(0);

    const serverImportRegex = /from\s+['"]@\/server\//;
    const hexColorRegex = /#[0-9a-fA-F]{3,8}/;

    for (const filePath of targetFiles) {
      const content = fs.readFileSync(path.join(ROOT_DIR, filePath), 'utf8');
      expect(content, `${filePath} must not import @/server/`).not.toMatch(
        serverImportRegex,
      );
      expect(content, `${filePath} must not contain #hex literals`).not.toMatch(
        hexColorRegex,
      );
    }
  });
});
