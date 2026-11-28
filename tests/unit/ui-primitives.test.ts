import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import {
  Button,
  Checkbox,
  Collapsible,
  Drawer,
  Input,
  Modal,
  RadioGroup,
  ScrollArea,
  Select,
  StickyBar,
  Switch,
  Tabs,
  Textarea,
  getFocusTrapTarget,
  getNextRovingIndex,
} from '@/components/ui';

describe('a11y helpers', () => {
  it('computes roving indices with wrap-around for horizontal and vertical lists', () => {
    expect(getNextRovingIndex(0, 'ArrowLeft', 3, 'horizontal')).toBe(2);
    expect(getNextRovingIndex(2, 'ArrowRight', 3, 'horizontal')).toBe(0);
    expect(getNextRovingIndex(1, 'Home', 4, 'horizontal')).toBe(0);
    expect(getNextRovingIndex(1, 'End', 4, 'horizontal')).toBe(3);

    expect(getNextRovingIndex(0, 'ArrowUp', 3, 'vertical')).toBe(2);
    expect(getNextRovingIndex(2, 'ArrowDown', 3, 'vertical')).toBe(0);
    expect(getNextRovingIndex(0, 'Enter', 3, 'vertical')).toBeNull();
    expect(getNextRovingIndex(0, 'ArrowRight', 0, 'horizontal')).toBeNull();
  });

  it('computes focus trap wrap targets at boundaries', () => {
    expect(getFocusTrapTarget(3, 0, true)).toBe(2);
    expect(getFocusTrapTarget(3, 1, true)).toBeNull();
    expect(getFocusTrapTarget(3, 2, false)).toBe(0);
    expect(getFocusTrapTarget(3, 1, false)).toBeNull();
    expect(getFocusTrapTarget(0, 0, false)).toBeNull();
  });
});

describe('Button', () => {
  it('defaults to type="button" and disables cleanly during loading', () => {
    const idleHtml = renderToStaticMarkup(
      createElement(Button, { variant: 'primary' }, 'Save'),
    );
    expect(idleHtml).toContain('type="button"');
    expect(idleHtml).toContain('min-h-11');
    expect(idleHtml).not.toContain('disabled=""');

    const loadingHtml = renderToStaticMarkup(
      createElement(
        Button,
        { variant: 'primary', isLoading: true, loadingLabel: 'Saving...' },
        'Save',
      ),
    );
    expect(loadingHtml).toContain('disabled=""');
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('Saving...');
  });
});

describe('FormControls', () => {
  it('links Input, Textarea, and Select labels, hints, and inline errors via ARIA', () => {
    const inputHtml = renderToStaticMarkup(
      createElement(Input, {
        id: 'goal-title',
        label: 'Study goal',
        hint: 'Shown on schedule',
        error: 'Title is required',
      }),
    );
    expect(inputHtml).toContain('for="goal-title"');
    expect(inputHtml).toContain('id="goal-title"');
    expect(inputHtml).toContain('aria-invalid="true"');
    expect(inputHtml).toContain('aria-describedby="goal-title-hint goal-title-error"');
    expect(inputHtml).toContain('role="alert"');
    expect(inputHtml).toContain('Title is required');

    const textareaHtml = renderToStaticMarkup(
      createElement(Textarea, {
        id: 'goal-notes',
        label: 'Notes',
        error: 'Too short',
      }),
    );
    expect(textareaHtml).toContain('for="goal-notes"');
    expect(textareaHtml).toContain('aria-invalid="true"');
    expect(textareaHtml).toContain('Too short');

    const selectHtml = renderToStaticMarkup(
      createElement(Select, {
        id: 'track-select',
        label: 'Track',
        options: [
          { value: 'stem', label: 'STEM' },
          { value: 'arts', label: 'Arts' },
        ],
      }),
    );
    expect(selectHtml).toContain('for="track-select"');
    expect(selectHtml).toContain('<option value="stem">STEM</option>');
  });

  it('renders Checkbox, RadioGroup, and Switch with accessible semantics and 44px targets', () => {
    const checkboxHtml = renderToStaticMarkup(
      createElement(Checkbox, {
        id: 'agree-check',
        label: 'Export without AI credits',
        defaultChecked: true,
      }),
    );
    expect(checkboxHtml).toContain('type="checkbox"');
    expect(checkboxHtml).toContain('min-h-11');

    const radioHtml = renderToStaticMarkup(
      createElement(RadioGroup, {
        legend: 'Cadence',
        name: 'cadence',
        value: 'deep',
        onChange: () => {},
        options: [
          { value: 'spaced', label: 'Spaced' },
          { value: 'deep', label: 'Deep' },
        ],
      }),
    );
    expect(radioHtml).toContain('<fieldset');
    expect(radioHtml).toContain('<legend');
    expect(radioHtml).toContain('type="radio"');
    expect(radioHtml).toContain('checked=""');

    const switchHtml = renderToStaticMarkup(
      createElement(Switch, {
        id: 'reminders-switch',
        label: 'Reminders',
        checked: true,
        onCheckedChange: () => {},
      }),
    );
    expect(switchHtml).toContain('role="switch"');
    expect(switchHtml).toContain('aria-checked="true"');
    expect(switchHtml).toContain('On');
  });
});

describe('Tabs & Collapsible', () => {
  it('renders WAI-ARIA tablist, roving tabIndex, and hidden inactive panels', () => {
    const html = renderToStaticMarkup(
      createElement(Tabs, {
        ariaLabel: 'Study sections',
        defaultValue: 'plan',
        items: [
          { id: 'plan', label: 'Plan', content: 'Plan details' },
          { id: 'notes', label: 'Notes', content: 'Notes details' },
        ],
      }),
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Study sections"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-selected="false"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('hidden=""');
  });

  it('renders Collapsible trigger with aria-expanded and aria-controls', () => {
    const html = renderToStaticMarkup(
      createElement(
        Collapsible,
        { id: 'details', title: 'Details', defaultOpen: false },
        'Panel body',
      ),
    );
    expect(html).toContain('id="details-trigger"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="details-panel"');
    expect(html).toContain('id="details-panel"');
    expect(html).toContain('hidden=""');
  });
});

describe('Modal & Drawer', () => {
  it('does not render dialog markup when closed and includes aria-modal when open', () => {
    expect(
      renderToStaticMarkup(
        createElement(Modal, { open: false, onClose: () => {}, title: 'Confirm' }, 'Body'),
      ),
    ).toBe('');

    const openModalHtml = renderToStaticMarkup(
      createElement(
        Modal,
        { open: true, onClose: () => {}, title: 'Confirm', description: 'Details' },
        'Body',
      ),
    );
    expect(openModalHtml).toContain('role="dialog"');
    expect(openModalHtml).toContain('aria-modal="true"');
    expect(openModalHtml).toContain('z-[var(--z-modal)]');
    expect(openModalHtml).toContain('aria-label="Close dialog"');

    const sheetHtml = renderToStaticMarkup(
      createElement(
        Drawer,
        {
          open: true,
          onClose: () => {},
          title: 'Filters',
          bottomSheetOnMobile: true,
        },
        'Sheet body',
      ),
    );
    expect(sheetHtml).toContain('role="dialog"');
    expect(sheetHtml).toContain('aria-modal="true"');
    expect(sheetHtml).toContain('z-[var(--z-drawer)]');
    expect(sheetHtml).toContain('rounded-t-2xl');
    expect(sheetHtml).toContain('sb-safe-bottom');
  });
});

describe('ScrollArea, StickyBar & AppShell', () => {
  it('renders ScrollArea and StickyBar with native scroll and sticky header offsets', () => {
    const scrollHtml = renderToStaticMarkup(
      createElement(
        ScrollArea,
        { orientation: 'horizontal', label: 'Comparison table' },
        'Table content',
      ),
    );
    expect(scrollHtml).toContain('role="region"');
    expect(scrollHtml).toContain('aria-label="Comparison table"');
    expect(scrollHtml).toContain('tabindex="0"');
    expect(scrollHtml).toContain('sb-scroll-surface');
    expect(scrollHtml).toContain('overflow-x-auto');

    const stickyHtml = renderToStaticMarkup(
      createElement(StickyBar, { position: 'top' }, 'Toolbar'),
    );
    expect(stickyHtml).toContain('sticky');
    expect(stickyHtml).toContain('top-[var(--header-height)]');
    expect(stickyHtml).toContain('z-[var(--z-sticky)]');
  });

  it('renders AppShell with skip link, navigation drawer trigger, active marker, and main landmark', () => {
    const html = renderToStaticMarkup(
      createElement(
        AppShell,
        {
          contextLabel: 'Learner',
          navItems: [
            { href: '/app', label: 'Dashboard', active: true },
            { href: '/theme', label: 'Theme Studio' },
          ],
        },
        'Workspace content',
      ),
    );

    expect(html).toContain('sb-skip-link');
    expect(html).toContain('href="#main-content"');
    expect(html).toContain('aria-label="Open navigation menu"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('<main id="main-content"');
  });
});
