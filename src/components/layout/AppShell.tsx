'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import {
  CompanionProvider,
  StudyBuddyCompanionDrawer,
  useOptionalCompanion,
} from '@/components/companion';
import { ContextualGuideDrawer } from '@/components/help/ContextualGuideDrawer';
import {
  OnboardingGuideMenu,
  OnboardingProvider,
  useOptionalOnboarding,
} from '@/components/onboarding';
import { useOptionalTheme } from '@/components/theme/ThemeProvider';
import { Drawer } from '@/components/ui/Drawer';
import { cn } from '@/lib/cn';
import { isPublicDemoModeEnabled } from '@/lib/env/public';
import { CommandPalette } from './CommandPalette';
import { WorkspaceIcon, type WorkspaceIconId } from './WorkspaceIcons';
import {
  WORKSPACE_NAV_GROUPS,
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
  getDefaultExpandedGroups,
  groupWorkspaceNavItems,
  inferGroupForPath,
  type AppShellNavItem,
  type AppShellWorkspaceMode,
  type RoleAwareNavMembership,
  type RoleAwareNavSession,
  type WorkspaceNavGroupId,
} from './workspace-nav';

export {
  WORKSPACE_NAV_GROUPS,
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
  getDefaultExpandedGroups,
  groupWorkspaceNavItems,
  type AppShellNavItem,
  type AppShellWorkspaceMode,
  type RoleAwareNavMembership,
  type RoleAwareNavSession,
  type WorkspaceNavGroupId,
};

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'sb_sidebar_collapsed';
const SIDEBAR_COLLAPSED_EVENT = 'studybuddy:sidebar-collapsed';

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(
      SIDEBAR_COLLAPSED_STORAGE_KEY,
      collapsed ? 'true' : 'false',
    );
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully.
  }
  window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
}

function subscribeSidebarCollapsed(listener: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_COLLAPSED_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(SIDEBAR_COLLAPSED_EVENT, listener);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(SIDEBAR_COLLAPSED_EVENT, listener);
  };
}

function getServerSidebarCollapsed(): boolean {
  return false;
}

const WorkspaceSessionNavContext = createContext<RoleAwareNavSession | null>(
  null,
);

export function WorkspaceSessionNavProvider({
  roles,
  memberships,
  workspaceMode = 'default',
  userDisplayName,
  children,
}: {
  readonly roles: readonly string[];
  readonly memberships?: readonly RoleAwareNavMembership[];
  readonly workspaceMode?: AppShellWorkspaceMode;
  readonly userDisplayName?: string;
  readonly children?: ReactNode;
}) {
  return (
    <WorkspaceSessionNavContext.Provider
      value={{ roles, memberships, workspaceMode, userDisplayName }}
    >
      <OnboardingProvider userKey={userDisplayName} roles={roles}>
        {children}
      </OnboardingProvider>
    </WorkspaceSessionNavContext.Provider>
  );
}

const MOBILE_QUICK_ITEMS: ReadonlyArray<{
  readonly href: string;
  readonly label: string;
  readonly iconId: WorkspaceIconId;
}> = [
  { href: '/app', label: 'Today', iconId: 'home' },
  { href: '/app/planner', label: 'Planner', iconId: 'calendar' },
  { href: '/app/exams', label: 'Exams', iconId: 'timer' },
  { href: '/app/progress', label: 'Progress', iconId: 'chart' },
] as const;

const GROUP_META_MAP = new Map(
  WORKSPACE_NAV_GROUPS.map((group) => [group.id, group]),
);

export interface AppShellProps {
  readonly navItems?: readonly AppShellNavItem[];
  readonly sessionNav?: RoleAwareNavSession;
  readonly workspaceMode?: AppShellWorkspaceMode;
  readonly activePath?: string;
  readonly headerActions?: ReactNode;
  readonly contextLabel?: string;
  readonly navLabel?: string;
  readonly roles?: readonly string[];
  readonly userDisplayName?: string;
  readonly workspaceBadge?: string;
  readonly hideMobileBottomBar?: boolean;
  readonly mainTag?: 'main' | 'div';
  readonly mainId?: string;
  readonly showSkipLink?: boolean;
  readonly children?: ReactNode;
  readonly className?: string;
}

export function AppShell(props: AppShellProps) {
  const existingOnboarding = useOptionalOnboarding();
  const existingCompanion = useOptionalCompanion();
  const contextSession = useContext(WorkspaceSessionNavContext);
  const pathname = usePathname();
  const resolvedRoles = props.roles ?? props.sessionNav?.roles ?? contextSession?.roles;
  const resolvedDisplayName =
    props.userDisplayName ??
    props.sessionNav?.userDisplayName ??
    contextSession?.userDisplayName;
  const resolvedActivePath = props.activePath ?? pathname ?? '/app';

  let content: ReactNode = <AppShellContent {...props} />;

  if (!existingCompanion) {
    content = (
      <CompanionProvider activePath={resolvedActivePath}>
        {content}
      </CompanionProvider>
    );
  }

  if (!existingOnboarding) {
    content = (
      <OnboardingProvider userKey={resolvedDisplayName} roles={resolvedRoles}>
        {content}
      </OnboardingProvider>
    );
  }

  return content;
}

function AppShellContent({
  navItems,
  sessionNav,
  workspaceMode,
  activePath,
  headerActions,
  contextLabel,
  navLabel = 'Primary navigation',
  roles,
  userDisplayName,
  workspaceBadge,
  hideMobileBottomBar = false,
  mainTag = 'main',
  mainId = 'main-content',
  showSkipLink,
  children,
  className,
}: AppShellProps) {
  const onboarding = useOptionalOnboarding();
  const companion = useOptionalCompanion();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);
  const [toggledGroups, setToggledGroups] = useState<
    Partial<Record<WorkspaceNavGroupId, boolean>>
  >({});
  const paletteTriggerRef = useRef<HTMLButtonElement | null>(null);

  const desktopCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    readSidebarCollapsed,
    getServerSidebarCollapsed,
  );

  const themeCtx = useOptionalTheme();
  const contextSession = useContext(WorkspaceSessionNavContext);
  const pathname = usePathname();

  const effectiveSession = sessionNav ?? contextSession;
  const effectiveWorkspaceMode =
    workspaceMode ??
    sessionNav?.workspaceMode ??
    contextSession?.workspaceMode ??
    'default';
  const resolvedRoles = roles ?? effectiveSession?.roles;
  const resolvedDisplayName =
    userDisplayName ??
    effectiveSession?.userDisplayName ??
    contextSession?.userDisplayName;
  const resolvedActivePath = activePath ?? pathname ?? undefined;

  const resolvedNavItems: readonly AppShellNavItem[] =
    navItems ??
    (effectiveSession
      ? effectiveWorkspaceMode === 'learner'
        ? buildLearnerWorkspaceNav(effectiveSession, resolvedActivePath)
        : buildRoleAwareWorkspaceNav(effectiveSession, resolvedActivePath)
      : []);

  const navGroups = groupWorkspaceNavItems(resolvedNavItems);
  const activeGroupId = inferGroupForPath(resolvedActivePath);
  const defaultExpanded = new Set(
    getDefaultExpandedGroups(resolvedActivePath ?? '', resolvedRoles),
  );

  const activeNavItem =
    resolvedNavItems.find((item) => item.active) ??
    resolvedNavItems.find((item) => item.href === resolvedActivePath);
  const activeGroupLabel =
    GROUP_META_MAP.get(activeNavItem?.group ?? activeGroupId)?.label ??
    'Workspace';
  const activePageLabel = activeNavItem?.label ?? contextLabel ?? 'Workspace';

  const isDark = Boolean(themeCtx?.mounted && themeCtx.resolvedMode === 'dark');

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        const activeModal = document.querySelector(
          '[role="dialog"][aria-modal="true"]',
        );
        if (activeModal && !paletteOpen) {
          return;
        }
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [paletteOpen]);

  function isGroupExpanded(groupId: WorkspaceNavGroupId): boolean {
    if (groupId === activeGroupId) {
      return toggledGroups[groupId] ?? true;
    }
    return toggledGroups[groupId] ?? defaultExpanded.has(groupId);
  }

  function handleToggleGroup(groupId: WorkspaceNavGroupId) {
    setToggledGroups((prev) => ({
      ...prev,
      [groupId]: !isGroupExpanded(groupId),
    }));
  }

  function handleToggleTheme() {
    if (!themeCtx) {
      return;
    }
    themeCtx.setMode(isDark ? 'light' : 'dark');
  }

  const shouldShowSkipLink = showSkipLink ?? mainTag === 'main';
  const MainContainer = mainTag;
  const demoModeEnabled = isPublicDemoModeEnabled();
  const roleChipLabel =
    workspaceBadge ?? contextLabel ?? (resolvedRoles?.[0] ? 'Account' : null);

  return (
    <div
      className={cn(
        'flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text)]',
        className,
      )}
    >
      {shouldShowSkipLink ? (
        <a href={`#${mainId}`} className="sb-skip-link">
          Skip to main content
        </a>
      ) : null}

      {/* Sticky Workspace Topbar */}
      <header className="sb-safe-top sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:hidden motion-reduce:transition-none"
            >
              <WorkspaceIcon id="menu" size={18} />
            </button>

            <button
              type="button"
              onClick={() => writeSidebarCollapsed(!desktopCollapsed)}
              aria-label={
                desktopCollapsed
                  ? 'Expand sidebar navigation'
                  : 'Collapse sidebar navigation'
              }
              aria-expanded={!desktopCollapsed}
              title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:inline-flex motion-reduce:transition-none"
            >
              <WorkspaceIcon
                id={desktopCollapsed ? 'panel-expand' : 'panel-collapse'}
                size={18}
              />
            </button>

            <Link
              href="/"
              aria-label="Study Buddy home"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--radius-md)] px-1 text-sm font-semibold text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:hidden"
            >
              <StudyBuddyLogo size={24} className="sm:hidden" />
              <StudyBuddyLogo
                size={24}
                showWordmark
                className="hidden sm:inline-flex"
              />
            </Link>

            <span className="hidden max-w-44 truncate text-xs font-semibold text-[var(--color-text-muted)] md:inline-block lg:hidden">
              {activePageLabel}
            </span>

            <nav
              aria-label="Workspace breadcrumb"
              className="hidden min-w-0 items-center gap-1.5 text-xs lg:flex"
            >
              <span className="truncate font-medium text-[var(--color-text-muted)]">
                {activeGroupLabel}
              </span>
              <span className="text-[var(--color-border)]" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-[var(--color-text)]">
                {activePageLabel}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Command Palette Trigger */}
            <button
              ref={paletteTriggerRef}
              type="button"
              data-tour="command-palette-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick navigation and commands"
              aria-keyshortcuts="Control+K Meta+K"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] sm:w-52 sm:justify-between md:w-60 motion-reduce:transition-none"
            >
              <span className="inline-flex items-center gap-2">
                <WorkspaceIcon id="search" size={16} />
                <span className="hidden sm:inline">Search workspaces...</span>
              </span>
              <kbd className="hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--color-text-muted)] sm:inline-block">
                ⌘K
              </kbd>
            </button>

            <OnboardingGuideMenu
              onOpenPageGuide={() => setGuideDrawerOpen(true)}
            />

            {companion ? (
              <button
                type="button"
                data-tour="ai-companion-trigger"
                onClick={() => companion.openCompanion()}
                aria-label="Open Study Buddy AI Companion"
                aria-expanded={companion.isOpen}
                title="Study Buddy AI Companion"
                className={cn(
                  'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  companion.isOpen
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
                )}
              >
                <WorkspaceIcon
                  id="companion"
                  size={16}
                  className="text-[var(--color-brand-primary-ink)]"
                />
                <span className="hidden sm:inline">Companion</span>
              </button>
            ) : null}

            {themeCtx ? (
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={
                  isDark ? 'Switch to light theme' : 'Switch to dark theme'
                }
                aria-pressed={isDark}
                title={isDark ? 'Light mode' : 'Dark mode'}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                <WorkspaceIcon id={isDark ? 'sun' : 'moon'} size={17} />
              </button>
            ) : null}

            {resolvedDisplayName || roleChipLabel ? (
              <Link
                href="/app/account"
                className="hidden min-h-11 max-w-44 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:inline-flex motion-reduce:transition-none"
              >
                <WorkspaceIcon
                  id="user"
                  size={15}
                  className="text-[var(--color-brand-primary-ink)]"
                />
                <span className="truncate">
                  {resolvedDisplayName ?? roleChipLabel}
                </span>
              </Link>
            ) : null}

            {demoModeEnabled ? (
              <Link
                href="/auth/sign-in"
                title="Switch interactive demo persona"
                className="hidden min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:inline-flex motion-reduce:transition-none"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Switch Role</span>
              </Link>
            ) : null}

            {headerActions ? (
              <div className="flex shrink-0 items-center gap-1.5">
                {headerActions}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="flex min-w-0 flex-1">
        {/* Desktop Collapsible / Compact-Rail Sidebar */}
        <aside
          aria-label="Workspace sidebar"
          data-tour="workspace-nav"
          className={cn(
            'hidden shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-150 lg:sticky lg:top-14 lg:flex lg:h-[calc(100dvh-3.5rem)] motion-reduce:transition-none',
            desktopCollapsed ? 'w-[68px]' : 'w-64',
          )}
        >
          {/* Sidebar Brand Header */}
          <div
            className={cn(
              'flex h-12 shrink-0 items-center border-b border-[var(--color-divider)] px-3',
              desktopCollapsed ? 'justify-center' : 'justify-between',
            )}
          >
            <Link
              href="/app"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-md)] px-1 text-sm font-semibold text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              title="Study Buddy"
            >
              <StudyBuddyLogo
                size={24}
                showWordmark={!desktopCollapsed}
              />
            </Link>
          </div>

          {/* Scrollable Grouped Navigation */}
          <nav
            aria-label={navLabel}
            className="sb-scroll-surface flex-1 overflow-y-auto px-2.5 py-3"
          >
            {desktopCollapsed ? (
              <div className="flex flex-col items-center gap-1">
                {resolvedNavItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                    aria-label={item.label}
                    title={item.label}
                    className={cn(
                      'inline-flex min-h-11 w-11 items-center justify-center rounded-[var(--radius-md)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                      item.active
                        ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                        : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
                    )}
                  >
                    <WorkspaceIcon id={item.iconId ?? 'compass'} size={18} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {navGroups.map((section) => {
                  const expanded = isGroupExpanded(section.meta.id);
                  const groupListId = `sb-nav-group-${section.meta.id}`;
                  return (
                    <div key={section.meta.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleGroup(section.meta.id)}
                        aria-expanded={expanded}
                        aria-controls={groupListId}
                        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1 text-left text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                      >
                        <span className="truncate">{section.meta.label}</span>
                        <span className="inline-flex shrink-0 items-center gap-1.5">
                          {!expanded ? (
                            <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                              {section.items.length}
                            </span>
                          ) : null}
                          <WorkspaceIcon
                            id={expanded ? 'chevron-down' : 'chevron-right'}
                            size={14}
                          />
                        </span>
                      </button>

                      {expanded ? (
                        <ul id={groupListId} className="mt-1 space-y-0.5">
                          {section.items.map((item) => (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                aria-current={item.active ? 'page' : undefined}
                                className={cn(
                                  'group relative flex min-h-10 items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                                  item.active
                                    ? 'bg-[var(--color-brand-primary-subtle)] font-semibold text-[var(--color-brand-primary-ink)]'
                                    : 'font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
                                )}
                              >
                                {item.active ? (
                                  <span
                                    aria-hidden="true"
                                    className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-[var(--color-brand-primary)]"
                                  />
                                ) : null}
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <WorkspaceIcon
                                    id={item.iconId ?? 'compass'}
                                    size={17}
                                    className={
                                      item.active
                                        ? 'text-[var(--color-brand-primary-ink)]'
                                        : 'text-[var(--color-text-muted)] group-hover:text-[var(--color-text)]'
                                    }
                                  />
                                  <span className="truncate">{item.label}</span>
                                </span>
                                {item.badge ? (
                                  <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-brand-secondary-ink)]">
                                    {item.badge}
                                  </span>
                                ) : null}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </nav>

          {/* Discreet Sidebar Footer */}
          {!desktopCollapsed ? (
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--color-divider)] px-3 py-2 text-xs">
              <Link
                href="/theme"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <WorkspaceIcon id="palette" size={14} />
                <span>Appearance</span>
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-9 items-center rounded-[var(--radius-sm)] px-2 py-1 font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Public Home
              </Link>
            </div>
          ) : null}
        </aside>

        {/* Main Workspace Content */}
        <MainContainer
          id={mainTag === 'main' ? mainId : undefined}
          tabIndex={mainTag === 'main' ? -1 : undefined}
          className={cn(
            'min-w-0 flex-1 focus-visible:outline-none',
            !hideMobileBottomBar && 'pb-20 lg:pb-8',
          )}
        >
          {children}
        </MainContainer>
      </div>

      {/* Mobile Bottom Quick-Bar (< lg) */}
      {!hideMobileBottomBar ? (
        <nav
          aria-label="Mobile quick navigation"
          data-tour="workspace-nav"
          className="sb-safe-bottom fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur lg:hidden"
        >
          <div className="grid grid-cols-5 gap-0.5 px-1 py-1">
            {MOBILE_QUICK_ITEMS.map((item) => {
              const active = resolvedActivePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] px-1 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                    active
                      ? 'bg-[var(--color-brand-primary-subtle)] font-semibold text-[var(--color-brand-primary-ink)]'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
                  )}
                >
                  <WorkspaceIcon id={item.iconId} size={18} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-expanded={mobileNavOpen}
              className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] px-1 py-1 text-[11px] font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <WorkspaceIcon id="more" size={18} />
              <span>More</span>
            </button>
          </div>
        </nav>
      ) : null}

      {/* Mobile Full Grouped Navigation Drawer */}
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        side="left"
        title="Workspaces"
        description={contextLabel ?? 'Navigate Study Buddy'}
      >
        <nav aria-label={`${navLabel} mobile`} className="space-y-4">
          {navGroups.map((section) => (
            <div key={section.meta.id}>
              <p className="px-2 text-xs font-semibold text-[var(--color-text-muted)]">
                {section.meta.label}
              </p>
              <ul className="mt-1.5 space-y-1">
                {section.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={item.active ? 'page' : undefined}
                      onClick={() => setMobileNavOpen(false)}
                      className={cn(
                        'flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                        item.active
                          ? 'bg-[var(--color-brand-primary-subtle)] font-semibold text-[var(--color-brand-primary-ink)]'
                          : 'font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <WorkspaceIcon
                          id={item.iconId ?? 'compass'}
                          size={18}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="border-t border-[var(--color-divider)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/theme"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]"
              >
                <WorkspaceIcon id="palette" size={16} />
                <span>Appearance</span>
              </Link>
              {demoModeEnabled ? (
                <Link
                  href="/auth/sign-in"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]"
                >
                  <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Switch Role</span>
                </Link>
              ) : null}
              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]"
              >
                Public Home
              </Link>
            </div>
          </div>
        </nav>
      </Drawer>

      {/* Global Cmd/Ctrl+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={resolvedNavItems}
        onToggleTheme={themeCtx ? handleToggleTheme : undefined}
        onOpenWizard={onboarding?.openWizard}
        onStartTour={onboarding ? () => onboarding.startTour() : undefined}
        onOpenPageGuide={() => setGuideDrawerOpen(true)}
        onOpenCompanion={companion ? (mode) => companion.openCompanion(mode) : undefined}
        activeTourLabel={onboarding?.routeTour?.title ?? 'Today Hub Tour'}
        isDark={isDark}
        demoModeEnabled={demoModeEnabled}
        triggerRef={paletteTriggerRef}
      />

      {/* Contextual ? Page Guide Drawer */}
      <ContextualGuideDrawer
        open={guideDrawerOpen}
        onClose={() => setGuideDrawerOpen(false)}
        pathname={resolvedActivePath}
        onStartTour={onboarding ? (tourId) => onboarding.startTour(tourId) : undefined}
      />

      {/* Persistent Study Buddy AI Companion Slide-Over */}
      <StudyBuddyCompanionDrawer />
    </div>
  );
}
