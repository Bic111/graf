# 🚀 Rollout Plan: Multi-Stage Flow (Phase 1 Backend)

Celem jest bezpieczne wdrożenie nowego, wieloetapowego procesu generowania grafiku (multi-stage) z opcją natychmiastowego wycofania.

## 🎯 Zakres
- Dotyczy flagi: `NEXT_PUBLIC_USE_MULTI_STAGE`
- Zmiana: wybór ścieżki przetwarzania w `src/lib/actions.ts`
- Rollback: ustawienie flagi na `false` (bez zmian w kodzie)

## 🧭 Fazy wdrożenia

1) Internal (dev only)
- Środowisko: lokalne DEV / emulator
- Działanie: włącz flagę (`true`), smoke testy ręczne
- Kryteria sukcesu: brak błędów w konsoli, poprawny wynik generowania grafiku

2) Canary (wybrani użytkownicy/testerzy)
- Środowisko: staging (jeśli dostępny) lub produkcja ograniczona
- Działanie: włącz `true` dla wąskiej grupy (feature flag per env/user jeśli dostępne; inaczej ogranicz UI do zespołu)
- Monitoring: logi błędów, czas generowania, sygnały UX (loading/progress)
- Kryteria sukcesu: brak wzrostu błędów, czas podobny lub lepszy vs stary flow

3) Gradual (stopniowe rozszerzanie)
- Środowisko: produkcja
- Działanie: poszerzaj zakres użytkowników (np. 10% → 50% → 100%) lub przełącz środowiska etapami
- Monitoring: metryki czasu, liczba retry, porównanie jakości wyników
- Kryteria sukcesu: stabilność i przewidywalność czasu, brak regresji jakości

4) Cleanup (porządki)
- Po pełnym sukcesie: zaplanuj wyłączenie starego flow w Fazie 3
- Usuń martwy kod dopiero po pełnym potwierdzeniu i zgodzie

## 🔁 Rollback Plan
- Zmień flagę `NEXT_PUBLIC_USE_MULTI_STAGE` na `false`
- Zrestartuj proces (DEV) lub zdeployuj aktualizację ENV (STG/PRD)
- Nie wymaga revertu commitów, stary flow działa równolegle

## 📊 Monitoring i Sygnalizacja
- Logi: błędy z `src/lib/actions.ts` i `src/ai/flows/multi-stage-schedule-generation.ts`
- Jakość: walidacja końcowego grafiku i raporty błędów
- Czas: pomiary manualne i/lub w przyszłości automatyczne znaczniki czasu

## ✅ Kryteria Sukcesu
- Nowy flow generuje poprawny grafik dla co najmniej 5 przykładowych zestawów danych
- Czas generowania nie jest gorszy niż stary flow (±10%)
- Brak nowych błędów krytycznych w logach

## 📎 Notatki operacyjne
- Po każdej fazie aktualizuj `docs/refactoring-plan/performance-results.md`
- W PR dodaj link do tego dokumentu i checklistę QA
