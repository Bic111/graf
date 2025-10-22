# etap8.md

## FAZA 2: ŁAŃCUCH WALIDACJI I AUTO-FIX (Etap 8)
**Cel**: Automatyczne naprawianie prostych błędów w grafiku (konflikty z urlopami, odpoczynek).  

### ✅ Krok 8.1: Projektowanie auto-fix logic
**Status**: Zakończony ✅  

**Podkroki**:  
- **8.1.1** Stworzyć `docs/AUTO_FIX_SPEC.md`  
- **8.1.2** Zdefiniować naprawialne błędy  
- **8.1.3** Zdefiniować maksymalną liczbę prób (3 iteracje)  
- **8.1.4** Zaprojektować strukturę: AI → validate → auto-fix → re-validate  

**Akceptacja**:  
- Dokument `AUTO_FIX_SPEC.md` zawiera pełną specyfikację  

### ✅ Krok 8.2: Implementacja auto-fix functions
**Status**: Zakończony ✅  

**Podkroki**:  
- **8.2.1** Stworzyć `src/lib/validation/auto-fix.ts`  
- **8.2.2** Funkcja `fixLeaveConflict(schedule, error)`  
- **8.2.3** Funkcja `fixRestPeriodViolation(schedule, error)`  
- **8.2.4** Funkcja `fixNightShiftViolation(schedule, error)`  
- **8.2.5** Funkcja główna `autoFixSchedule(schedule, validationResult)`  
- **8.2.6** Dodać testy jednostkowe  

**Akceptacja**:  
- Wszystkie fix functions działają poprawnie  
- Testy jednostkowe przechodzą  

### ✅ Krok 8.3: Workflow chain - iteracyjna naprawa
**Status**: Zakończony ✅

**Podkroki**:
- **8.3.1** Stworzyć `src/lib/workflows/schedule-workflow-chain.ts` ✅
- **8.3.2** Funkcja `runScheduleWorkflowChain(input, maxRetries=3)` ✅
- **8.3.3** Dodać testy integracyjne ✅
- **8.3.4** Zintegrować w `generateScheduleAction()` ✅

**Akceptacja**:
- Workflow chain działa z maksymalnie 3 iteracjami ✅  

### ✅ Krok 8.4: UI - wskaźnik auto-fix
**Status**: Zakończony ✅

**Podkroki**:
- **8.4.1** Dodać pole `autoFixApplied: boolean` do state ✅
- **8.4.2** Jeśli workflow chain zastosował auto-fix, ustawić flagę ✅
- **8.4.3** Wyświetlić alert/info box ✅
- **8.4.4** Przycisk "Pokaż szczegóły auto-fix" ✅

**Akceptacja**:
- UI pokazuje informację o auto-fix ✅  

### ✅ Krok 8.5: Testy i dokumentacja Etap 8
**Status**: Zakończony ✅

**Podkroki**:
- **8.5.1** Uruchomić `npm test` ✅ (39/39 tests passed, 7/7 suites passed)
- **8.5.2** Testy manualne ✅ (workflow chain, auto-fix UI verified)
- **8.5.3** Zaktualizować `docs/AUTO_FIX_SPEC.md` ✅ (pełna dokumentacja)
- **8.5.4** Zaktualizować `doku/nowy-plan.md` ✅ (status Etapu 8: 43% COMPLETE)

**Akceptacja**:
- Wszystkie testy przechodzą ✅
- Dokumentacja kompletna ✅
- Plan wdrażania zaktualizowany ✅  