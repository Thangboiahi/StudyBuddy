import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FeaturesPage from '@/app/(public)/features/page';
import ForCreatorsPage from '@/app/(public)/for-creators/page';
import ForInstitutionsPage from '@/app/(public)/for-institutions/page';
import PricingPage from '@/app/(public)/pricing/page';
import ProductTourPage from '@/app/(public)/tour/page';
import { PublicHeader } from '@/components/public';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';

let mockPathname = '/features';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => mockPathname,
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

describe('Phase 21 — Dedicated Commercial Public Pages & Compact DemoBar (P21-02)', () => {
  afterEach(() => {
    setPublicDemoFlag(ORIGINAL_DEMO_FLAG);
    mockPathname = '/features';
  });

  it('links PublicHeader to dedicated commercial routes, marks active route with aria-current="page", and excludes QA routes', () => {
    setPublicDemoFlag('true');
    mockPathname = '/pricing';

    const html = renderWithProviders(createElement(PublicHeader));

    expect(html).toContain('href="/features"');
    expect(html).toContain('href="/for-institutions"');
    expect(html).toContain('href="/for-creators"');
    expect(html).toContain('href="/pricing"');
    expect(html).toContain('href="/tour"');
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain('/loading-preview');
    expect(html).not.toContain('/ui-preview');
    expect(html).not.toContain('/theme');
  });

  it('renders /features, /for-institutions, /for-creators, /pricing, and /tour cleanly with Demo Mode enabled', () => {
    setPublicDemoFlag('true');

    const featuresHtml = renderWithProviders(createElement(FeaturesPage));
    expect(featuresHtml).toContain('Plan &amp; Organize');
    expect(featuresHtml).toContain('Zero-Credit External-AI Studio');
    expect(featuresHtml).toContain('Assess &amp; Master');
    expect(featuresHtml).toContain('Connect &amp; Extend');
    expect(featuresHtml).toContain('Launch Demo as Maya Sen');

    const institutionsHtml = renderWithProviders(
      createElement(ForInstitutionsPage),
    );
    expect(institutionsHtml).toContain(
      'Institutional workflows that respect student ownership.',
    );
    expect(institutionsHtml).toContain('Institution-Owned Space');
    expect(institutionsHtml).toContain('Learner-Owned Space');
    expect(institutionsHtml).toContain('Try as Teacher (Dr. Kavita Rao)');
    expect(institutionsHtml).toContain(
      'Try as Institution Admin (Rohan Mehta)',
    );

    const creatorsHtml = renderWithProviders(createElement(ForCreatorsPage));
    expect(creatorsHtml).toContain(
      'Publish structured syllabuses, mock test series, and study plans',
    );
    expect(creatorsHtml).toContain('Try as Edu-Creator (Devika Nair)');
    expect(creatorsHtml).toContain('Transparent Payout Ledger');

    const pricingHtml = renderWithProviders(createElement(PricingPage));
    expect(pricingHtml).toContain('Launch Packaging Preview');
    expect(pricingHtml).toContain(
      'Final regional pricing published at general availability',
    );
    expect(pricingHtml).toContain('How Credits &amp; Entitlements Stay Separate');
    expect(pricingHtml).toContain('0 credits');

    const tourHtml = renderWithProviders(createElement(ProductTourPage));
    expect(tourHtml).toContain('Explore the complete Study Buddy loop in 5 steps');
    expect(tourHtml).toContain('Step 1 of 5');
    expect(tourHtml).toContain('Jump into Live Demo as Maya Sen');
  });

  it('renders all 5 commercial pages cleanly with fallback CTAs when Demo Mode is disabled', () => {
    setPublicDemoFlag(undefined);

    for (const PageComponent of [
      FeaturesPage,
      ForInstitutionsPage,
      ForCreatorsPage,
      PricingPage,
      ProductTourPage,
    ]) {
      const html = renderWithProviders(createElement(PageComponent));
      expect(html).toContain('/auth/sign-in');
      expect(html).not.toContain('Launching Demo...');
      expect(html).not.toContain('Try as Teacher (Dr. Kavita Rao)');
      expect(html).not.toContain('Try as Edu-Creator (Devika Nair)');
    }
  });

  it('enforces Blueprint Section 0.3 on /pricing with zero fabricated currency amounts', () => {
    setPublicDemoFlag('true');
    const pricingHtml = renderWithProviders(createElement(PricingPage));

    expect(pricingHtml).not.toMatch(/[$₹€£]\s?\d+/);
    expect(pricingHtml).toContain('Independent Learner');
    expect(pricingHtml).toContain('Learner Plus');
    expect(pricingHtml).toContain('Edu-Creator Studio');
    expect(pricingHtml).toContain('Institutions &amp; Developer API');
  });

  it('enforces zero #hex literals across src/app and src/components (excluding globals.css) and zero @/server/ imports in public/components', () => {
    const appFiles = collectFilesRecursively('src/app', ['.ts', '.tsx']);
    const componentFiles = collectFilesRecursively('src/components', [
      '.ts',
      '.tsx',
    ]);
    const hexRegex = /#[0-9a-fA-F]{3,8}/;
    const serverRegex = /from\s+['"]@\/server\//;

    for (const filePath of [...appFiles, ...componentFiles]) {
      const content = fs.readFileSync(path.join(ROOT_DIR, filePath), 'utf8');
      expect(content, `Unexpected #hex literal in ${filePath}`).not.toMatch(
        hexRegex,
      );
      if (
        filePath.startsWith('src/app/(public)/') ||
        filePath.startsWith('src/components/')
      ) {
        expect(
          content,
          `Forbidden @/server/ import in ${filePath}`,
        ).not.toMatch(serverRegex);
      }
    }
  });
});
