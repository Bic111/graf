# etap11.md

## FAZA 4: EKSPORTY I RAPORTY (Etap 11)

### ⏳ Krok 11.1: Strona /reports - struktura
**Zadanie**: Stworzyć podstawową stronę raportów.  

**Podkroki**:  
- **11.1.1** Stworzyć `src/app/reports/page.tsx`  
- **11.1.2** Layout z zakładkami  
- **11.1.3** Filtry: miesiąc, rok, pracownik  
- **11.1.4** Placeholder komponenty  

**Akceptacja**:  
- Strona renderuje się bez błędów  

### ⏳ Krok 11.2: Raport nadgodzin
**Zadanie**: Tabela i wykres nadgodzin per pracownik.  

**Podkroki**:  
- **11.2.1** Stworzyć `src/components/reports/OvertimeReport.tsx`  
- **11.2.2** Funkcja `calculateOvertime(...)`  
- **11.2.3** Tabela z kolumnami  
- **11.2.4** Wykres słupkowy  
- **11.2.5** Filtr: miesiąc/rok  

**Akceptacja**:  
- Raport pokazuje poprawne nadgodziny  

### ⏳ Krok 11.3: Raport naruszeń nocnych zmian
**Zadanie**: Lista wszystkich naruszeń zasady nocnych zmian.  

**Podkroki**:  
- **11.3.1** Stworzyć `src/components/reports/NightShiftViolationsReport.tsx`  
- **11.3.2** Funkcja `getNightShiftViolations(...)`  
- **11.3.3** Tabela: Data zmiany nocnej | Pracownik | ...  
- **11.3.4** Filtr: pracownik, zakres dat  

**Akceptacja**:  
- Raport pokazuje wszystkie naruszenia  

### ⏳ Krok 11.4: Raport naruszeń odpoczynku
**Zadanie**: Lista naruszeń odpoczynku dobowego i tygodniowego.  

**Podkroki**:  
- **11.4.1** Stworzyć `src/components/reports/RestViolationsReport.tsx`  
- **11.4.2** Funkcja `getRestViolations(...)`  
- **11.4.3** Tabela: Data | Pracownik | ...  
- **11.4.4** Filtr: typ, pracownik  

**Akceptacja**:  
- Raport pokazuje wszystkie naruszenia  

### ⏳ Krok 11.5: Podsumowanie miesięczne
**Zadanie**: Ogólny raport ze statystykami miesiąca.  

**Podkroki**:  
- **11.5.1** Stworzyć `src/components/reports/MonthlySummary.tsx`  
- **11.5.2** Wyświetlić metryki  
- **11.5.3** Wykresy: pie chart, line chart  

**Akceptacja**:  
- Podsumowanie zawiera kluczowe metryki  

### ⏳ Krok 11.6: Testy i dokumentacja Etap 11
**Zadanie**: Przetestować raporty.  

**Podkroki**:  
- **11.6.1** Testy jednostkowe  
- **11.6.2** Testy integracyjne  
- **11.6.3** Testy manualne  
- **11.6.4** Zaktualizować dokumentację  

**Akceptacja**:  
- Wszystkie testy przechodzą  