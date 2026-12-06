import type { WorkspaceIconId } from '@/components/layout/WorkspaceIcons';

export type OnboardingGoalId =
  | 'competitive_exam'
  | 'school_mastery'
  | 'teaching_cohorts'
  | 'creator_publishing'
  | 'platform_integration';

export type TourId =
  | 'today_hub'
  | 'study_planner'
  | 'assessment_mastery'
  | 'prompt_studio';

export type TourStepPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface TourStep {
  readonly id: string;
  readonly targetSelector: string;
  readonly title: string;
  readonly description: string;
  readonly tip?: string;
  readonly placement?: TourStepPlacement;
}

export interface TourDefinition {
  readonly id: TourId;
  readonly title: string;
  readonly shortLabel: string;
  readonly entryPath: string;
  readonly matchPaths: readonly string[];
  readonly steps: readonly TourStep[];
}

export interface OnboardingGoalOption {
  readonly id: OnboardingGoalId;
  readonly title: string;
  readonly description: string;
  readonly audienceHint: string;
  readonly iconId: WorkspaceIconId;
}

export interface OnboardingStarterTrack {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly routeLabel: string;
  readonly iconId: WorkspaceIconId;
  readonly badge?: string;
}

export interface OnboardingStorageState {
  readonly completedWizard: boolean;
  readonly dismissedBanner: boolean;
  readonly selectedGoal?: OnboardingGoalId;
  readonly completedTours: Partial<Record<TourId, boolean>>;
}
