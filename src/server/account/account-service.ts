import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import type { ThemePreferenceDocument } from '@/lib/theme';
import type { VerifiedIdentity } from '@/server/auth/provider';
import type { ActorContext } from '@/server/auth/types';
import { FirestoreAccountRepository } from './firestore-account-repository';
import {
  toVerifiedIdentityFromActor,
  type AccountProfile,
  type AccountRepository,
  type AccountWorkspaceData,
  type PersonalThemePreference,
  type UpdateAccountProfileInput,
} from './types';

export const defaultAccountRepository: AccountRepository =
  new FirestoreAccountRepository();

let testingAccountRepository: AccountRepository | null = null;

export function getActiveAccountRepository(): AccountRepository {
  if (testingAccountRepository) {
    return testingAccountRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().account;
  }
  return defaultAccountRepository;
}

export function setAccountRepositoryForTesting(
  repository: AccountRepository | null,
): void {
  testingAccountRepository = repository;
}

export async function getOrCreateAccountProfileForUser(
  identityOrActor: VerifiedIdentity | ActorContext,
  repository: AccountRepository = getActiveAccountRepository(),
): Promise<AccountProfile> {
  const identity =
    'uid' in identityOrActor
      ? identityOrActor
      : toVerifiedIdentityFromActor(identityOrActor);
  return repository.getOrCreateProfile(identity);
}

export async function updateAccountProfileForUser(
  identityOrActor: VerifiedIdentity | ActorContext,
  input: UpdateAccountProfileInput,
  repository: AccountRepository = getActiveAccountRepository(),
): Promise<AccountProfile> {
  const identity =
    'uid' in identityOrActor
      ? identityOrActor
      : toVerifiedIdentityFromActor(identityOrActor);
  await repository.getOrCreateProfile(identity);
  return repository.updateProfile(identity.uid, input);
}

export async function getPersonalThemePreferenceForUser(
  userId: string,
  repository: AccountRepository = getActiveAccountRepository(),
): Promise<PersonalThemePreference | null> {
  return repository.getThemePreference(userId);
}

export async function savePersonalThemePreferenceForUser(
  identityOrActor: VerifiedIdentity | ActorContext,
  preference: ThemePreferenceDocument,
  repository: AccountRepository = getActiveAccountRepository(),
): Promise<PersonalThemePreference> {
  const identity =
    'uid' in identityOrActor
      ? identityOrActor
      : toVerifiedIdentityFromActor(identityOrActor);
  await repository.getOrCreateProfile(identity);
  return repository.saveThemePreference(identity.uid, preference);
}

export async function loadAccountWorkspaceData(
  identityOrActor: VerifiedIdentity | ActorContext,
  repository: AccountRepository = getActiveAccountRepository(),
): Promise<AccountWorkspaceData> {
  const identity =
    'uid' in identityOrActor
      ? identityOrActor
      : toVerifiedIdentityFromActor(identityOrActor);
  const profile = await repository.getOrCreateProfile(identity);
  const themePreference = await repository.getThemePreference(identity.uid);
  return {
    profile,
    themePreference,
  };
}
