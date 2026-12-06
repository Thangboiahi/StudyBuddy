export {
  OnboardingProvider,
  type OnboardingProviderProps,
} from './OnboardingProvider';
export {
  useOnboarding,
  useOptionalOnboarding,
  type OnboardingContextValue,
} from './onboarding-context';
export {
  OnboardingWizardModal,
  type OnboardingWizardModalProps,
} from './OnboardingWizardModal';
export {
  SpotlightTour,
  type SpotlightTourProps,
} from './SpotlightTour';
export { OnboardingGuideMenu } from './OnboardingGuideMenu';
export {
  DEFAULT_ONBOARDING_STATE,
  ONBOARDING_GOAL_OPTIONS,
  buildOnboardingStorageKey,
  clearOnboardingState,
  getAllTours,
  getRecommendedGoalForRoles,
  getStarterTracksForGoal,
  getTourById,
  getTourForPathname,
  loadOnboardingState,
  normalizeOnboardingUserKey,
  saveOnboardingState,
} from './onboarding-store';
export {
  computeSpotlightPopoverPosition,
  type ComputedPopoverPosition,
  type SpotlightRect,
  type ViewportSize,
} from './positioning';
export type {
  OnboardingGoalId,
  OnboardingGoalOption,
  OnboardingStarterTrack,
  OnboardingStorageState,
  TourDefinition,
  TourId,
  TourStep,
  TourStepPlacement,
} from './types';
