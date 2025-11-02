// ⚠️ WAŻNE: API Key MUSI być w zmiennych środowiskowych, nigdy w kodzie!
// Klucz jest publiczny (NEXT_PUBLIC_ prefix) ale powinien być w .env.local
// NIE MA FALLBACK - wymagane jest ustawienie w .env.local dla produkcji
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY_DEFAULT;

if (!apiKey && process.env.NEXT_PUBLIC_USE_EMULATORS !== 'true') {
  console.warn(
    '[Firebase Config] ⚠️ NEXT_PUBLIC_FIREBASE_API_KEY nie jest ustawiony. ' +
    'Aplikacja może nie działać poprawnie. ' +
    'Dla produkcji ustaw NEXT_PUBLIC_FIREBASE_API_KEY w .env.local (nie commituj tego pliku!)'
  );
}

export const firebaseConfig = {
  "projectId": process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "studio-4860047526-acc4a",
  "appId": process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:792300771107:web:0c3bf93639f73cfd525e96",
  "apiKey": apiKey,
  "authDomain": process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "studio-4860047526-acc4a.firebaseapp.com",
  "measurementId": process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "",
  "messagingSenderId": process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "792300771107"
};
