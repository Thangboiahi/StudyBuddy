'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
} from 'firebase/auth';
import {
  getFirebaseAuthEmulatorUrl,
  getFirebaseClientConfig,
} from '@/lib/env/public';

export class FirebaseClientNotConfiguredError extends Error {
  constructor() {
    super('Firebase client authentication is not configured in this environment.');
    this.name = 'FirebaseClientNotConfiguredError';
  }
}

export function isFirebaseClientConfigured(): boolean {
  return getFirebaseClientConfig() !== null;
}

const connectedEmulatorAuths = new WeakSet<Auth>();

function getFirebaseClientAuth(): Auth {
  const config = getFirebaseClientConfig();
  if (!config) {
    throw new FirebaseClientNotConfiguredError();
  }

  const app: FirebaseApp =
    getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const emulatorUrl = getFirebaseAuthEmulatorUrl();
  if (emulatorUrl && !connectedEmulatorAuths.has(auth)) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    connectedEmulatorAuths.add(auth);
  }
  return auth;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<string> {
  const auth = getFirebaseClientAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await credential.user.getIdToken(true);
  await signOut(auth).catch(() => undefined);
  return idToken;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<string> {
  const auth = getFirebaseClientAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const trimmedName = displayName?.trim();
  if (trimmedName) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }
  const idToken = await credential.user.getIdToken(true);
  await signOut(auth).catch(() => undefined);
  return idToken;
}

export async function signInWithGoogle(): Promise<string> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  const idToken = await credential.user.getIdToken(true);
  await signOut(auth).catch(() => undefined);
  return idToken;
}
