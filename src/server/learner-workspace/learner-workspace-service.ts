import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { FirestoreLearnerWorkspaceRepository } from './firestore-learner-workspace-repository';
import type {
  AddPersonalBookmarkInput,
  AddPersonalGoalInput,
  LearnerDashboardContext,
  LearnerDashboardData,
  LearnerWorkspaceRepository,
  PersonalBookmark,
  PersonalFocusItem,
  PersonalGoal,
  PersonalNote,
  PersonalPracticeSession,
  UpdatePersonalGoalPatch,
  UpsertPersonalNoteInput,
} from './types';

export const defaultLearnerWorkspaceRepository: LearnerWorkspaceRepository =
  new FirestoreLearnerWorkspaceRepository();

let testingLearnerWorkspaceRepository: LearnerWorkspaceRepository | null = null;

export function getActiveLearnerWorkspaceRepository(): LearnerWorkspaceRepository {
  if (testingLearnerWorkspaceRepository) {
    return testingLearnerWorkspaceRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().learnerWorkspace;
  }
  return defaultLearnerWorkspaceRepository;
}

export function setLearnerWorkspaceRepositoryForTesting(
  repository: LearnerWorkspaceRepository | null,
): void {
  testingLearnerWorkspaceRepository = repository;
}

export async function loadLearnerDashboard(
  userId: string,
  context: LearnerDashboardContext,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<LearnerDashboardData> {
  return repository.getDashboardData(userId, context);
}

export async function toggleLearnerFocusItem(
  userId: string,
  itemId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalFocusItem | null> {
  return repository.toggleFocusItem(userId, itemId);
}

export async function loadLearnerGoals(
  userId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalGoal[]> {
  return repository.listGoals(userId);
}

export async function createLearnerGoal(
  userId: string,
  input: AddPersonalGoalInput,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalGoal> {
  return repository.addPersonalGoal(userId, input);
}

export async function updateLearnerGoal(
  userId: string,
  goalId: string,
  patch: UpdatePersonalGoalPatch,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalGoal | null> {
  return repository.updateGoal(userId, goalId, patch);
}

export async function deleteLearnerGoal(
  userId: string,
  goalId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<boolean> {
  return repository.deleteGoal(userId, goalId);
}

export async function loadLearnerBookmarks(
  userId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalBookmark[]> {
  return repository.listBookmarks(userId);
}

export async function createLearnerBookmark(
  userId: string,
  input: AddPersonalBookmarkInput,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalBookmark> {
  return repository.addBookmark(userId, input);
}

export async function deleteLearnerBookmark(
  userId: string,
  bookmarkId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<boolean> {
  return repository.removeBookmark(userId, bookmarkId);
}

export async function loadLearnerPracticeHistory(
  userId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalPracticeSession[]> {
  return repository.listPracticeHistory(userId);
}

export async function loadLearnerNotes(
  userId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalNote[]> {
  return repository.listNotes(userId);
}

export async function saveLearnerNote(
  userId: string,
  input: UpsertPersonalNoteInput,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<PersonalNote> {
  return repository.upsertNote(userId, input);
}

export async function deleteLearnerNote(
  userId: string,
  noteId: string,
  repository: LearnerWorkspaceRepository = getActiveLearnerWorkspaceRepository(),
): Promise<boolean> {
  return repository.deleteNote(userId, noteId);
}

