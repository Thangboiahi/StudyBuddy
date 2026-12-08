'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import {
  CompanionProvider,
  StudyBuddyCompanionDrawer,
  useOptionalCompanion,
} from '@/components/companion';
import { ContextualGuideDrawer } from '@/components/help';
import {
  OnboardingGuideMenu,
  OnboardingProvider,
  useOptionalOnboarding,
} from '@/components/onboarding';
import { useOptionalTheme } from '@/components/theme/ThemeProvider';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { cn } from '@/lib/cn';
import { PUBLIC_DEMO_PERSONA_LIST } from '@/lib/demo/personas';

import { CommandPalette } from './CommandPalette';
import { WorkspaceIcon, type WorkspaceIconId } from './WorkspaceIcons';
import {
  ROLE_PRIMARY_SHORT_LABELS,
  WORKSPACE_NAV_GROUP_META,
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
  getDefaultExpandedGroups,
  getRolePrimaryNavHrefs,
  groupWorkspaceNavItems,
  isNavItemActive,
  type AppShellNavItem,
  type WorkspaceNavGroupId,
  type WorkspaceSessionNavContext,
} from './workspace-nav';

export {
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
  getDefaultExpandedGroups,
  getRolePrimaryNavHrefs,
  type AppShellNavItem,
  type WorkspaceNavGroupId,
  type WorkspaceSessionNavContext,
};

const WorkspaceSessionNavReactContext =
  createContext<WorkspaceSessionNavContext | null>(null);

export interface WorkspaceSessionNavProviderProps
  extends WorkspaceSessionNavContext {
  readonly children?: ReactNode;
}

export function WorkspaceSessionNavProvider({
  roles,
  memberships,
  workspaceMode,
  userDisplayName,
  children,
}: WorkspaceSessionNavProviderProps) {
  const value = useMemo<WorkspaceSessionNavContext>(
    () => ({
      roles,
      memberships,
      workspaceMode,
      userDisplayName,
    }),
    [roles, memberships, workspaceMode, userDisplayName],
  );

  return (
    <WorkspaceSessionNavReactContext.Provider value={value}>
      <OnboardingProvider userKey={userDisplayName} roles={roles}>
        <CompanionProvider activePath="/app">
          {children}
        </CompanionProvider>
      </OnboardingProvider>
    </WorkspaceSessionNavReactContext.Provider>
  );
}

export interface MobileQuickTabItem {
  readonly href: string;
  readonly label: string;
  readonly iconId: WorkspaceIconId;
  readonly exact?: boolean;
}

export const MOBILE_QUICK_TABS: readonly MobileQuickTabItem[] = [
  { href: '/app', label: 'Today', iconId: 'home', exact: true },
  { href: '/app/planner', label: 'Planner', iconId: 'calendar' },
  { href: '/app/exams', label: 'Exams', iconId: 'timer' },
  { href: '/app/progress', label: 'Progress', iconId: 'chart' },
];

export interface AppShellProps {
  readonly contextLabel?: string;
  readonly workspaceLabel?: string;
  readonly navLabel?: string;
  readonly workspaceMode?: 'default' | 'learner';
  readonly sessionNav?: WorkspaceSessionNavContext;
  readonly navItems?: readonly AppShellNavItem[];
  readonly activePath?: string;
  readonly userDisplayName?: string;
  readonly user?: {
    readonly displayName: string;
    readonly activeContextLabel?: string;
    readonly roles?: readonly string[];
  };
  readonly headerActions?: ReactNode;
  readonly mainTag?: 'main' | 'div';
  readonly showSkipLink?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}

function AppShellInner({
  contextLabel,
  workspaceLabel,
  navLabel,
  workspaceMode,
  sessionNav,
  navItems: explicitNavItems,
  activePath,
  userDisplayName,
  user,
  headerActions,
  mainTag: MainTag = 'main',
  showSkipLink = true,
  className,
  children,
}: AppShellProps) {
  const pathnameFromHook = usePathname();
  const pathname = activePath ?? pathnameFromHook ?? '/app';
  const inheritedSession = useContext(WorkspaceSessionNavReactContext);
  const themeCtx = useOptionalTheme();
  const onboardingCtx = useOptionalOnboarding();
  const companionCtx = useOptionalCompanion();

  const demoModeEnabled =
    process.env.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE === 'true';

  const effectiveMode =
    workspaceMode ??
    sessionNav?.workspaceMode ??
    inheritedSession?.workspaceMode ??
    'default';

  const effectiveRoles = useMemo(
    () =>
      sessionNav?.roles ??
      user?.roles ??
      inheritedSession?.roles ??
      ['independent_learner'],
    [sessionNav?.roles, user?.roles, inheritedSession?.roles],
  );

  const effectiveMemberships = useMemo(
    () => sessionNav?.memberships ?? inheritedSession?.memberships ?? [],
    [sessionNav?.memberships, inheritedSession?.memberships],
  );

  const initialDisplayName =
    userDisplayName ??
    user?.displayName ??
    sessionNav?.userDisplayName ??
    inheritedSession?.userDisplayName;

  const [demoPersonaOverride, setDemoPersonaOverride] = useState<{
    readonly displayName: string;
    readonly roles: readonly string[];
  } | null>(null);

  const resolvedDisplayName =
    demoPersonaOverride?.displayName ?? initialDisplayName;
  const resolvedRoles = demoPersonaOverride?.roles ?? effectiveRoles;

  useEffect(() => {
    if (!demoModeEnabled) return;
    let cancelled = false;
    fetch('/api/demo/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            activePersonaId?: string | null;
            personas?: ReadonlyArray<{
              readonly id: string;
              readonly displayName: string;
              readonly roles?: readonly string[];
            }>;
          } | null,
        ) => {
          const personaId = json?.activePersonaId;
          if (cancelled || !personaId) return;
          const matchedFromApi = json?.personas?.find(
            (item) => item.id === personaId,
          );
          const persona = PUBLIC_DEMO_PERSONA_LIST.find(
            (item) => item.id === personaId,
          );
          if (!persona && !matchedFromApi) return;
          const roles =
            matchedFromApi?.roles && matchedFromApi.roles.length > 0
              ? matchedFromApi.roles
              : [personaId];
          setDemoPersonaOverride({
            displayName:
              matchedFromApi?.displayName ?? persona?.displayName ?? personaId,
            roles,
          });
        },
      )
      .catch(() => {
        // Keep server-rendered summary on fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, [demoModeEnabled, pathname]);

  const resolvedNavItems = useMemo<readonly AppShellNavItem[]>(() => {
    if (explicitNavItems && explicitNavItems.length > 0) {
      return explicitNavItems;
    }
    const navContext: WorkspaceSessionNavContext = {
      roles: resolvedRoles,
      memberships: effectiveMemberships,
      workspaceMode: effectiveMode,
    };
    if (effectiveMode === 'learner') {
      return buildLearnerWorkspaceNav(navContext, pathname);
    }
    return buildRoleAwareWorkspaceNav(navContext, pathname);
  }, [
    explicitNavItems,
    resolvedRoles,
    effectiveMemberships,
    effectiveMode,
    pathname,
  ]);

  const primaryHrefs = useMemo(
    () => getRolePrimaryNavHrefs(resolvedRoles),
    [resolvedRoles],
  );

  const primaryNavItems = useMemo(() => {
    const byHref = new Map(resolvedNavItems.map((item) => [item.href, item]));
    const picked: AppShellNavItem[] = [];
    for (const href of primaryHrefs) {
      const match = byHref.get(href);
      if (match) {
        picked.push(match);
      }
    }
    if (picked.length > 0) {
      return picked;
    }
    return resolvedNavItems.slice(0, 6);
  }, [resolvedNavItems, primaryHrefs]);

  const groupedNav = useMemo(
    () => groupWorkspaceNavItems(resolvedNavItems),
    [resolvedNavItems],
  );

  const isCurrentRouteInPrimary = useMemo(
    () => primaryNavItems.some((item) => isNavItemActive(item, pathname)),
    [primaryNavItems, pathname],
  );

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = useState<boolean>(
    !isCurrentRouteInPrimary,
  );

  const [expandedGroups, setExpandedGroups] = useState<
    Record<WorkspaceNavGroupId, boolean>
  >(() => {
    const defaults = new Set(getDefaultExpandedGroups(pathname, resolvedRoles));
    return {
      learning: true,
      assessments: defaults.has('assessments'),
      marketplace: defaults.has('marketplace'),
      institution: defaults.has('institution'),
      platform: defaults.has('platform'),
    };
  });

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleGroup = (groupId: WorkspaceNavGroupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const openCompanionDrawer = (
    mode?: 'external_copilot' | 'integrated_tutor',
  ) => {
    if (companionCtx) {
      companionCtx.openCompanion(mode);
    }
  };

  const effectiveWorkspaceLabel =
    contextLabel ?? workspaceLabel ?? 'Personal Learner';

  const accountMenuItems: DropdownMenuItem[] = useMemo(() => {
    const items: DropdownMenuItem[] = [
      {
        id: 'account-preferences',
        label: 'Account & roles',
        onSelect: () => {
          if (typeof window !== 'undefined') {
            window.location.assign('/app/account');
          }
        },
      },
      {
        id: 'theme-studio',
        label: 'Theme Studio',
        onSelect: () => {
          if (typeof window !== 'undefined') {
            window.location.assign('/theme');
          }
        },
      },
    ];
    if (demoModeEnabled) {
      items.push({
        id: 'switch-demo-role',
        label: 'Switch Role',
        onSelect: () => {
          if (typeof window !== 'undefined') {
            window.location.assign('/auth/sign-in');
          }
        },
      });
    }
    items.push({
      id: 'sign-out',
      label: 'Sign out',
      destructive: true,
      onSelect: async () => {
        try {
          await fetch('/api/auth/session', {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { 'x-studybuddy-csrf': '1' },
          });
          if (demoModeEnabled) {
            await fetch('/api/demo/persona', {
              method: 'DELETE',
              credentials: 'same-origin',
              headers: { 'x-studybuddy-csrf': '1' },
            }).catch(() => null);
          }
        } finally {
          if (typeof window !== 'undefined') {
            window.location.assign('/auth/sign-in');
          }
        }
      },
    });
    return items;
  }, [demoModeEnabled]);

  const userInitials = useMemo(() => {
    const name = resolvedDisplayName?.trim() || 'SB';
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, [resolvedDisplayName]);

  const renderNavLink = (
    item: AppShellNavItem,
    onNavigate?: () => void,
    useShortRoleLabel = false,
  ) => {
    const isActive = isNavItemActive(item, pathname);
    const displayLabel = useShortRoleLabel
      ? (ROLE_PRIMARY_SHORT_LABELS[item.href] ?? item.label)
      : item.label;

    return (
      <Link
        key={`${useShortRoleLabel ? 'primary' : 'group'}-${item.href}`}
        href={item.href}
        aria-current={isActive ? 'page' : undefined}
        onClick={onNavigate}
        className={cn(
          'group flex min-h-10 items-center justify-between gap-2.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
          isActive
            ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-xs)]'
            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <WorkspaceIcon
            id={item.iconId ?? 'home'}
            size={16}
            className={cn(
              'shrink-0 transition-colors',
              isActive
                ? 'text-[var(--color-brand-primary-fg)]'
                : 'text-[var(--color-text-muted)] group-hover:text-[var(--color-text)]',
            )}
          />
          <span className="truncate">{displayLabel}</span>
        </span>
        {item.badge ? (
          <span
            className={cn(
              'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
              isActive
                ? 'bg-[var(--color-surface)]/20 text-[var(--color-brand-primary-fg)]'
                : 'bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]',
            )}
          >
            {item.badge}
          </span>
        ) : null}
      </Link>
    );
  };

  const renderSidebarNavigation = (onNavigate?: () => void) => (
    <div className="space-y-4">
      {/* Role-First Primary Navigation (<= 6 top-level links) */}
      <section aria-label="Main spaces">
        <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
          Main spaces
        </p>
        <div className="space-y-0.5">
          {primaryNavItems.map((item) => renderNavLink(item, onNavigate, true))}
        </div>
      </section>

      {/* Progressive Disclosure: Collapsed-by-default "More tools" */}
      <section
        aria-label="More tools"
        className="border-t border-[var(--color-divider)] pt-3"
      >
        <button
          type="button"
          onClick={() => setMoreToolsOpen((prev) => !prev)}
          aria-expanded={moreToolsOpen}
          className="flex min-h-10 w-full items-center justify-between rounded-[var(--radius-md)] px-2.5 py-1.5 text-left text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
        >
          <span>More tools</span>
          <WorkspaceIcon
            id="chevron-down"
            size={15}
            className={cn(
              'transition-transform duration-150',
              moreToolsOpen ? 'rotate-180' : 'rotate-0',
            )}
          />
        </button>

        <div className={cn('mt-2 space-y-3', !moreToolsOpen && 'hidden')}>
          {groupedNav.map(({ meta, items }) => {
            const isExpanded =
              !meta.collapsible || expandedGroups[meta.id] !== false;
            return (
              <div key={meta.id} className="space-y-1">
                {meta.collapsible ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(meta.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-1 text-left text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    <span>{meta.label}</span>
                    <WorkspaceIcon
                      id="chevron-down"
                      size={14}
                      className={cn(
                        'transition-transform duration-150',
                        isExpanded ? 'rotate-180' : 'rotate-0',
                      )}
                    />
                  </button>
                ) : (
                  <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                    {meta.label}
                  </p>
                )}

                <div className={cn('space-y-0.5', !isExpanded && 'hidden')}>
                  {items.map((item) => renderNavLink(item, onNavigate, false))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );

  return (
    <div
      className={cn(
        'flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text)]',
        className,
      )}
    >
      {showSkipLink ? (
        <a href="#main-content" className="sb-skip-link">
          Skip to main content
        </a>
      ) : null}

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="sb-mobile-nav"
              aria-label={
                mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'
              }
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] lg:hidden"
            >
              <WorkspaceIcon id="menu" size={18} />
            </button>

            <Link
              href="/app"
              aria-label="Study Buddy home"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--radius-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <StudyBuddyLogo size={28} className="sm:hidden" />
              <StudyBuddyLogo
                size={28}
                showWordmark
                className="hidden sm:inline-flex"
              />
            </Link>

            <span className="hidden rounded-full border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)] xl:inline-block">
              {effectiveWorkspaceLabel}
            </span>
          </div>

          {/* Right Global Controls: Search, Study Buddy, Guide, Theme, Single Account Menu */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open quick navigation and commands"
              data-tour="command-palette-trigger"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-brand-primary)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <WorkspaceIcon id="search" size={15} />
              <span className="hidden sm:inline">Search...</span>
              <kbd className="hidden rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-text-muted)] md:inline-block">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => openCompanionDrawer()}
              aria-label="Open Study Buddy AI Companion"
              data-tour="ai-companion-trigger"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)]/40 bg-[var(--color-brand-primary-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-brand-primary-ink)] transition-colors hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <WorkspaceIcon id="companion" size={16} />
              <span className="hidden md:inline">Study Buddy</span>
            </button>

            <OnboardingGuideMenu onOpenPageGuide={() => setGuideOpen(true)} />

            {themeCtx ? (
              <button
                type="button"
                onClick={() =>
                  themeCtx.setMode(
                    themeCtx.resolvedMode === 'dark' ? 'light' : 'dark',
                  )
                }
                aria-label={
                  themeCtx.resolvedMode === 'dark'
                    ? 'Switch to light theme'
                    : 'Switch to dark theme'
                }
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-brand-primary)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <WorkspaceIcon
                  id={themeCtx.resolvedMode === 'dark' ? 'sun' : 'moon'}
                  size={16}
                />
              </button>
            ) : null}

            {/* Single Sleek Account Avatar / Menu */}
            <DropdownMenu
              align="end"
              ariaLabel="Account menu"
              items={accountMenuItems}
              trigger={({ open, toggle, ariaProps }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={
                    resolvedDisplayName
                      ? `Account menu for ${resolvedDisplayName}`
                      : 'Account menu'
                  }
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border px-2 py-1 text-left transition-colors sm:gap-2 sm:px-2.5',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    open
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-surface)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] hover:border-[var(--color-brand-primary)]',
                  )}
                  {...ariaProps}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary)] text-[11px] font-bold text-[var(--color-brand-primary-fg)]"
                  >
                    {userInitials}
                  </span>
                  {resolvedDisplayName ? (
                    <span className="hidden max-w-[9rem] truncate text-xs font-semibold text-[var(--color-text)] sm:inline">
                      {resolvedDisplayName}
                    </span>
                  ) : null}
                  <WorkspaceIcon
                    id="chevron-down"
                    size={14}
                    className="text-[var(--color-text-muted)]"
                  />
                </button>
              )}
            />

            {headerActions ? (
              <div className="hidden">{headerActions}</div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Layout Grid */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        {/* Desktop Role-First Slim Sidebar */}
        <aside
          aria-label="Workspace sidebar"
          data-tour="sidebar-nav"
          className="hidden w-60 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-4 lg:block"
        >
          <nav
            aria-label={navLabel ?? `${effectiveWorkspaceLabel} navigation`}
            className="sticky top-18 max-h-[calc(100dvh-5.5rem)] overflow-y-auto pr-1"
          >
            {renderSidebarNavigation()}

            {/* Compact Sidebar Footer */}
            <div className="mt-5 border-t border-[var(--color-divider)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-[var(--color-text-muted)]">
                <Link
                  href="/app/account"
                  className="font-medium hover:text-[var(--color-text)]"
                >
                  Account
                </Link>
                <span>·</span>
                <Link
                  href="/theme"
                  className="font-medium hover:text-[var(--color-text)]"
                >
                  Theme
                </Link>
                {demoModeEnabled ? (
                  <>
                    <span>·</span>
                    <Link
                      href="/auth/sign-in"
                      className="font-semibold text-[var(--color-brand-primary-ink)] hover:underline"
                    >
                      Switch Role
                    </Link>
                  </>
                ) : null}
              </div>
            </div>
          </nav>
        </aside>

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileNavOpen ? (
          <div
            className="fixed inset-0 z-[var(--z-modal)] flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace navigation"
          >
            <div
              className="fixed inset-0 bg-[var(--color-text)]/45 backdrop-blur-[1px]"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <nav
              id="sb-mobile-nav"
              aria-label="Mobile workspace directory"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-overlay)]"
            >
              <div className="overflow-y-auto pr-1">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--color-divider)] pb-2.5">
                  <span className="text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                    {effectiveWorkspaceLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)]"
                  >
                    Close
                  </button>
                </div>
                {renderSidebarNavigation(() => setMobileNavOpen(false))}
              </div>
            </nav>
          </div>
        ) : null}

        {/* Main Content Landmark */}
        <MainTag
          id={MainTag === 'main' ? 'main-content' : undefined}
          tabIndex={MainTag === 'main' ? -1 : undefined}
          className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 pb-20 lg:pb-8 focus:outline-none"
        >
          {children}
        </MainTag>
      </div>

      {/* Mobile Primary Quick Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed right-0 bottom-0 left-0 z-[var(--z-sticky)] border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-14 max-w-md grid-cols-5 items-center px-2">
          {MOBILE_QUICK_TABS.map((tab) => {
            const isActive = tab.exact
              ? pathname === tab.href
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] py-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'font-semibold text-[var(--color-brand-primary-ink)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                )}
              >
                <WorkspaceIcon id={tab.iconId} size={16} />
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open full workspace directory"
            className="flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] py-1 text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
          >
            <WorkspaceIcon id="more" size={16} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Command Palette (Cmd/Ctrl + K) */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        navItems={resolvedNavItems}
        onToggleTheme={
          themeCtx
            ? () =>
                themeCtx.setMode(
                  themeCtx.resolvedMode === 'dark' ? 'light' : 'dark',
                )
            : undefined
        }
        isDark={themeCtx?.resolvedMode === 'dark'}
        onOpenWizard={onboardingCtx ? () => onboardingCtx.openWizard() : undefined}
        onStartTour={onboardingCtx ? () => onboardingCtx.startTour() : undefined}
        onOpenPageGuide={() => setGuideOpen(true)}
        onOpenCompanion={(mode) => openCompanionDrawer(mode)}
        activeTourLabel={onboardingCtx?.routeTour?.title}
        demoModeEnabled={demoModeEnabled}
      />

      {/* Contextual Page Guide Drawer */}
      <ContextualGuideDrawer
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        pathname={pathname}
      />

      {/* Companion Drawer */}
      <StudyBuddyCompanionDrawer />
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  const onboardingCtx = useOptionalOnboarding();
  const companionCtx = useOptionalCompanion();

  let content = <AppShellInner {...props} />;

  if (!companionCtx) {
    content = (
      <CompanionProvider activePath={props.activePath ?? '/app'}>
        {content}
      </CompanionProvider>
    );
  }

  if (!onboardingCtx) {
    content = (
      <OnboardingProvider
        userKey={props.userDisplayName ?? props.user?.displayName}
        roles={props.sessionNav?.roles ?? props.user?.roles}
      >
        {content}
      </OnboardingProvider>
    );
  }

  return content;
}
