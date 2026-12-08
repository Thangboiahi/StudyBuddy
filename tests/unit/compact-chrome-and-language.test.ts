import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
}));

import {
  CardActionMenu,
  CompactFilterBar,
  InfoChipPopover,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  buildRoleAwareWorkspaceNav,
  getRolePrimaryNavHrefs,
} from '@/components/layout/workspace-nav';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import {
  CompanionProvider,
  StudyBuddyCompanionDrawer,
} from '@/components/companion';
import { OnboardingWizardModal } from '@/components/onboarding/OnboardingWizardModal';
import { PublicHeader } from '@/components/public';
import PublicLandingPage from '@/app/(public)/page';

describe('Phase 26 P26-01 — Compact Chrome Primitives, Role-First AppShell & Plain-Language Standards', () => {
  it('renders WorkspacePageHeader with secondaryActions tucked inside a More dropdown trigger and infoPopover', () => {
    const html = renderToStaticMarkup(
      createElement(WorkspacePageHeader, {
        groupLabel: 'My Study',
        title: 'Study Planner',
        subtitle: 'Your personal daily schedule.',
        infoPopover: {
          label: 'Your schedule stays yours',
          title: 'Personal plan safety',
          body: 'Course updates appear as optional suggestions rather than overwriting your blocks.',
        },
        actions: createElement('button', { type: 'button' }, 'Add Block'),
        secondaryActions: [
          {
            id: 'export',
            label: 'Export Calendar',
            onSelect: () => {},
          },
          {
            id: 'reset',
            label: 'Reset Filters',
            onSelect: () => {},
            destructive: true,
          },
        ],
      }),
    );

    expect(html).toContain('Study Planner');
    expect(html).toContain('Add Block');
    expect(html).toContain('Your schedule stays yours');
    expect(html).toContain('aria-label="More actions"');
    expect(html).toContain('aria-haspopup="menu"');
  });

  it('renders CompactFilterBar, InfoChipPopover, and CardActionMenu with accessible ARIA and min-h-11 targets', () => {
    const filterHtml = renderToStaticMarkup(
      createElement(CompactFilterBar, {
        searchValue: 'Thermodynamics',
        onSearchChange: () => {},
        searchPlaceholder: 'Search topics...',
        activeCategory: 'due_today',
        categories: [
          { id: 'all', label: 'All', count: 12 },
          { id: 'due_today', label: 'Due Today', count: 3 },
        ],
        onCategoryChange: () => {},
        advancedFilterContent: createElement('div', null, 'Subject filter'),
        activeAdvancedFilterCount: 2,
      }),
    );

    expect(filterHtml).toContain('role="search"');
    expect(filterHtml).toContain('Search topics...');
    expect(filterHtml).toContain('Due Today');
    expect(filterHtml).toContain('Filters');
    expect(filterHtml).toContain('min-h-11');

    const chipHtml = renderToStaticMarkup(
      createElement(InfoChipPopover, {
        label: 'Private by default',
        title: 'Your data ownership',
        body: 'Teachers and admins cannot read your private notes.',
      }),
    );
    expect(chipHtml).toContain('Private by default');
    expect(chipHtml).toContain('aria-haspopup="dialog"');

    const menuHtml = renderToStaticMarkup(
      createElement(CardActionMenu, {
        ariaLabel: 'Goal actions',
        items: [
          { id: 'edit', label: 'Edit Goal', onSelect: () => {} },
          { id: 'delete', label: 'Delete Goal', onSelect: () => {}, destructive: true },
        ],
      }),
    );
    expect(menuHtml).toContain('aria-label="Goal actions"');
    expect(menuHtml).toContain('aria-haspopup="menu"');
    expect(menuHtml).toContain('min-h-11');
  });

  it('returns compact role-first primary nav sets (<= 6 routes per role) while AppShell keeps all authorized routes reachable via More tools', () => {
    const rolesToCheck = [
      ['independent_learner'],
      ['student'],
      ['teacher'],
      ['evaluator'],
      ['creator'],
      ['institution_admin'],
      ['developer'],
      ['platform_operator'],
      ['guardian_observer'],
    ] as const;

    for (const roles of rolesToCheck) {
      const primary = getRolePrimaryNavHrefs(roles);
      expect(primary.length).toBeGreaterThan(0);
      expect(primary.length).toBeLessThanOrEqual(6);
    }

    const learnerItems = buildRoleAwareWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app',
    );
    const shellHtml = renderToStaticMarkup(
      createElement(
        AppShell,
        {
          contextLabel: 'Study Buddy',
          workspaceLabel: 'Universal Learning Platform',
          navItems: learnerItems,
          activePath: '/app',
          userDisplayName: 'Maya Sen',
          sessionNav: {
            roles: ['independent_learner'],
            memberships: [],
          },
        },
        createElement('div', null, 'Today content'),
      ),
    );

    expect(shellHtml).toContain('Main spaces');
    expect(shellHtml).toContain('More tools');
    expect(shellHtml).toContain('aria-expanded="false"');
    for (const item of learnerItems) {
      expect(shellHtml).toContain(`href="${item.href}"`);
    }
  });

  it('enforces plain everyday language across WorkspaceAccessBoundary, StudyBuddyCompanionDrawer, OnboardingWizardModal, PublicHeader, and PublicLandingPage', () => {
    const boundary401Html = renderToStaticMarkup(
      createElement(WorkspaceAccessBoundary, {
        status: 'unauthenticated',
        workspaceTitle: 'Today & Study Hub',
        reasonCode: 'UNAUTHENTICATED_SESSION',
      }),
    );
    const boundary403Html = renderToStaticMarkup(
      createElement(WorkspaceAccessBoundary, {
        status: 'forbidden',
        workspaceTitle: 'Creator Studio',
        reasonCode: 'MISSING_CREATOR_ROLE',
      }),
    );
    expect(boundary401Html).toContain('Sign in to continue');
    expect(boundary403Html).toContain("You don&#x27;t have access to this space");

    const companionHtml = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app/planner',
          initialOpen: true,
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );
    expect(companionHtml).toContain('Free Prompt Helper');
    expect(companionHtml).toContain('AI Tutor');
    expect(companionHtml).toContain(
      "Using your syllabus, today&#x27;s plan &amp; weak topics — private to you",
    );

    const onboardingHtml = renderToStaticMarkup(
      createElement(OnboardingWizardModal, {
        open: true,
        onClose: () => {},
        onStartTour: () => {},
        roles: ['independent_learner'],
      }),
    );

    const publicHeaderHtml = renderToStaticMarkup(createElement(PublicHeader));
    const publicLandingHtml = renderToStaticMarkup(createElement(PublicLandingPage));

    const combinedHtml = [
      boundary401Html,
      boundary403Html,
      companionHtml,
      onboardingHtml,
      publicHeaderHtml,
      publicLandingHtml,
    ].join('\n');

    const forbiddenJargon = [
      'ADR-00',
      'fail-closed',
      'Fail-closed',
      'PersonalPlanInstance',
      'Principle 15',
      'HTTP 401 · Protected',
      'HTTP 403 · Protected',
    ];

    for (const phrase of forbiddenJargon) {
      expect(combinedHtml).not.toContain(phrase);
    }
  });
});
