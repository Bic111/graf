# 🧪 Test Plan – Phase 1 Backend (End-of-Phase)

Minimalny zestaw testów wykonywany na koniec fazy, aby nie przerywać implementacji.

## ✅ Warunki wstępne
- Node 18+
- `.env.local` skonfigurowany (emulatory lub klucz serwisowy)
- Dev server uruchamialny lokalnie

## 🔌 Wariant A: Emulatory Firebase (preferowany lokalnie)
1) Zainstaluj JDK 21+
2) W `.env.local` ustaw:
   - `NEXT_PUBLIC_USE_EMULATORS=true`
3) W drugim terminalu:
   - `firebase emulators:start --import=./emulator-data --export-on-exit`
4) Uruchom aplikację: `npm run dev`

## 🔑 Wariant B: Klucz serwisowy (bez emulatorów)
1) Dodaj `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON) do `.env.local`
2) Upewnij się, że projekt/role są poprawne
3) Uruchom aplikację: `npm run dev`

## 🔁 Scenariusze testowe

1) Smoke – stary flow
- `NEXT_PUBLIC_USE_MULTI_STAGE=false`
- Generuj grafik z przykładowymi danymi
- Oczekiwane: brak błędów, wynik pojawia się

2) Smoke – nowy flow
- `NEXT_PUBLIC_USE_MULTI_STAGE=true`
- Generuj grafik z tymi samymi danymi
- Oczekiwane: brak błędów, wynik pojawia się, progres (jeśli dostępny) sensowny

3) Edge cases
- Brak pracowników → czytelny błąd
- Nieprawidłowe daty → walidacja
- Błąd AI → retry/log komunikatów

4) Jakość danych
- Wynik przechodzi podstawowe walidacje (reguły prawa pracy high-level)

## 🧹 Po testach
- Przywróć flagę do wartości docelowej dla środowiska
- Zaktualizuj `docs/refactoring-plan/performance-results.md` i `docs/refactoring-plan/STATUS-LOG.md`
