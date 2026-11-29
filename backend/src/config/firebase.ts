import admin from 'firebase-admin';
import type { Auth } from 'firebase-admin/auth';
import type { Database } from 'firebase-admin/database';
import { env } from './env.js';

let firebaseApp: admin.app.App | null = null;
let firebaseInitialized = false;
let firebaseInitError: string | null = null;

export function initFirebase(): void {
  if (firebaseInitialized) return;
  firebaseInitialized = true;

  if (!env.FIREBASE_DATABASE_URL) {
    firebaseInitError = 'FIREBASE_DATABASE_URL is not configured.';
    return;
  }

  try {
    if (admin.apps.length > 0) {
      firebaseApp = admin.apps[0]!;
      return;
    }

    if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as admin.ServiceAccount;
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: env.FIREBASE_DATABASE_URL,
      });
    } else {
      firebaseInitError = 'FIREBASE_SERVICE_ACCOUNT_JSON is not configured.';
    }
  } catch (err) {
    firebaseInitError = err instanceof Error ? err.message : 'Failed to initialize Firebase Admin SDK.';
  }
}

export function isFirebaseReady(): boolean {
  initFirebase();
  return firebaseApp !== null;
}

export function getFirebaseInitError(): string | null {
  initFirebase();
  return firebaseInitError;
}

export function getFirebaseAuth(): Auth {
  initFirebase();
  if (!firebaseApp) {
    throw new Error(firebaseInitError || 'Firebase Admin Auth is not initialized.');
  }
  return admin.auth(firebaseApp);
}

export function getFirebaseDatabase(): Database {
  initFirebase();
  if (!firebaseApp) {
    throw new Error(firebaseInitError || 'Firebase Realtime Database is not initialized.');
  }
  return admin.database(firebaseApp);
}
