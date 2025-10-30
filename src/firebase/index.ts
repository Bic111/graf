'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { logger } from '@/lib/logger';

// IMPORTANT: DO NOT MODIFY THIS FUNCTION
export function initializeFirebase() {
  const isConfigured = getApps().length > 0;
  const firebaseApp = isConfigured ? getApp() : initializeApp(firebaseConfig);
  const firestore = getFirestore(firebaseApp);
  const auth = getAuth(firebaseApp);

  // Połącz z emulatorem jeśli NEXT_PUBLIC_USE_EMULATORS=true
  const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';

  if (useEmulators) {
    // This check is to prevent errors on hot-reloads.
    // Using a simple flag on the objects themselves to track if they're already connected.
    if (!(firestore as any)._emulator) {
      try {
        connectFirestoreEmulator(firestore, 'localhost', 8080);
        (firestore as any)._emulator = true;
        logger.debug('[Firebase Client] Połączono z emulatorem Firestore na localhost:8080');
      } catch (e) {
        logger.warn('[Firebase Client] Błąd połączenia z emulatorem Firestore:', e);
      }
    }
    if (!(auth as any)._emulator) {
        try {
            connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
            (auth as any)._emulator = true;
            logger.debug('[Firebase Client] Połączono z emulatorem Auth na localhost:9099');
        } catch (e) {
            logger.warn('[Firebase Client] Błąd połączenia z emulatorem Auth:', e);
        }
    }
  }

  return { firebaseApp, auth, firestore };
}


export function getSdks(firebaseApp: FirebaseApp) {
  return {
    firebaseApp,
    auth: getAuth(firebaseApp),
    firestore: getFirestore(firebaseApp)
  };
}

export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
export * from './seed-data';
