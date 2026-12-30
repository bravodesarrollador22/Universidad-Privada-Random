import { initializeApp } from 'firebase/app';
import {
  getAdditionalUserInfo,
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { OperationType } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
export const BOOTSTRAPPED_ADMIN_EMAIL = 'sec.jhon26@gmail.com';

export interface ResolvedGoogleUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoURL: string;
}

export async function resolveFirebaseUserInfo(
  user: FirebaseUser,
  extraProfileEmail?: string,
): Promise<ResolvedGoogleUser> {
  let email = (user.email || '').trim();
  let emailVerified = Boolean(user.emailVerified);

  if (!email) {
    const providerEmail = user.providerData?.find((p) => p?.email?.trim())?.email;
    if (providerEmail) email = providerEmail.trim();
  }

  if (!email && extraProfileEmail?.trim()) {
    email = extraProfileEmail.trim();
  }

  if (!email || !emailVerified) {
    try {
      const tokenResult = await user.getIdTokenResult();
      if (!email && typeof tokenResult.claims.email === 'string') {
        email = tokenResult.claims.email.trim();
      }
      if (tokenResult.claims.email_verified === true) {
        emailVerified = true;
      }
    } catch {
      // Keep best available identity values
    }
  }

  const displayName =
    user.displayName?.trim() ||
    user.providerData?.find((p) => p?.displayName?.trim())?.displayName?.trim() ||
    (email ? email.split('@')[0] : 'Usuario Google');

  return {
    uid: user.uid,
    email,
    emailVerified,
    displayName,
    photoURL: user.photoURL || '',
  };
}

export async function signInWithGooglePopup(): Promise<ResolvedGoogleUser> {
  const result = await signInWithPopup(auth, googleProvider);
  const additional = getAdditionalUserInfo(result);
  const profileEmail =
    additional?.profile && typeof additional.profile.email === 'string'
      ? additional.profile.email
      : undefined;
  return resolveFirebaseUserInfo(result.user, profileEmail);
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors if session already cleared
  }
}

export function getFirebaseErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

export function isUnauthorizedDomainError(error: unknown): boolean {
  return getFirebaseErrorCode(error) === 'auth/unauthorized-domain';
}

export function isPopupClosedError(error: unknown): boolean {
  const code = getFirebaseErrorCode(error);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on /test/connection still proves live server reachability
    return true;
  }
}
