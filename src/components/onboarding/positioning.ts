import type { TourStepPlacement } from './types';

export interface SpotlightRect {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

export interface ComputedPopoverPosition {
  readonly mode: 'anchored' | 'center';
  readonly placement: TourStepPlacement;
  readonly top: number;
  readonly left: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
}

const VIEWPORT_PADDING = 12;
const TARGET_GAP = 14;
const NARROW_MOBILE_BREAKPOINT = 640;
const SHORT_LANDSCAPE_HEIGHT = 520;

function clamp(value: number, min: number, max: number): number {
  if (max <= min) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function doesPlacementFit(
  placement: Exclude<TourStepPlacement, 'center'>,
  targetRect: SpotlightRect,
  popoverWidth: number,
  popoverHeight: number,
  viewport: ViewportSize,
): boolean {
  switch (placement) {
    case 'bottom':
      return (
        targetRect.top + targetRect.height + TARGET_GAP + popoverHeight <=
        viewport.height - VIEWPORT_PADDING
      );
    case 'top':
      return targetRect.top - TARGET_GAP - popoverHeight >= VIEWPORT_PADDING;
    case 'right':
      return (
        targetRect.left + targetRect.width + TARGET_GAP + popoverWidth <=
        viewport.width - VIEWPORT_PADDING
      );
    case 'left':
      return targetRect.left - TARGET_GAP - popoverWidth >= VIEWPORT_PADDING;
  }
}

function getPlacementCoords(
  placement: Exclude<TourStepPlacement, 'center'>,
  targetRect: SpotlightRect,
  popoverWidth: number,
  popoverHeight: number,
): { readonly top: number; readonly left: number } {
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  switch (placement) {
    case 'bottom':
      return {
        top: targetRect.top + targetRect.height + TARGET_GAP,
        left: targetCenterX - popoverWidth / 2,
      };
    case 'top':
      return {
        top: targetRect.top - TARGET_GAP - popoverHeight,
        left: targetCenterX - popoverWidth / 2,
      };
    case 'right':
      return {
        top: targetCenterY - popoverHeight / 2,
        left: targetRect.left + targetRect.width + TARGET_GAP,
      };
    case 'left':
      return {
        top: targetCenterY - popoverHeight / 2,
        left: targetRect.left - TARGET_GAP - popoverWidth,
      };
  }
}

export function computeSpotlightPopoverPosition({
  targetRect,
  popoverSize,
  viewport,
  preferredPlacement = 'bottom',
}: {
  readonly targetRect: SpotlightRect | null;
  readonly popoverSize: { readonly width: number; readonly height: number };
  readonly viewport: ViewportSize;
  readonly preferredPlacement?: TourStepPlacement;
}): ComputedPopoverPosition {
  const maxWidth = Math.max(240, Math.min(384, viewport.width - VIEWPORT_PADDING * 2));
  const maxHeight = Math.max(180, viewport.height - VIEWPORT_PADDING * 2);
  const clampedWidth = Math.min(popoverSize.width || maxWidth, maxWidth);
  const clampedHeight = Math.min(popoverSize.height || 240, maxHeight);

  const shouldCenter =
    !targetRect ||
    preferredPlacement === 'center' ||
    viewport.width < NARROW_MOBILE_BREAKPOINT ||
    viewport.height <= SHORT_LANDSCAPE_HEIGHT;

  if (shouldCenter || !targetRect) {
    return {
      mode: 'center',
      placement: 'center',
      top: clamp(
        Math.round((viewport.height - clampedHeight) / 2),
        VIEWPORT_PADDING,
        viewport.height - clampedHeight - VIEWPORT_PADDING,
      ),
      left: clamp(
        Math.round((viewport.width - clampedWidth) / 2),
        VIEWPORT_PADDING,
        viewport.width - clampedWidth - VIEWPORT_PADDING,
      ),
      maxWidth,
      maxHeight,
    };
  }

  const basePreferred: Exclude<TourStepPlacement, 'center'> = preferredPlacement;

  const fallbackOrder: readonly Exclude<TourStepPlacement, 'center'>[] = [
    basePreferred,
    'bottom',
    'top',
    'right',
    'left',
  ];
  const orderedPlacements = Array.from(new Set(fallbackOrder));

  const chosenPlacement: Exclude<TourStepPlacement, 'center'> =
    orderedPlacements.find((candidate) =>
      doesPlacementFit(candidate, targetRect, clampedWidth, clampedHeight, viewport),
    ) ?? basePreferred;

  const rawCoords = getPlacementCoords(
    chosenPlacement,
    targetRect,
    clampedWidth,
    clampedHeight,
  );

  return {
    mode: 'anchored',
    placement: chosenPlacement,
    top: clamp(
      Math.round(rawCoords.top),
      VIEWPORT_PADDING,
      viewport.height - clampedHeight - VIEWPORT_PADDING,
    ),
    left: clamp(
      Math.round(rawCoords.left),
      VIEWPORT_PADDING,
      viewport.width - clampedWidth - VIEWPORT_PADDING,
    ),
    maxWidth,
    maxHeight,
  };
}
