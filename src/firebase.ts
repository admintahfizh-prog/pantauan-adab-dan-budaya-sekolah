import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Safely clean up any broken or legacy IndexedDB Firestore cache in the browser
if (typeof window !== 'undefined' && 'indexedDB' in window) {
  try {
    const knownDbNames = [
      `firestore/[DEFAULT]/${firebaseConfig.projectId}/${firebaseConfig.firestoreDatabaseId}`,
      `firestore/[DEFAULT]/${firebaseConfig.projectId}/(default)`,
      `firestore/${firebaseConfig.projectId}`,
      `firestore/${firebaseConfig.projectId}/${firebaseConfig.firestoreDatabaseId}`,
      `[DEFAULT]`,
    ];
    knownDbNames.forEach((name) => {
      try {
        indexedDB.deleteDatabase(name);
      } catch {}
    });

    const dbsPromise = indexedDB.databases?.();
    if (dbsPromise) {
      dbsPromise
        .then((dbs) => {
          dbs?.forEach((dbInfo) => {
            if (dbInfo.name && (dbInfo.name.includes('firestore') || dbInfo.name.includes('[DEFAULT]'))) {
              try {
                indexedDB.deleteDatabase(dbInfo.name);
              } catch {}
            }
          });
        })
        .catch(() => {});
    }
  } catch {
    // Ignore IndexedDB permission or availability errors
  }
}

let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: memoryLocalCache(),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
  operationType: OperationType = OperationType.WRITE,
  path: string | null = null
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

export function cleanForFirestore<T>(data: T): T {
  const cloned = JSON.parse(JSON.stringify(data));
  if (cloned && typeof cloned === 'object') {
    if ((cloned as any).tugasAdab?.photoDataUrl && (cloned as any).tugasAdab.photoDataUrl.length > 500000) {
      delete (cloned as any).tugasAdab.photoDataUrl;
    }
    if (
      typeof (cloned as any).certificateDataUrl === 'string' &&
      (cloned as any).certificateDataUrl.length > 500000
    ) {
      delete (cloned as any).certificateDataUrl;
    }
    // Embedded master lists live in their own Firestore collections; keep settings doc compact (< 1MB)
    if ('studentsList' in (cloned as any)) {
      delete (cloned as any).studentsList;
    }
    if ('homeroomTeachersList' in (cloned as any)) {
      delete (cloned as any).homeroomTeachersList;
    }
  }
  return cloned;
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    try {
      const snap = await getDoc(doc(db, 'settings', 'schoolSettings'));
      return snap.exists();
    } catch {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn('Firebase Firestore test connection: client offline.');
      } else {
        console.warn('Firebase Firestore test connection status:', error);
      }
      return false;
    }
  }
}

export async function loginWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    console.error('Google Sign-In failed:', err);
    throw err;
  }
}

export async function logoutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Sign-out failed:', err);
    throw err;
  }
}
