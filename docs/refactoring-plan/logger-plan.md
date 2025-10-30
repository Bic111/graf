# 🧾 Plan: Wymiana console.log na logger

Cel: Ograniczyć ostrzeżenia ESLint (no-console), standaryzować logowanie i umożliwić sterowanie poziomami logów w zależności od środowiska.

## Docelowe API
- Użyj `src/lib/logger.ts` (jeśli dostępne) z poziomami: debug, info, warn, error
- Gate przez `NODE_ENV` oraz (opcjonalnie) `LOG_LEVEL`
- Logi debug wyłączone w produkcji domyślnie

## Miejsca do podmiany (krytyczne)
- `src/ai/flows/multi-stage-schedule-generation.ts` – logi etapów / retry
- `src/lib/workflows/schedule-workflow-chain.ts` – logi przebiegu starego flow
- `src/lib/actions.ts` – logi wejścia/wyjścia akcji serwerowej (ostrożnie z danymi wrażliwymi)
- `src/firebase/*.ts` – ewentualne logi inicjalizacji/ błędów

## Kroki wdrożenia
1. Zapewnij spójny eksport w `src/lib/logger.ts` (poziomy, formatowanie, środowisko)
2. Zastąp `console.*` na `logger.*` w ww. plikach (min. 1 PR)
3. Zredukuj głośność: część `debug` → tylko w DEV
4. Dostosuj ESLint (jeśli potrzeba) dozwalając `console` wyłącznie w testach
5. Przegląd i smoke test (DEV): brak wycieków wrażliwych danych w logach

## Kryteria akceptacji
- Lint: 0 warnings of no-console w zmodyfikowanych plikach
- DEV: czytelne logi etapów multi-stage
- PROD: brak logów debug; tylko warn/error

## Uwagi
- Rozbij na małe PR-y per obszar (AI flows, workflows, actions)
