# etap10.md

## FAZA 4: EKSPORTY I RAPORTY (Etap 10)

### ⏳ Krok 10.1: Ujednolicenie limitów w eksportach
**Zadanie**: CSV/PDF używają tych samych limitów co UI/walidacja.  

**Podkroki**:  
- **10.1.1** Otworzyć `src/components/schedule/ScheduleExport.tsx`  
- **10.1.2** Zastąpić hardkodowane limity  
- **10.1.3** Dodać kolumnę `quarterlyMax` do CSV  
- **10.1.4** Dodać sekcję "Limity kwartalne" do PDF  
- **10.1.5** Przetestować eksport  

**Akceptacja**:  
- CSV/PDF używają tych samych limitów  

### ⏳ Krok 10.2: Testy eksportów
**Zadanie**: Upewnić się że eksporty są poprawne.  

**Podkroki**:  
- **10.2.1** Stworzyć `src/components/schedule/__tests__/ScheduleExport.test.tsx`  
- **10.2.2** Test 1: CSV zawiera poprawne limity  
- **10.2.3** Test 2: PDF rendering z quarterlyMax  
- **10.2.4** Testy manualne  

**Akceptacja**:  
- Testy przechodzą 