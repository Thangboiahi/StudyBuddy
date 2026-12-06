'use client';

import { createContext, useContext } from 'react';
import type {
  OnboardingGoalId,
  OnboardingStorageState,
  TourDefinition,
  TourId,
} from './types';

export interface OnboardingContextValue {
  readonly hydrated: boolean;
  readonly state: OnboardingStorageState;
  readonly roles: readonly string[];
  readonly recommendedGoal: OnboardingGoalId;
  readonly routeTour: TourDefinition | null;
  readonly isWizardOpen: boolean;
  readonly openWizard: () => void;
  readonly closeWizard: () => void;
  readonly completeWizard: (goal: OnboardingGoalId) => void;
  readonly dismissBanner: () => void;
  readonly activeTour: TourDefinition | null;
  readonly activeStepIndex: number;
  readonly startTour: (tourId?: TourId) => void;
  readonly queueTourForNavigation: (tourId: TourId) => void;
  readonly nextStep: () => void;
  readonly prevStep: () => void;
  readonly stopTour: (markComplete?: boolean) => void;
  readonly resetOnboarding: () => void;
}

export const OnboardingContext = createContext<OnboardingContextValue | null>(
  null,
);

export function useOptionalOnboarding(): OnboardingContextValue | null {
  return useContext(OnboardingContext);
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
