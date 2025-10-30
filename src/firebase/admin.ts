import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from '@/lib/logger';

const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';

if (!getApps().length) {
  if (useEmulators) {
  logger.debug('[Firebase Admin] Inicjalizuję Firebase Admin SDK dla emulatora');
    initializeApp();
  } else {
    const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (!serviceAccountKey || serviceAccountKey.trim() === '') {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set. Ustaw NEXT_PUBLIC_USE_EMULATORS=true aby używać emulatora.');
    }
    const parsedServiceAccountKey = JSON.parse(serviceAccountKey);
    initializeApp({
      credential: cert(parsedServiceAccountKey),
    });
  }
}

const db = getFirestore();

// Połącz z emulatorem Firestore jeśli jest włączony
if (useEmulators) {
  try {
    // Sprawdź czy już jest połączony (aby uniknąć błędu przy hot-reload)
    if (!(db as any)._emulator) {
      db.settings({
        host: 'localhost:8080',
        ssl: false
      });
      (db as any)._emulator = true;
  logger.debug('[Firebase Admin] Połączono z emulatorem Firestore na localhost:8080');
    }
  } catch (e) {
    // Może być już połączony, ignoruj błąd
  logger.warn('[Firebase Admin] Emulator już połączony lub błąd połączenia:', (e as any).message);
  }
}

export { db };