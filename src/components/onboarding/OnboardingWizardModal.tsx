'use client';

import Link from 'next/link';
import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { ArrowLeft, ArrowRight, Check, Lock, Sparkles } from 'lucide-react';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { cn } from '@/lib/cn';
import { useOptionalOnboarding } from './onboarding-context';
import {
  ONBOARDING_GOAL_OPTIONS,
  getRecommendedGoalForRoles,
  getStarterTracksForGoal,
} from './onboarding-store';
import type { OnboardingGoalId, TourId } from './types';

export interface OnboardingWizardModalProps {
  readonly open?: boolean;
  readonly onClose?: () => void;
  readonly roles?: readonly string[];
  readonly initialGoal?: OnboardingGoalId;
  readonly activeTourLabel?: string;
  readonly activeTourStepCount?: number;
  readonly activeTourId?: TourId;
  readonly hasActiveRouteTour?: boolean;
  readonly onComplete?: (goal: OnboardingGoalId) => void;
  readonly onStartTour?: (goal: OnboardingGoalId) => void;
}

const WIZARD_STEP_TITLES = [
  'Role & Primary Goal',
  'Starter Workspace Paths',
  'Shortcuts & Guided Tour',
] as const;

function OnboardingWizardBody({
  recommendedGoal,
  startingGoal,
  activeTourLabel,
  activeTourStepCount,
  hasActiveRouteTour,
  focusTargetRef,
  onClose,
  onComplete,
  onStartTour,
}: {
  readonly recommendedGoal: OnboardingGoalId;
  readonly startingGoal: OnboardingGoalId;
  readonly activeTourLabel: string;
  readonly activeTourStepCount: number;
  readonly hasActiveRouteTour: boolean;
  readonly focusTargetRef?: RefObject<HTMLDivElement | null>;
  readonly onClose: () => void;
  readonly onComplete: (goal: OnboardingGoalId) => void;
  readonly onStartTour: (goal: OnboardingGoalId) => void;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedGoal, setSelectedGoal] =
    useState<OnboardingGoalId>(startingGoal);

  const starterTracks = getStarterTracksForGoal(selectedGoal);
  const selectedGoalOption =
    ONBOARDING_GOAL_OPTIONS.find((item) => item.id === selectedGoal) ??
    ONBOARDING_GOAL_OPTIONS[0];
  const selectedGoalTitle = selectedGoalOption?.title ?? 'Competitive Exam Prep';
  const progressPercent = Math.round(((step + 1) / 3) * 100);

  function handleGoalKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const nextIdx = getNextRovingIndex(
      index,
      event.key,
      ONBOARDING_GOAL_OPTIONS.length,
      'vertical',
    );
    if (nextIdx !== null) {
      event.preventDefault();
      const nextOption = ONBOARDING_GOAL_OPTIONS[nextIdx];
      if (nextOption) {
        setSelectedGoal(nextOption.id);
      }
    }
  }

  return (
    <div ref={focusTargetRef} tabIndex={-1} className="space-y-5 focus:outline-none">
      {/* Step Progress Header */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--color-brand-primary-ink)]">
            Step {step + 1} of 3 · {WIZARD_STEP_TITLES[step]}
          </span>
          <span className="font-mono tabular-nums text-[var(--color-text-muted)]">
            ~60s guided setup
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Onboarding setup step progress"
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={step + 1}
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
        >
          <div
            className="h-full rounded-full bg-[var(--color-brand-primary)] transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <ol className="grid grid-cols-3 gap-2 pt-1 text-xs">
          {WIZARD_STEP_TITLES.map((label, idx) => {
            const isCurrent = idx === step;
            const isDone = idx < step;
            return (
              <li
                key={label}
                className={cn(
                  'flex items-center gap-1.5 truncate rounded-[var(--radius-sm)] border px-2 py-1',
                  isCurrent
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] font-semibold text-[var(--color-brand-primary-ink)]'
                    : isDone
                      ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] font-medium text-[var(--color-success-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
                )}
              >
                <span className="font-mono">{idx + 1}.</span>
                <span className="truncate">{label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Step 1: Role & Goal Selection */}
      {step === 0 ? (
        <div className="space-y-3">
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            One Study Buddy account supports every role concurrently. Pick your
            primary focus today—your recommended path is pre-highlighted, and
            switching never hides other authorized tools.
          </p>

          <div
            role="radiogroup"
            aria-label="Primary learning or teaching goal"
            className="grid gap-2.5"
          >
            {ONBOARDING_GOAL_OPTIONS.map((option, index) => {
              const isSelected = option.id === selectedGoal;
              const isRecommended = option.id === recommendedGoal;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedGoal(option.id)}
                  onKeyDown={(event) => handleGoalKeyDown(event, index)}
                  className={cn(
                    'flex min-h-11 w-full items-start justify-between gap-3 rounded-[var(--radius-md)] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                    isSelected
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]',
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border',
                        isSelected
                          ? 'border-[var(--color-brand-primary)] bg-[var(--color-surface)] text-[var(--color-brand-primary-ink)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
                      )}
                    >
                      <WorkspaceIcon id={option.iconId} size={18} />
                    </span>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--color-text)]">
                          {option.title}
                        </span>
                        {isRecommended ? (
                          <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-brand-secondary-ink)]">
                            Recommended
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                        {option.description}
                      </p>
                      <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                        {option.audienceHint}
                      </p>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                      isSelected
                        ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-transparent',
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Step 2: 60-Second Starter Paths */}
      {step === 1 ? (
        <div className="space-y-3">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2.5 text-xs text-[var(--color-text-muted)]">
            Showing starter tracks for{' '}
            <strong className="font-semibold text-[var(--color-text)]">
              {selectedGoalTitle}
            </strong>
            . Pick any destination below to launch straight in, or continue to
            step 3 for shortcuts and guided tours.
          </div>

          <div className="grid gap-3">
            {starterTracks.map((track) => (
              <Link
                key={track.id}
                href={track.href}
                onClick={() => onComplete(selectedGoal)}
                className="group flex min-h-11 items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
                    <WorkspaceIcon id={track.iconId} size={18} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text)]">
                        {track.title}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                        {track.routeLabel}
                      </span>
                      {track.badge ? (
                        <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-brand-secondary-ink)]">
                          {track.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                      {track.description}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="mt-1 h-4 w-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-text)] motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Step 3: Workspace Shortcuts & Guided Tour */}
      {step === 2 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <WorkspaceIcon
                  id="search"
                  size={16}
                  className="text-[var(--color-brand-primary-ink)]"
                />
                <span>Cmd / Ctrl + K</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--color-text-muted)]">
                Jump directly to any workspace, toggle Light/Dark mode, or launch
                guided walkthroughs from anywhere.
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <Lock
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>Personal Ownership</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--color-text-muted)]">
                Your goals, notes, bookmarks, and schedules stay yours—even if
                you switch or leave an institution.
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <WorkspaceIcon
                  id="help"
                  size={16}
                  className="text-[var(--color-brand-accent-ink)]"
                />
                <span>On-Demand Guide</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--color-text-muted)]">
                Open the Guide menu in the top bar anytime to replay this wizard
                or take a spotlight tour on key pages.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)]/40 bg-[var(--color-brand-primary-subtle)] p-4">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {hasActiveRouteTour
                  ? `Ready for ${activeTourLabel}`
                  : 'Ready for the Today Hub Tour'}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                Take a {activeTourStepCount}-step interactive spotlight walkthrough
                right on the workspace, or jump straight in.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => onStartTour(selectedGoal)}
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Start Interactive Guided Tour</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onComplete(selectedGoal)}
              >
                <span>Enter Workspace</span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Step Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-4">
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Skip for now
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {step > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setStep((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : prev))}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Back</span>
            </Button>
          ) : null}

          {step < 2 ? (
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setStep((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev))}
            >
              <span>Next step</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onComplete(selectedGoal)}
            >
              Finish Setup
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function OnboardingWizardModal(props: OnboardingWizardModalProps) {
  const {
    open: openProp,
    onClose: onCloseProp,
    roles: rolesProp,
    initialGoal,
    activeTourLabel: activeTourLabelProp,
    activeTourStepCount: activeTourStepCountProp,
    hasActiveRouteTour: hasActiveRouteTourProp,
    onComplete: onCompleteProp,
    onStartTour: onStartTourProp,
  } = props;
  const ctx = useOptionalOnboarding();
  const bodyFocusRef = useRef<HTMLDivElement | null>(null);

  const open = openProp ?? ctx?.isWizardOpen ?? false;
  const roles = rolesProp ?? ctx?.roles ?? [];
  const recommendedGoal = getRecommendedGoalForRoles(roles);
  const startingGoal =
    initialGoal ?? ctx?.state.selectedGoal ?? recommendedGoal;
  const activeTourLabel =
    activeTourLabelProp ?? ctx?.routeTour?.title ?? 'Today Hub Tour';
  const activeTourStepCount =
    activeTourStepCountProp ?? ctx?.routeTour?.steps.length ?? 5;
  const hasActiveRouteTour =
    hasActiveRouteTourProp ?? Boolean(ctx?.routeTour);

  const handleClose = onCloseProp ?? ctx?.closeWizard ?? (() => {});
  const handleComplete =
    onCompleteProp ??
    ((goal: OnboardingGoalId) => {
      ctx?.completeWizard(goal);
    });
  const handleStartTour =
    onStartTourProp ??
    ((goal: OnboardingGoalId) => {
      ctx?.completeWizard(goal);
      ctx?.startTour(ctx.routeTour?.id ?? 'today_hub');
    });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      initialFocusRef={bodyFocusRef}
      title="Welcome to Study Buddy — 60-Second Setup"
      description="Tailor your starting view by role while keeping every workspace independent, private by default, and accessible anytime."
      className="[@media(max-height:520px)]:max-h-[calc(100dvh-1rem)]"
    >
      {open ? (
        <OnboardingWizardBody
          key={`${recommendedGoal}-${startingGoal}`}
          recommendedGoal={recommendedGoal}
          startingGoal={startingGoal}
          activeTourLabel={activeTourLabel}
          activeTourStepCount={activeTourStepCount}
          hasActiveRouteTour={hasActiveRouteTour}
          focusTargetRef={bodyFocusRef}
          onClose={handleClose}
          onComplete={handleComplete}
          onStartTour={handleStartTour}
        />
      ) : null}
    </Modal>
  );
}
