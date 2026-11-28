export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export type RovingOrientation = 'horizontal' | 'vertical';

export function getNextRovingIndex(
  currentIndex: number,
  key: string,
  count: number,
  orientation: RovingOrientation = 'horizontal',
): number | null {
  if (count <= 0) {
    return null;
  }

  const normalizedCurrent =
    currentIndex >= 0 && currentIndex < count ? currentIndex : 0;

  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }

  if (orientation === 'horizontal') {
    if (key === 'ArrowRight') {
      return (normalizedCurrent + 1) % count;
    }
    if (key === 'ArrowLeft') {
      return (normalizedCurrent - 1 + count) % count;
    }
  }

  if (orientation === 'vertical') {
    if (key === 'ArrowDown') {
      return (normalizedCurrent + 1) % count;
    }
    if (key === 'ArrowUp') {
      return (normalizedCurrent - 1 + count) % count;
    }
  }

  return null;
}

export function getFocusTrapTarget(
  focusableCount: number,
  activeIndex: number,
  shiftKey: boolean,
): number | null {
  if (focusableCount <= 0) {
    return null;
  }

  if (shiftKey) {
    if (activeIndex <= 0) {
      return focusableCount - 1;
    }
    return null;
  }

  if (activeIndex < 0 || activeIndex >= focusableCount - 1) {
    return 0;
  }

  return null;
}

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) {
    return [];
  }
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-hidden') !== 'true' &&
      !element.closest('[hidden]'),
  );
}
