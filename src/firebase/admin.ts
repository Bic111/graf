import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from '@/lib/logger';

const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';

if (!getApps().length) {
  if (useEmulators) {
    logger.debug('[Firebase Admin] Inicjalizuję Firebase Admin SDK dla emulatora');
    initializeApp();
  } else {
    // ⚠️ WAŻNE: Service Account Key POWINIEN pochodzić z bezpiecznego źródła:
    // 1. Najlepiej: Zmienne środowiskowe (np. w Cloud Run, App Engine)
    // 2. Alternatywa: Plik JSON z restrykcjami dostępu (niecommitowany)
    // 3. NIGDY: Hardkodowany w kodzie lub commitowany do repozytorium
    const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (!serviceAccountKey || serviceAccountKey.trim() === '') {
      const errorMsg =
        'FIREBASE_SERVICE_ACCOUNT_KEY nie jest ustawiony. Aby wdrożyć na produkcji:\n' +
        '1. Pobierz JSON z Firebase Console → Project Settings → Service Accounts\n' +
        '2. Dodaj do zmiennych środowiskowych (nigdy do kodu)\n' +
        '3. Lub ustaw NEXT_PUBLIC_USE_EMULATORS=true dla lokalnego testowania';
      throw new Error(errorMsg);
    }

    try {
      const parsedServiceAccountKey = JSON.parse(serviceAccountKey);
      initializeApp({
        credential: cert(parsedServiceAccountKey),
      });
      logger.debug('[Firebase Admin] Firebase Admin SDK zainitiowany z Service Account Key');
    } catch (parseError) {
      logger.error('[Firebase Admin] Błąd parsowania FIREBASE_SERVICE_ACCOUNT_KEY JSON:', parseError);
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY jest nieprawidłowym JSON-em');
    }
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