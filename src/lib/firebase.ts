import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  browserSessionPersistence
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, enableIndexedDbPersistence } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Enable offline persistence
if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Firestore persistence failed: Multiple tabs open');
    } else if (err.code === 'unimplemented') {
      console.warn('Firestore persistence failed: Browser not supported');
    }
  });
}

export const auth = getAuth();

// Set persistence to session to avoid some iframe re-auth promise issues
setPersistence(auth, browserSessionPersistence);

export const googleProvider = new GoogleAuthProvider();

import { toast } from 'sonner';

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
  }
}

export function handleFirestoreError(error: any, operationType: OperationType, path: string | null) {
  const errorCode = error?.code || 'unknown';
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  
  console.error(`[Firestore Error] ${operationType.toUpperCase()} at ${path || 'unknown'}:`, errInfo);

  // Determine user message based on error code or operation type
  let userMessage = '';
  
  // High-priority error codes
  if (errorCode === 'permission-denied' || errorMessage.includes('permission-denied')) {
    userMessage = "Access Denied: You don't have permission to perform this action.";
  } else if (errorCode === 'unavailable' || errorMessage.includes('unavailable')) {
    userMessage = "Network Error: Database is currently unavailable. Working offline...";
  } else if (errorCode === 'resource-exhausted' || errorMessage.includes('quota')) {
    userMessage = "System Limit: Too many requests. Please try again later.";
  } else if (errorCode === 'not-found' && operationType === OperationType.GET) {
    userMessage = "Record not found.";
  }

  // Fallback messages based on operation type if no specific code matched
  if (!userMessage) {
    switch (operationType) {
      case OperationType.CREATE:
        userMessage = 'Creation Failed: Could not save new record.';
        break;
      case OperationType.UPDATE:
        userMessage = 'Update Failed: Changes could not be saved.';
        break;
      case OperationType.DELETE:
        userMessage = 'Deletion Failed: Could not remove record.';
        break;
      case OperationType.WRITE:
        userMessage = 'Save Failed: Data persistence issue.';
        break;
      case OperationType.LIST:
        userMessage = 'Load Error: Could not retrieve list of items.';
        break;
      case OperationType.GET:
        userMessage = 'Load Error: Could not retrieve item details.';
        break;
      default:
        userMessage = 'Database Error: An unexpected issue occurred.';
    }
  }

  // Determine feedback style
  const isWriteError = [OperationType.CREATE, OperationType.UPDATE, OperationType.DELETE, OperationType.WRITE].includes(operationType);
  const isCriticalError = errorCode === 'permission-denied' || errorCode === 'resource-exhausted';

  if (isWriteError || isCriticalError) {
    // Write errors or critical errors get error toasts
    toast.error(userMessage, {
      description: errorCode !== 'unknown' ? `Error code: ${errorCode}` : 'Please check your connection and try again.',
      action: isWriteError ? {
        label: 'Dismiss',
        onClick: () => {}
      } : undefined
    });
  } else {
    // Read errors (Listing/Getting) get more subtle warnings
    if (operationType === OperationType.LIST) {
      toast.warning(userMessage, {
        description: 'Some data might be out of date or missing.'
      });
    } else {
      toast.info(userMessage);
    }
  }

  // CRITICAL: Always throw for diagnosis when permissions fail
  if (errorCode === 'permission-denied' || errorMessage.includes('permission-denied')) {
    throw new Error(JSON.stringify(errInfo));
  }
}

// CRITICAL CONSTRAINT: When the application initially boots, call getFromServer to test the connection.
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signInWithGoogleRedirect = () => signInWithRedirect(auth, googleProvider);
export const getRedirectSignInResult = () => getRedirectResult(auth);
export const signOut = () => auth.signOut();
