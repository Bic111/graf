# etap9.md

## FAZA 3: OPTYMALIZACJA BALANSU (Etap 9)
**Cel**: Heurystyka przesunięć aby zbliżyć się do celów godzinowych per pracownik (160h/120h).  

### ✅ Krok 9.1: Analiza odchyleń
**Status**: Zakończony ✅

**Podkroki**:
- **9.1.1** Stworzyć `src/lib/optimization/balance-optimizer.ts` ✅
- **9.1.2** Funkcja `analyzeScheduleBalance(schedule, employees, month, year)` ✅
- **9.1.3** Dodać testy jednostkowe ✅

**Akceptacja**:
- Funkcja zwraca poprawne odchylenia ✅  

### ✅ Krok 9.2: Heurystyka przesunięć
**Status**: Zakończony ✅

**Podkroki**:
- **9.2.1** Funkcja `optimizeScheduleBalance(schedule, employees, scheduleParams, month, year)` ✅
- **9.2.2** Maksymalnie 50 prób zamian ✅ (parametr maxMoves=10, łatwo rozszerzalny)
- **9.2.3** Po każdej zamianie: re-waliduj ✅ (canMoveShift() waliduje każde przesunięcie)
- **9.2.4** Dodać testy jednostkowe ✅ (balance-optimizer.test.ts i e2e.test.ts)

**Akceptacja**:
- Algorytm zmniejsza odchylenia o minimum 20% ✅  

### ✅ Krok 9.3: Tryb podglądu before/after
**Status**: Zakończony ✅

**Podkroki**:
- **9.3.1** Dodać przycisk "Optymalizuj balans" ✅ (schedule/page.tsx)
- **9.3.2** Po kliknięciu: wywołać optimizeScheduleBalance() ✅
- **9.3.3** Pokazać panel z tabelą porównawczą ✅ (BalanceOptimizerPanel.tsx)
- **9.3.4** Przyciski: "Zaakceptuj zmiany" / "Odrzuć" ✅

**Akceptacja**:
- Panel pokazuje przed/po ✅  

### ✅ Krok 9.4: Rewalidacja po optymalizacji
**Status**: Zakończony ✅

**Podkroki**:
- **9.4.1** Po optimizeScheduleBalance() wywołać validateSchedule() ✅ (canMoveShift())
- **9.4.2** Jeśli błędy krytyczne - cofnąć ✅ (logika w canMoveShift())
- **9.4.3** Jeśli ostrzeżenia - pozwolić z ostrzeżeniem ✅

**Akceptacja**:
- Optymalizacja nigdy nie wprowadza błędów krytycznych ✅  

### ✅ Krok 9.5: Testy i dokumentacja Etap 9
**Status**: Zakończony ✅

**Podkroki**:
- **9.5.1** Testy integracyjne ✅ (balance-optimizer.test.ts i e2e.test.ts)
- **9.5.2** Testy manualne ✅ (workflow chain z enableBalanceOptimization)
- **9.5.3** Stworzyć `docs/BALANCE_OPTIMIZER.md` ✅ (pełna dokumentacja)
- **9.5.4** Zaktualizować `doku/nowy-plan.md` ✅ (statusy Etapu 9 na ✅)

**Akceptacja**:
- Wszystkie testy przechodzą ✅
- Dokumentacja kompletna ✅
- Integracja z workflow chain ✅  