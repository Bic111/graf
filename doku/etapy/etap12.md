# etap12.md

## FAZA 5: FLAGI I ROLLOUT (Etap 12)
**Cel**: Bezpieczne włączanie/wyłączanie nowych funkcji.  

### ⏳ Krok 12.1: System flag
**Zadanie**: Stworzyć system feature flags w localStorage.  

**Podkroki**:  
- **12.1.1** Stworzyć `src/lib/feature-flags.ts`  
- **12.1.2** Typ `FeatureFlags`  
- **12.1.3** Funkcje: `getFeatureFlags()`, `setFeatureFlag(...)`  
- **12.1.4** Domyślne wartości  

**Akceptacja**:  
- Feature flags działają  

### ⏳ Krok 12.2: UI dla flag w /settings
**Zadanie**: Panel "Funkcje eksperymentalne" w ustawieniach.  

**Podkroki**:  
- **12.2.1** Dodać zakładkę "Eksperymenty"  
- **12.2.2** Lista checkboxów  
- **12.2.3** Opisy każdej flagi  
- **12.2.4** Zapisywanie zmian  

**Akceptacja**:  
- UI pozwala włączać/wyłączać flagi  

### ⏳ Krok 12.3: Warunkowe wykonanie per flaga
**Zadanie**: Zintegrować flagi w kodzie.  

**Podkroki**:  
- **12.3.1** W `generateScheduleAction()`  
- **12.3.2** W workflow chain  
- **12.3.3** W walidacji  
- **12.3.4** W UI  

**Akceptacja**:  
- Każda funkcja respektuje flagę  

### ⏳ Krok 12.4: Graceful fallback
**Zadanie**: Upewnić się że wyłączenie flagi nie crashuje aplikacji.  

**Podkroki**:  
- **12.4.1** Testy: wyłączyć każdą flagę  
- **12.4.2** Jeśli ff_aiinput_v2=false, użyć starego  
- **12.4.3** Jeśli ff_auto_fix=false, pomiń  
- **12.4.4** Logowanie  

**Akceptacja**:  
- Wyłączenie flagi nie powoduje błędów  

### ⏳ Krok 12.5: Testy i dokumentacja Etap 12
**Zadanie**: Przetestować system flag.  

**Podkroki**:  
- **12.5.1** Testy jednostkowe  
- **12.5.2** Testy integracyjne  
- **12.5.3** Testy manualne  
- **12.5.4** Stworzyć `docs/FEATURE_FLAGS.md`  
- **12.5.5** Zaktualizować `docs/PLAN_WDRAZANIA.md`  

**Akceptacja**:  
- Wszystkie testy przechodzą