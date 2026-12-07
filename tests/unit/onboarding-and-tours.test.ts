import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
}));

import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  buildCommandEntries,
  buildLearnerWorkspaceNav,
  filterCommandEntries,
} from '@/components/layout/workspace-nav';
import {
  ONBOARDING_GOAL_OPTIONS,
  OnboardingWizardModal,
  SpotlightTour,
  buildOnboardingStorageKey,
  computeSpotlightPopoverPosition,
  getAllTours,
  getRecommendedGoalForRoles,
  getStarterTracksForGoal,
  getTourForPathname,
} from '@/components/onboarding';
import { parseOnboardingStorageState } from '@/components/onboarding/onboarding-store';

const ROOT_DIR = process.cwd();

function collectFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 23 — Role-Based Onboarding Wizard & Interactive Spotlight Tours (P23-01)', () => {
  it('maps roles accurately via getRecommendedGoalForRoles and validates all starter track routes', () => {
    expect(getRecommendedGoalForRoles(['independent_learner'])).toBe(
      'competitive_exam',
    );
    expect(getRecommendedGoalForRoles(['learner'])).toBe('competitive_exam');
    expect(getRecommendedGoalForRoles(['student'])).toBe('school_mastery');
    expect(getRecommendedGoalForRoles(['guardian_observer'])).toBe(
      'school_mastery',
    );
    expect(
      getRecommendedGoalForRoles(['independent_learner', 'teacher']),
    ).toBe('teaching_cohorts');
    expect(getRecommendedGoalForRoles(['institution_admin'])).toBe(
      'teaching_cohorts',
    );
    expect(
      getRecommendedGoalForRoles(['independent_learner', 'creator']),
    ).toBe('creator_publishing');
    expect(getRecommendedGoalForRoles(['developer'])).toBe(
      'platform_integration',
    );
    expect(getRecommendedGoalForRoles(['platform_operator'])).toBe(
      'platform_integration',
    );
    expect(getRecommendedGoalForRoles([])).toBe('competitive_exam');

    for (const option of ONBOARDING_GOAL_OPTIONS) {
      const tracks = getStarterTracksForGoal(option.id);
      expect(tracks.length).toBe(3);
      for (const track of tracks) {
        expect(track.href.startsWith('/app')).toBe(true);
        const subPath = track.href.replace(/^\/app\/?/, '');
        const pagePath = subPath
          ? path.join(ROOT_DIR, 'src', 'app', '(app)', 'app', subPath, 'page.tsx')
          : path.join(ROOT_DIR, 'src', 'app', '(app)', 'app', 'page.tsx');
        expect(
          existsSync(pagePath),
          `Starter track ${track.id} (${track.href}) must resolve to ${pagePath}`,
        ).toBe(true);
      }
    }
  });

  it('resolves tours for /app, /app/planner, /app/progress, /app/exams, and /app/prompt-studio cleanly', () => {
    const allTours = getAllTours();
    expect(allTours.length).toBe(4);

    for (const tour of allTours) {
      expect(tour.steps.length).toBeGreaterThanOrEqual(4);
      for (const step of tour.steps) {
        expect(step.id.trim().length).toBeGreaterThan(0);
        expect(step.targetSelector.trim().length).toBeGreaterThan(0);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.description.trim().length).toBeGreaterThan(0);
      }
    }

    expect(getTourForPathname('/app')?.id).toBe('today_hub');
    expect(getTourForPathname('/app/planner')?.id).toBe('study_planner');
    expect(getTourForPathname('/app/progress')?.id).toBe('assessment_mastery');
    expect(getTourForPathname('/app/exams')?.id).toBe('assessment_mastery');
    expect(getTourForPathname('/app/prompt-studio')?.id).toBe('prompt_studio');
    expect(getTourForPathname('/app/unknown-route')).toBeNull();
  });

  it('isolates onboarding storage keys per persona and computes viewport-safe spotlight positions', () => {
    const mayaKey = buildOnboardingStorageKey('Maya Sen');
    const kavitaKey = buildOnboardingStorageKey('Dr. Kavita Rao');
    expect(mayaKey).toBe('sb_onboarding_v1:maya-sen');
    expect(kavitaKey).toBe('sb_onboarding_v1:dr-kavita-rao');
    expect(mayaKey).not.toBe(kavitaKey);

    const parsed = parseOnboardingStorageState(
      JSON.stringify({
        completedWizard: true,
        dismissedBanner: true,
        selectedGoal: 'teaching_cohorts',
        completedTours: { today_hub: true, invalid_tour: true },
      }),
    );
    expect(parsed.completedWizard).toBe(true);
    expect(parsed.selectedGoal).toBe('teaching_cohorts');
    expect(parsed.completedTours).toEqual({ today_hub: true });
    expect(parseOnboardingStorageState('not-valid-json').completedWizard).toBe(
      false,
    );

    // Narrow mobile falls back to centered card strictly within 12px insets
    const mobilePos = computeSpotlightPopoverPosition({
      targetRect: { top: 60, left: 20, width: 320, height: 120 },
      popoverSize: { width: 360, height: 260 },
      viewport: { width: 390, height: 844 },
      preferredPlacement: 'bottom',
    });
    expect(mobilePos.mode).toBe('center');
    expect(mobilePos.left).toBeGreaterThanOrEqual(12);
    expect(mobilePos.top).toBeGreaterThanOrEqual(12);
    expect(mobilePos.maxWidth).toBeLessThanOrEqual(366);

    // Phone landscape (height <= 520) centers cleanly without vertical clipping
    const landscapePos = computeSpotlightPopoverPosition({
      targetRect: { top: 80, left: 100, width: 400, height: 180 },
      popoverSize: { width: 384, height: 280 },
      viewport: { width: 844, height: 390 },
      preferredPlacement: 'bottom',
    });
    expect(landscapePos.mode).toBe('center');
    expect(landscapePos.maxHeight).toBe(366);
    expect(landscapePos.top).toBeGreaterThanOrEqual(12);

    // Desktop anchors cleanly without escaping viewport
    const desktopPos = computeSpotlightPopoverPosition({
      targetRect: { top: 120, left: 40, width: 220, height: 420 },
      popoverSize: { width: 384, height: 260 },
      viewport: { width: 1440, height: 900 },
      preferredPlacement: 'right',
    });
    expect(desktopPos.mode).toBe('anchored');
    expect(desktopPos.left).toBeGreaterThanOrEqual(12);
    expect(desktopPos.left + 384).toBeLessThanOrEqual(1440 - 12);
    expect(desktopPos.top).toBeGreaterThanOrEqual(12);
  });

  it('renders OnboardingWizardModal when open=true and nothing when open=false', () => {
    const closedHtml = renderToStaticMarkup(
      createElement(OnboardingWizardModal, {
        open: false,
        onClose: () => {},
        roles: ['independent_learner'],
      }),
    );
    expect(closedHtml).toBe('');

    const openHtml = renderToStaticMarkup(
      createElement(OnboardingWizardModal, {
        open: true,
        onClose: () => {},
        roles: ['teacher'],
        activeTourLabel: 'Study Planner Tour',
        hasActiveRouteTour: true,
      }),
    );
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain('Step 1 of 3');
    expect(openHtml).toContain('Role &amp; Primary Goal');
    expect(openHtml).toContain('Starter Workspace Paths');
    expect(openHtml).toContain('Shortcuts &amp; Guided Tour');
    expect(openHtml).toContain('Teaching &amp; Cohort Delivery');
    expect(openHtml).toContain('Recommended');
    expect(openHtml).toContain('Skip for now');
    expect(openHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('renders SpotlightTour step progress, non-colour progressbar, and Back/Next/Close controls', () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(SpotlightTour, { tour: null, stepIndex: 0 }),
    );
    expect(emptyHtml).toBe('');

    const plannerTour = getTourForPathname('/app/planner');
    expect(plannerTour).not.toBeNull();

    const tourHtml = renderToStaticMarkup(
      createElement(SpotlightTour, {
        tour: plannerTour,
        stepIndex: 1,
        onNext: () => {},
        onPrev: () => {},
        onClose: () => {},
      }),
    );
    expect(tourHtml).toContain('role="dialog"');
    expect(tourHtml).toContain('aria-label="Guided product tour"');
    expect(tourHtml).toContain('role="progressbar"');
    expect(tourHtml).toContain('aria-valuenow="2"');
    expect(tourHtml).toContain('Study Planner Tour · Step 2 of 4');
    expect(tourHtml).toContain('Progressive Authoring Drawers');
    expect(tourHtml).toContain('Back');
    expect(tourHtml).toContain('Next');
    expect(tourHtml).toContain('Close guided tour');
    expect(tourHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('exposes Setup Wizard and Guided Page Tour commands inside CommandPalette', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app',
    );
    const entries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      isDark: false,
      canOpenWizard: true,
      canStartTour: true,
      activeTourLabel: 'Today Hub Tour',
    });

    const wizardMatches = filterCommandEntries(entries, 'wizard');
    expect(
      wizardMatches.some((item) => item.actionId === 'open-wizard'),
    ).toBe(true);

    const tourMatches = filterCommandEntries(entries, 'tour');
    expect(tourMatches.some((item) => item.actionId === 'start-tour')).toBe(
      true,
    );

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        onClose: () => {},
        navItems,
        onToggleTheme: () => {},
        onOpenWizard: () => {},
        onStartTour: () => {},
        activeTourLabel: 'Today Hub Tour',
      }),
    );
    expect(paletteHtml).toContain('Run 60-Second Setup Wizard');
    expect(paletteHtml).toContain('Start Guided Page Tour');
    expect(paletteHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('enforces zero #hex, zero --color-status-*, zero @/server/ imports, and zero emoji icons in src/components/onboarding/', () => {
    const onboardingFiles = collectFiles(
      path.join(ROOT_DIR, 'src', 'components', 'onboarding'),
      ['.ts', '.tsx'],
    );
    expect(onboardingFiles.length).toBeGreaterThanOrEqual(7);

    // Match common UI emoji blocks (Misc Symbols / Dingbats / Emoticons / Supplemental Pictographs)
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    for (const filePath of onboardingFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');

      expect(content, `${rel} must not contain #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${rel} must not contain --color-status-*`).not.toContain(
        '--color-status-',
      );
      expect(content, `${rel} must not import @/server/`).not.toContain(
        '@/server/',
      );
      expect(content, `${rel} must not contain emoji UI icons`).not.toMatch(
        emojiPattern,
      );
    }
  });
});
