'use client';

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { OnboardingContext } from './onboarding-context';
import {
  buildOnboardingStorageKey,
  clearOnboardingState,
  getOnboardingSnapshot,
  getRecommendedGoalForRoles,
  getServerOnboardingSnapshot,
  getTourById,
  getTourForPathname,
  saveOnboardingState,
  subscribeOnboardingKey,
} from './onboarding-store';
import { OnboardingWizardModal } from './OnboardingWizardModal';
import { SpotlightTour } from './SpotlightTour';
import type { OnboardingGoalId, TourId } from './types';

export interface OnboardingProviderProps {
  readonly userKey?: string | null;
  readonly roles?: readonly string[];
  readonly children?: ReactNode;
}

function emptySubscribe(): () => void {
  return () => {};
}

function OnboardingProviderSession({
  userKey,
  roles = [],
  children,
}: OnboardingProviderProps) {
  const pathname = usePathname() ?? '/app';
  const cleanPath = pathname.split('?')[0] ?? pathname;
  const normalizedRoles = useMemo(() => [...roles], [roles]);
  const recommendedGoal = useMemo(
    () => getRecommendedGoalForRoles(normalizedRoles),
    [normalizedRoles],
  );
  const routeTour = useMemo(() => getTourForPathname(cleanPath), [cleanPath]);

  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const state = useSyncExternalStore(
    subscribeOnboardingKey,
    () => getOnboardingSnapshot(userKey),
    getServerOnboardingSnapshot,
  );

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [activeTourId, setActiveTourId] = useState<TourId | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [pendingTourId, setPendingTourId] = useState<TourId | null>(null);

  const openWizard = useCallback(() => {
    setActiveTourId(null);
    setPendingTourId(null);
    setActiveStepIndex(0);
    setIsWizardOpen(true);
  }, []);

  const closeWizard = useCallback(() => {
    setIsWizardOpen(false);
  }, []);

  const completeWizard = useCallback(
    (goal: OnboardingGoalId) => {
      const current = getOnboardingSnapshot(userKey);
      saveOnboardingState(userKey, {
        ...current,
        completedWizard: true,
        dismissedBanner: true,
        selectedGoal: goal,
      });
      setIsWizardOpen(false);
    },
    [userKey],
  );

  const dismissBanner = useCallback(() => {
    const current = getOnboardingSnapshot(userKey);
    saveOnboardingState(userKey, {
      ...current,
      dismissedBanner: true,
    });
  }, [userKey]);

  const startTour = useCallback(
    (tourId?: TourId) => {
      const targetTour =
        (tourId ? getTourById(tourId) : null) ??
        routeTour ??
        getTourById('today_hub');
      if (!targetTour) {
        return;
      }
      setIsWizardOpen(false);
      setPendingTourId(null);
      setActiveTourId(targetTour.id);
      setActiveStepIndex(0);
    },
    [routeTour],
  );

  const queueTourForNavigation = useCallback((tourId: TourId) => {
    setIsWizardOpen(false);
    setActiveTourId(null);
    setActiveStepIndex(0);
    setPendingTourId(tourId);
  }, []);

  const activeTour = useMemo(() => {
    if (activeTourId) {
      return getTourById(activeTourId);
    }
    if (pendingTourId) {
      const candidate = getTourById(pendingTourId);
      if (candidate && candidate.matchPaths.includes(cleanPath)) {
        return candidate;
      }
    }
    return null;
  }, [activeTourId, pendingTourId, cleanPath]);

  const stopTour = useCallback(
    (markComplete = false) => {
      const resolvedId = activeTour?.id ?? activeTourId;
      if (markComplete && resolvedId) {
        const current = getOnboardingSnapshot(userKey);
        saveOnboardingState(userKey, {
          ...current,
          completedTours: {
            ...current.completedTours,
            [resolvedId]: true,
          },
        });
      }
      setActiveTourId(null);
      setPendingTourId(null);
      setActiveStepIndex(0);
    },
    [activeTour, activeTourId, userKey],
  );

  const nextStep = useCallback(() => {
    if (!activeTour) {
      return;
    }
    if (activeStepIndex >= activeTour.steps.length - 1) {
      stopTour(true);
      return;
    }
    setActiveTourId(activeTour.id);
    setPendingTourId(null);
    setActiveStepIndex((prev) => prev + 1);
  }, [activeTour, activeStepIndex, stopTour]);

  const prevStep = useCallback(() => {
    if (activeTour) {
      setActiveTourId(activeTour.id);
      setPendingTourId(null);
    }
    setActiveStepIndex((prev) => Math.max(0, prev - 1));
  }, [activeTour]);

  const resetOnboarding = useCallback(() => {
    clearOnboardingState(userKey);
    setActiveTourId(null);
    setPendingTourId(null);
    setActiveStepIndex(0);
  }, [userKey]);

  const value = useMemo(
    () => ({
      hydrated,
      state,
      roles: normalizedRoles,
      recommendedGoal,
      routeTour,
      isWizardOpen,
      openWizard,
      closeWizard,
      completeWizard,
      dismissBanner,
      activeTour,
      activeStepIndex,
      startTour,
      queueTourForNavigation,
      nextStep,
      prevStep,
      stopTour,
      resetOnboarding,
    }),
    [
      hydrated,
      state,
      normalizedRoles,
      recommendedGoal,
      routeTour,
      isWizardOpen,
      openWizard,
      closeWizard,
      completeWizard,
      dismissBanner,
      activeTour,
      activeStepIndex,
      startTour,
      queueTourForNavigation,
      nextStep,
      prevStep,
      stopTour,
      resetOnboarding,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      <OnboardingWizardModal />
      <SpotlightTour />
    </OnboardingContext.Provider>
  );
}

export function OnboardingProvider(props: OnboardingProviderProps) {
  const sessionStorageKey = buildOnboardingStorageKey(props.userKey);
  return (
    <OnboardingProviderSession
      key={sessionStorageKey}
      userKey={props.userKey}
      roles={props.roles}
    >
      {props.children}
    </OnboardingProviderSession>
  );
}
