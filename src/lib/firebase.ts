import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
  setLogLevel,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getMessaging, isSupported } from 'firebase/messaging';
import firebaseConfig from '../../firebase-applet-config.json';

// Suppress harmless Firestore SDK internal warnings such as "BloomFilterError: Invalid hash count: 0"
// (the SDK automatically discards invalid existence filters and falls back to a full re-query).
// Real Firestore errors (permission-denied, unavailable, quota-exceeded, etc.) still surface at 'error' level.
setLogLevel('error');

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Force long polling and avoid multi-tab IndexedDB locks so Firestore connects reliably
// across preview iframes, strict proxies, and unstable WebChannel networks.
let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      experimentalForceLongPolling: true,
      ignoreUndefinedProperties: true,
      localCache: memoryLocalCache(),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
const adminApp = getApps().find((a) => a.name === 'adminApp') || initializeApp(firebaseConfig, 'adminApp');
export const adminAuth = getAuth(adminApp);
export const adminDb = db;
export const adminStorage = getStorage(adminApp);
export const storage = getStorage(app);

// Prevent Firebase Storage SDK from hanging up to 10 minutes on failed uploads
try {
  storage.maxUploadRetryTime = 12000;
  storage.maxOperationRetryTime = 12000;
  adminStorage.maxUploadRetryTime = 12000;
  adminStorage.maxOperationRetryTime = 12000;
} catch (e) {
  console.warn('[Firebase Storage] Notice configuring retry limits:', e);
}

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
  operationType: OperationType,
  path: string | null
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

// Validate live server reachability on browser startup against a public settings document
async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'settings', 'site_config'));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration or network connection.');
    }
  }
}
void testConnection();

let messagingInstance: any = null;

export async function getMessagingInstance() {
  if (typeof window === 'undefined') return null;
  if (messagingInstance) return messagingInstance;
  try {
    const supported = await isSupported();
    if (supported && 'serviceWorker' in navigator) {
      messagingInstance = getMessaging(app);
      return messagingInstance;
    }
  } catch (err) {
    console.warn('[Firebase] Firebase Messaging isSupported check notice:', err);
  }
  return null;
}

export const messaging =
  typeof window !== 'undefined' && 'serviceWorker' in navigator
    ? (() => {
        try {
          return getMessaging(app);
        } catch {
          return null;
        }
      })()
    : null;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});
