# etap9.md

## FAZA 3: OPTYMALIZACJA BALANSU (Etap 9)
**Cel**: Heurystyka przesunięć aby zbliżyć się do celów godzinowych per pracownik (160h/120h).  

### ⏳ Krok 9.1: Analiza odchyleń
**Zadanie**: Stworzyć funkcję analizującą odchylenia od celów miesięcznych.  

**Podkroki**:  
- **9.1.1** Stworzyć `src/lib/optimization/balance-optimizer.ts`  
- **9.1.2** Funkcja `analyzeScheduleBalance(schedule, employees, month, year)`  
- **9.1.3** Dodać testy jednostkowe  

**Akceptacja**:  
- Funkcja zwraca poprawne odchylenia  

### ⏳ Krok 9.2: Heurystyka przesunięć
**Zadanie**: Zaimplementować algorytm przesuwający shifts między pracownikami.  

**Podkroki**:  
- **9.2.1** Funkcja `optimizeBalance(schedule, employees, scheduleParams, month, year)`  
- **9.2.2** Maksymalnie 50 prób zamian  
- **9.2.3** Po każdej zamianie: re-waliduj  
- **9.2.4** Dodać testy jednostkowe  

**Akceptacja**:  
- Algorytm zmniejsza odchylenia o minimum 20%  

### ⏳ Krok 9.3: Tryb podglądu before/after
**Zadanie**: UI pokazujący przed i po optymalizacji.  

**Podkroki**:  
- **9.3.1** Dodać przycisk "Optymalizuj balans"  
- **9.3.2** Po kliknięciu: wywołać optimizeBalance()  
- **9.3.3** Pokazać modal z tabelą porównawczą  
- **9.3.4** Przyciski: "Zastosuj" / "Anuluj"  

**Akceptacja**:  
- Modal pokazuje przed/po  

### ⏳ Krok 9.4: Rewalidacja po optymalizacji
**Zadanie**: Upewnić się że optymalizacja nie wprowadza błędów.  

**Podkroki**:  
- **9.4.1** Po optimizeBalance() wywołać validateSchedule()  
- **9.4.2** Jeśli błędy krytyczne - cofnąć  
- **9.4.3** Jeśli ostrzeżenia - pozwolić z ostrzeżeniem  

**Akceptacja**:  
- Optymalizacja nigdy nie wprowadza błędów krytycznych  

### ⏳ Krok 9.5: Testy i dokumentacja Etap 9
**Zadanie**: Przetestować i udokumentować Etap 9.  

**Podkroki**:  
- **9.5.1** Testy integracyjne  
- **9.5.2** Testy manualne  
- **9.5.3** Stworzyć `docs/BALANCE_OPTIMIZER.md`  
- **9.5.4** Zaktualizować `docs/PLAN_WDRAZANIA.md`  

**Akceptacja**:  
- Wszystkie testy przechodzą  