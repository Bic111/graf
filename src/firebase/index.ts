'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

// IMPORTANT: DO NOT MODIFY THIS FUNCTION
export function initializeFirebase() {
  const isConfigured = getApps().length > 0;
  const firebaseApp = isConfigured ? getApp() : initializeApp(firebaseConfig);
  const firestore = getFirestore(firebaseApp);
  const auth = getAuth(firebaseApp);

  // Aby użyć lokalnych emulatorów, uruchom: npm run emulators
  // Aby wyłączyć emulatory i użyć produkcyjnego Firebase, zmień poniższe na false
  const USE_EMULATORS = process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';

  if (USE_EMULATORS && process.env.NODE_ENV === 'development') {
    if (!(firestore as any)._emulator) {
      try {
        connectFirestoreEmulator(firestore, 'localhost', 8080);
        (firestore as any)._emulator = true;
      } catch (e) {
        // Emulator connection failed - will use production Firebase
      }
    }
    if (!(auth as any)._emulator) {
        try {
            connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
            (auth as any)._emulator = true;
        } catch (e) {
            // Emulator connection failed - will use production Firebase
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
