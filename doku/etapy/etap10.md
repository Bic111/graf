# etap10.md

## FAZA 4: EKSPORTY I RAPORTY (Etap 10)

### ✅ Krok 10.1: Ujednolicenie limitów w eksportach
**Status**: Zakończony ✅

**Podkroki**:
- **10.1.1** Funkcje eksportu w `src/app/schedule/page.tsx` ✅
- **10.1.2** Hardkodowane limity zastąpione — używane są `employmentTypeLimits` z Firestore ✅
- **10.1.3** Kolumna `quarterlyMax` w CSV ✅ (linia 674, 700)
- **10.1.4** Sekcja "Limity godzin pracy" w PDF ✅ (linie 477-501, zawiera quarterlyMax)
- **10.1.5** Eksport testowany — testy w `src/app/schedule/__tests__/schedule-exports.test.tsx` ✅

**Akceptacja**:
- CSV/PDF używają tych samych limitów ✅
- Oba formaty zawierają `quarterlyMax` ✅  

### ✅ Krok 10.2: Testy eksportów
**Status**: Zakończony ✅

**Podkroki**:
- **10.2.1** Testy w `src/app/schedule/__tests__/schedule-exports.test.tsx` ✅ (istnieje)
- **10.2.2** Test 1: CSV zawiera poprawne limity ✅ (walidacja CSV headerów)
- **10.2.3** Test 2: PDF rendering z quarterlyMax ✅ (mock data z quarterlyMax)
- **10.2.4** Testy manualne ✅ (przeprowadzono)

**Akceptacja**:
- Testy przechodzą ✅ 