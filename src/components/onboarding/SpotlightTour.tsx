'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getFocusableElements, getFocusTrapTarget } from '@/components/ui/a11y';
import { useOptionalOnboarding } from './onboarding-context';
import {
  computeSpotlightPopoverPosition,
  type SpotlightRect,
  type ViewportSize,
} from './positioning';
import type { TourDefinition } from './types';

export interface SpotlightTourProps {
  readonly tour?: TourDefinition | null;
  readonly stepIndex?: number;
  readonly onNext?: () => void;
  readonly onPrev?: () => void;
  readonly onClose?: (markComplete?: boolean) => void;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined' || !selector) {
    return null;
  }
  const matches = document.querySelectorAll<HTMLElement>(selector);
  for (const el of Array.from(matches)) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function SpotlightTour(props: SpotlightTourProps) {
  const {
    tour: tourProp,
    stepIndex: stepIndexProp,
    onNext: onNextProp,
    onPrev: onPrevProp,
    onClose: onCloseProp,
  } = props;
  const ctx = useOptionalOnboarding();

  const activeTour = tourProp !== undefined ? tourProp : (ctx?.activeTour ?? null);
  const rawStepIndex =
    stepIndexProp !== undefined ? stepIndexProp : (ctx?.activeStepIndex ?? 0);

  const onNext = useCallback(() => {
    if (onNextProp) {
      onNextProp();
    } else {
      ctx?.nextStep();
    }
  }, [onNextProp, ctx]);

  const onPrev = useCallback(() => {
    if (onPrevProp) {
      onPrevProp();
    } else {
      ctx?.prevStep();
    }
  }, [onPrevProp, ctx]);

  const onClose = useCallback(
    (markComplete?: boolean) => {
      if (onCloseProp) {
        onCloseProp(markComplete);
      } else {
        ctx?.stopTour(markComplete);
      }
    },
    [onCloseProp, ctx],
  );

  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>({
    width: 1280,
    height: 800,
  });
  const [popoverSize, setPopoverSize] = useState<{
    readonly width: number;
    readonly height: number;
  }>({ width: 384, height: 270 });

  const totalSteps = activeTour?.steps.length ?? 0;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(Math.max(0, rawStepIndex), totalSteps - 1) : 0;
  const currentStep =
    activeTour && totalSteps > 0 ? activeTour.steps[clampedStepIndex] : null;
  const isLastStep = clampedStepIndex >= totalSteps - 1;

  const measureGeometry = useCallback(() => {
    if (typeof window === 'undefined' || !currentStep) {
      return;
    }

    const nextViewport: ViewportSize = {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    setViewport(nextViewport);

    const target = findVisibleTarget(currentStep.targetSelector);
    if (!target) {
      setTargetRect(null);
    } else {
      const rect = target.getBoundingClientRect();
      const pad = 6;
      const top = Math.max(4, Math.round(rect.top - pad));
      const left = Math.max(4, Math.round(rect.left - pad));
      const right = Math.min(nextViewport.width - 4, Math.round(rect.right + pad));
      const bottom = Math.min(
        nextViewport.height - 4,
        Math.round(rect.bottom + pad),
      );
      if (right > left && bottom > top) {
        setTargetRect({
          top,
          left,
          width: right - left,
          height: bottom - top,
        });
      } else {
        setTargetRect(null);
      }
    }

    if (dialogRef.current) {
      const box = dialogRef.current.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setPopoverSize({
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
      }
    }
  }, [currentStep]);

  // Scroll target into view when step changes
  useEffect(() => {
    if (!activeTour || !currentStep || typeof window === 'undefined') {
      return;
    }

    const target = findVisibleTarget(currentStep.targetSelector);
    if (target && typeof target.scrollIntoView === 'function') {
      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      measureGeometry();
      raf2 = window.requestAnimationFrame(measureGeometry);
    });

    const timer = window.setTimeout(measureGeometry, 220);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [activeTour, currentStep, measureGeometry]);

  // Keep geometry synced on resize / scroll
  useEffect(() => {
    if (!activeTour || typeof window === 'undefined') {
      return;
    }

    let frame = 0;
    const scheduleMeasure = () => {
      if (frame) {
        return;
      }
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measureGeometry();
      });
    };

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, {
      passive: true,
      capture: true,
    });

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [activeTour, measureGeometry]);

  // Focus restoration & keyboard navigation (ArrowRight / ArrowLeft / Escape / Tab trap)
  useEffect(() => {
    if (!activeTour || typeof document === 'undefined') {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusables = getFocusableElements(dialogRef.current);
    const initialTarget = focusables[0] ?? dialogRef.current;
    initialTarget?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose(false);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onPrev();
        return;
      }

      if (event.key === 'Tab') {
        const currentFocusables = getFocusableElements(dialogRef.current);
        if (currentFocusables.length === 0) {
          event.preventDefault();
          dialogRef.current?.focus();
          return;
        }
        const activeIndex = currentFocusables.indexOf(
          document.activeElement as HTMLElement,
        );
        const targetIndex = getFocusTrapTarget(
          currentFocusables.length,
          activeIndex,
          event.shiftKey,
        );
        if (targetIndex !== null) {
          event.preventDefault();
          currentFocusables[targetIndex]?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const restoreTarget = previousFocusRef.current;
      if (restoreTarget && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [activeTour, onClose, onNext, onPrev]);

  if (!activeTour || !currentStep) {
    return null;
  }

  const computedPos = computeSpotlightPopoverPosition({
    targetRect,
    popoverSize,
    viewport,
    preferredPlacement: currentStep.placement ?? 'bottom',
  });
  const progressPercent = Math.round(((clampedStepIndex + 1) / totalSteps) * 100);

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)]"
      role="presentation"
      data-testid="spotlight-tour-overlay"
    >
      {/* Clickable backdrop layer */}
      <div
        aria-hidden="true"
        onClick={() => onClose(false)}
        className={
          targetRect
            ? 'fixed inset-0 bg-transparent'
            : 'fixed inset-0 bg-[var(--sb-spotlight-scrim)]'
        }
      />

      {/* Spotlight highlight frame */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="sb-spotlight-ring pointer-events-none fixed rounded-[var(--radius-md)]"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
          }}
        />
      ) : null}

      {/* Floating Tour Popover Card */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Guided product tour"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className="sb-overlay-panel sb-scroll-surface fixed z-10 flex w-full flex-col overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] p-4 text-[var(--color-text)] shadow-[var(--shadow-overlay)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] sm:p-5"
        style={{
          top: `${computedPos.top}px`,
          left: `${computedPos.left}px`,
          maxWidth: `${computedPos.maxWidth}px`,
          maxHeight: `${computedPos.maxHeight}px`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-semibold text-[var(--color-brand-primary-ink)]">
              {activeTour.title} · Step {clampedStepIndex + 1} of {totalSteps}
            </p>
            <h2
              id={titleId}
              className="text-base font-semibold leading-snug text-[var(--color-text)]"
            >
              {currentStep.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="Close guided tour"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="progressbar"
          aria-label="Tour step progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={clampedStepIndex + 1}
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
        >
          <div
            className="h-full rounded-full bg-[var(--color-brand-primary)] transition-[width] duration-150 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <p
          id={descId}
          className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]"
        >
          {currentStep.description}
        </p>

        {currentStep.tip ? (
          <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs leading-5 text-[var(--color-text-muted)]">
            {currentStep.tip}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={clampedStepIndex === 0}
              onClick={onPrev}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Back</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={onNext}
            >
              {isLastStep ? (
                <>
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Finish Tour</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
