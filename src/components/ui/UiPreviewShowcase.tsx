'use client';

import { useState } from 'react';
import { AppShell, type AppShellNavItem } from '@/components/layout/AppShell';
import {
  Button,
  Checkbox,
  Collapsible,
  Drawer,
  DropdownMenu,
  Input,
  Modal,
  Popover,
  RadioGroup,
  ScrollArea,
  Select,
  StickyBar,
  Switch,
  Tabs,
  Textarea,
  useToast,
} from '@/components/ui';

const SAMPLE_SHELL_NAV: readonly AppShellNavItem[] = [
  { href: '/ui-preview', label: 'UI Showcase', active: true, shortLabel: 'UI' },
  { href: '/theme', label: 'Theme Studio', badge: 'AA', shortLabel: 'TH' },
  { href: '/loading-preview', label: 'Loading & States', shortLabel: 'LD' },
  { href: '/app', label: 'Learner Guard', shortLabel: 'LR' },
];

const STUDY_MODE_OPTIONS = [
  { value: 'spaced', label: 'Spaced repetition', hint: 'Balanced review intervals' },
  { value: 'deep', label: 'Deep focus', hint: 'Longer uninterrupted blocks' },
  { value: 'exam', label: 'Exam drill', hint: 'Timed mock sessions' },
] as const;

const TRACK_OPTIONS = [
  { value: 'stem', label: 'STEM & Quantitative' },
  { value: 'humanities', label: 'Humanities & Writing' },
  { value: 'languages', label: 'Languages' },
] as const;

const COMPARISON_ROWS = [
  {
    surface: 'Modal Dialog',
    layer: '--z-modal (50)',
    focus: 'Focus trap + restore',
    mobile: 'Centered max-w with scroll body',
    keyboard: 'Escape, Tab, Shift+Tab',
  },
  {
    surface: 'Drawer / Sheet',
    layer: '--z-drawer (40)',
    focus: 'Focus trap + restore',
    mobile: 'Side drawer or bottom sheet (85dvh)',
    keyboard: 'Escape, Tab, Shift+Tab',
  },
  {
    surface: 'Dropdown Menu',
    layer: '--z-dropdown (30)',
    focus: 'Roving vertical menuitem focus',
    mobile: 'Viewport-clamped panel',
    keyboard: 'ArrowUp, ArrowDown, Home, End, Escape',
  },
  {
    surface: 'Tabs',
    layer: '--z-base (0)',
    focus: 'Roving horizontal tabIndex',
    mobile: 'Horizontal scroll tablist',
    keyboard: 'ArrowLeft, ArrowRight, Home, End',
  },
  {
    surface: 'Toast Viewport',
    layer: '--z-toast (60)',
    focus: 'Non-stealing live region',
    mobile: 'Safe-area inset bottom card',
    keyboard: 'Tab to Dismiss / Action',
  },
] as const;

export function UiPreviewShowcase() {
  const { pushToast } = useToast();

  const [goalTitle, setGoalTitle] = useState('Organic Chemistry — Week 4');
  const [showInputError, setShowInputError] = useState(false);
  const [notes, setNotes] = useState('Focus on reaction mechanisms and stereochemistry.');
  const [track, setTrack] = useState('stem');
  const [studyMode, setStudyMode] = useState('spaced');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [includePromptStudio, setIncludePromptStudio] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastAction, setLastAction] = useState('No action triggered yet.');

  const [modalOpen, setModalOpen] = useState(false);
  const [sideDrawerOpen, setSideDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleSimulatedSave = () => {
    setIsSaving(true);
    setLastAction('Button disabled via isLoading while simulated save runs...');
    window.setTimeout(() => {
      setIsSaving(false);
      setLastAction('Simulated save completed.');
      pushToast({
        variant: 'success',
        title: 'Study preferences saved',
        description: `Track "${track}" and mode "${studyMode}" updated.`,
      });
    }, 900);
  };

  return (
    <div className="space-y-10">
      <section aria-labelledby="shell-preview-heading" className="space-y-3">
        <div>
          <h2
            id="shell-preview-heading"
            className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
          >
            1. Responsive AppShell
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Desktop collapsible sidebar, mobile slide-out drawer, safe-area sticky header, and fluid main content area.
          </p>
        </div>

        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] shadow-[var(--shadow-sm)]">
          <AppShell
            navItems={SAMPLE_SHELL_NAV}
            contextLabel="Learner Preview"
            navLabel="Preview workspace navigation"
            mainTag="div"
            showSkipLink={false}
            className="min-h-[22rem]"
            headerActions={
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  pushToast({
                    variant: 'info',
                    title: 'Header action triggered',
                    description: 'Compact header action stays wrapped cleanly at 320px.',
                  })
                }
              >
                Quick Action
              </Button>
            }
          >
            <div className="p-4 sm:p-6">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                Adaptive Workspace Region
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
                Resize the viewport or use the sidebar collapse button on desktop (and menu button on mobile/tablet) to inspect responsive navigation behavior.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Touch Target Floor
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                    44px minimum height on interactive buttons &amp; links
                  </p>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Scroll Integrity
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                    Native browser wheel, trackpad, touch, and keyboard scrolling
                  </p>
                </div>
              </div>
            </div>
          </AppShell>
        </div>
      </section>

      <section aria-labelledby="controls-preview-heading" className="space-y-4">
        <div>
          <h2
            id="controls-preview-heading"
            className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
          >
            2. Form Controls, Buttons, Tabs &amp; Collapsibles
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Token-driven semantic HTML inputs, WAI-ARIA tabs with arrow-key roving focus, and disclosure panels.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" isLoading={isSaving} loadingLabel="Saving..." onClick={handleSimulatedSave}>
                Save Preferences
              </Button>
              <Button variant="secondary" onClick={() => setShowInputError((prev) => !prev)}>
                {showInputError ? 'Clear Input Error' : 'Simulate Input Error'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setLastAction('Ghost button clicked.')}>
                Ghost
              </Button>
              <Button variant="danger" size="sm" onClick={() => setLastAction('Danger action clicked.')}>
                Danger
              </Button>
            </div>

            <Input
              label="Study plan title"
              value={goalTitle}
              onChange={(event) => setGoalTitle(event.target.value)}
              hint="Shown on your personal dashboard and calendar."
              error={showInputError ? 'Please provide a descriptive study plan title.' : undefined}
            />

            <Select
              label="Subject track"
              value={track}
              onChange={(event) => setTrack(event.target.value)}
              options={TRACK_OPTIONS}
              hint="Select your primary study discipline."
            />

            <Textarea
              label="Session notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <RadioGroup
              legend="Default study cadence"
              name="study-cadence"
              value={studyMode}
              onChange={setStudyMode}
              options={STUDY_MODE_OPTIONS}
            />

            <Switch
              label="Enable study session reminders"
              hint="Pairs aria-checked state with visible On/Off text."
              checked={remindersEnabled}
              onCheckedChange={setRemindersEnabled}
            />

            <Checkbox
              label="Include zero-credit External AI Prompt Studio export"
              hint="Copies structured prompts without calling Study Buddy AI credits."
              checked={includePromptStudio}
              onChange={(event) => setIncludePromptStudio(event.target.checked)}
            />

            <p className="rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
              Last UI event: <span className="font-medium text-[var(--color-text)]">{lastAction}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <Tabs
              ariaLabel="Control specification views"
              items={[
                {
                  id: 'keyboard',
                  label: 'Keyboard Model',
                  content: (
                    <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                      Use ArrowLeft, ArrowRight, Home, and End to move focus across tabs without leaving the tablist.
                    </p>
                  ),
                },
                {
                  id: 'tokens',
                  label: 'Token Binding',
                  content: (
                    <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                      Active tabs bind to <code className="font-mono text-xs">--color-brand-primary-subtle</code> and <code className="font-mono text-xs">--color-brand-primary-ink</code>.
                    </p>
                  ),
                },
                {
                  id: 'mobile',
                  label: 'Mobile Overflow',
                  content: (
                    <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                      Tablists stay inside a native horizontal scroll strip so labels never wrap awkwardly or overflow 320px viewports.
                    </p>
                  ),
                },
              ]}
            />
          </div>

          <Collapsible
            title="Inspect Disclosure Accessibility Contract"
            description="Semantic button trigger paired with aria-expanded and aria-controls."
            defaultOpen
          >
            <p className="leading-6 text-[var(--color-text-muted)]">
              Collapsible containers never hide critical actions behind hover-only interactions and preserve smooth keyboard traversal with Enter or Space.
            </p>
          </Collapsible>
        </div>
      </section>

      <section aria-labelledby="overlays-preview-heading" className="space-y-4">
        <div>
          <h2
            id="overlays-preview-heading"
            className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
          >
            3. Overlays, Menus &amp; Toast Notifications
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Modal dialogs and Drawers trap focus, lock background scroll, close on Escape, and restore focus to the invoking trigger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            Open Modal
          </Button>
          <Button variant="secondary" onClick={() => setSideDrawerOpen(true)}>
            Open Side Drawer
          </Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Open Mobile Bottom Sheet
          </Button>

          <Popover triggerLabel="Open Popover">
            <p className="font-semibold text-[var(--color-text)]">Quick Study Tip</p>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              Click outside or press Escape to close this popover and restore focus to its trigger.
            </p>
          </Popover>

          <DropdownMenu
            triggerLabel="Actions Menu"
            items={[
              {
                id: 'export',
                label: 'Export JSON Prompt',
                onSelect: () => setLastAction('Dropdown action: Export JSON Prompt'),
              },
              {
                id: 'theme-link',
                label: 'Open Theme Studio',
                href: '/theme',
              },
              {
                id: 'reset',
                label: 'Reset Draft Preferences',
                destructive: true,
                onSelect: () => setLastAction('Dropdown destructive action selected.'),
              },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() =>
              pushToast({
                variant: 'info',
                title: 'Sync status',
                description: 'Local theme tokens match your saved preset.',
              })
            }
          >
            Info Toast
          </Button>
          <Button
            size="sm"
            onClick={() =>
              pushToast({
                variant: 'success',
                title: 'Session completed',
                description: '12 flashcards reviewed with 92% recall.',
              })
            }
          >
            Success Toast
          </Button>
          <Button
            size="sm"
            onClick={() =>
              pushToast({
                variant: 'warning',
                title: 'Offline mode detected',
                description: 'Draft edits will queue locally until online.',
              })
            }
          >
            Warning Toast
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() =>
              pushToast({
                variant: 'danger',
                title: 'Validation error (persistent)',
                description: 'Error toasts remain visible until explicitly dismissed.',
              })
            }
          >
            Error Toast
          </Button>
        </div>
      </section>

      <section aria-labelledby="scroll-preview-heading" className="space-y-4">
        <div>
          <h2
            id="scroll-preview-heading"
            className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
          >
            4. Sticky Toolbars &amp; CSS-Styled Native Scroll Surfaces
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Native browser scrolling styled with <code className="font-mono text-xs">.sb-scroll-surface</code>, bounded within clear regions so wide tables never cause document-level horizontal overflow.
          </p>
        </div>

        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
          <StickyBar ariaLabel="Comparison table toolbar" className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--color-text)]">
              Overlay Z-Index &amp; Keyboard Matrix
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">
              Scroll horizontally on narrow screens
            </span>
          </StickyBar>

          <div className="p-4">
            <ScrollArea
              orientation="horizontal"
              label="Overlay z-index and keyboard matrix"
              className="border-0"
            >
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    <th className="px-3 py-2.5">Primitive</th>
                    <th className="px-3 py-2.5">Z-Index Token</th>
                    <th className="px-3 py-2.5">Focus Rule</th>
                    <th className="px-3 py-2.5">Responsive Behavior</th>
                    <th className="px-3 py-2.5">Keyboard Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-divider)]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.surface}>
                      <td className="px-3 py-3 font-medium text-[var(--color-text)]">
                        {row.surface}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[var(--color-brand-primary-ink)]">
                        {row.layer}
                      </td>
                      <td className="px-3 py-3 text-[var(--color-text-muted)]">{row.focus}</td>
                      <td className="px-3 py-3 text-[var(--color-text-muted)]">{row.mobile}</td>
                      <td className="px-3 py-3 text-[var(--color-text-muted)]">{row.keyboard}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          </div>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Confirm Study Plan Archive"
        description="Modal dialogs trap focus, prevent background scrolling, and restore focus on close."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                pushToast({
                  variant: 'info',
                  title: 'Modal confirmed',
                  description: 'Focus returned to the modal trigger.',
                });
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="leading-6 text-[var(--color-text-muted)]">
          Press Tab or Shift+Tab to verify focus cycles within this dialog, or press Escape to dismiss it.
        </p>
      </Modal>

      <Drawer
        open={sideDrawerOpen}
        onClose={() => setSideDrawerOpen(false)}
        side="right"
        title="Inspector Side Drawer"
        description="Slides from the right edge across viewports."
        footer={
          <Button variant="primary" onClick={() => setSideDrawerOpen(false)}>
            Done
          </Button>
        }
      >
        <p className="leading-6 text-[var(--color-text-muted)]">
          Use this side drawer for secondary context, syllabus outlines, or filter panels without losing page scroll context.
        </p>
      </Drawer>

      <Drawer
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        side="right"
        bottomSheetOnMobile
        title="Mobile Bottom Sheet / Desktop Drawer"
        description="Anchors to the bottom edge on phones (<640px) and transitions to a side drawer on larger screens."
        footer={
          <Button variant="primary" onClick={() => setSheetOpen(false)}>
            Close Sheet
          </Button>
        }
      >
        <p className="leading-6 text-[var(--color-text-muted)]">
          Safe-area bottom spacing (<code className="font-mono text-xs">.sb-safe-bottom</code>) ensures controls stay clear of mobile home indicators.
        </p>
      </Drawer>
    </div>
  );
}
