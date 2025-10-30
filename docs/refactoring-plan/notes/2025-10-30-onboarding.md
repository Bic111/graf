# Onboarding Notes – Phase 1 (Backend)

Data: 2025-10-30
Zakres: Konspekt po lekturze 00-MASTER-PLAN.md, 01-PREREQUISITES.md, 02-ARCHITECTURE-DIAGRAM.md.

## Decyzje / Kierunek
- Multi-stage flow stanie się główną ścieżką, stary flow zostaje jako fallback przez feature flag.
- Streaming postępu i retry per-stage to wymagania niefunkcjonalne, które muszą być widoczne w UX.
- Minimalne zmiany w API publicznym – zachowanie zgodności, brak downtime.
- Firebase: wspieramy zarówno emulatory lokalne (NEXT_PUBLIC_USE_EMULATORS=true), jak i środowisko z Service Account.
- Genkit: klucz AI z env (preferowany GOOGLE_GENAI_API_KEY), z możliwością dostarczenia klucza z Firestore.

## Zależności / Konfiguracja
- Node.js v18+; pnpm zalecany (jest pnpm-lock.yaml).
- Firebase CLI (emulatory: Firestore 8080, Auth 9099) i Java (dla emulatorów).
- Env keys (obecnie wykorzystywane w kodzie):
  - NEXT_PUBLIC_USE_EMULATORS
  - GOOGLE_GENAI_API_KEY lub GEMINI_API_KEY
  - FIREBASE_SERVICE_ACCOUNT_KEY (admin, JSON w jednej linii)
- Potencjalna nowa flaga wg dokumentacji architektury: NEXT_PUBLIC_USE_MULTI_STAGE (nieobecna jeszcze w kodzie – do dodania w Fazie 1).

## Ryzyka
- Brak NEXT_PUBLIC_USE_MULTI_STAGE w kodzie utrudnia szybkie przełączanie „nowy/stary” flow – konieczne dodanie.
- Długi czas wykonania bez streamingu w starym flow może obniżać UX przy testach porównawczych.
- Spójność typów i danych między etapami (Validation → Generation → Optimization → Review → Finalization) – potrzeba kontraktów typów.

## Blokery
- Brak skonfigurowanego .env.local (na start) blokuje lokalne uruchomienie AI/Firebase.
- Brak potwierdzenia wersji narzędzi lokalnych (Node, pnpm, Firebase CLI, Java).

## Pytania otwarte
- Czy NEXT_PUBLIC_USE_MULTI_STAGE ma być sterowany również z UI (np. strona Settings), czy wyłącznie z env?
- Czy klucz AI może (w niektórych środowiskach) pochodzić wyłącznie z Firestore? Jakie są zasady rotacji?
- Czy planujemy telemetry/metrics storage w Firestore dla przebiegów (stages, retry counts), czy tylko w logach?

## Następne kroki (propozycja)
1) Dodać flagę NEXT_PUBLIC_USE_MULTI_STAGE do kodu + routing „nowy/stary” flow.
2) Przygotować kontrakty typów dla danych wejściowych/wyjściowych każdego etapu.
3) Uruchomić emulatory i wykonać smoke test (dev server + połączenie do Firestore/Auth).
4) Uruchomić testy i zebrać bazową listę failing specs.
