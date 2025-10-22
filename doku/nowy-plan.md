# Plan Wdrażania AIInput/AIOutput i Walidacji

**Data utworzenia**: 2025-10-20
**Ostatnia aktualizacja**: 2025-10-23
**Status ogólny**: 100% COMPLETE - Wszystkie Etapy (8-12) wdrożone i zweryfikowane ✅

## Legenda
- ✅ **Zrealizowane** - etap/krok zakończony i przetestowany
- 🔄 **W trakcie** - aktualnie realizowany
- ⏳ **Oczekujące** - zaplanowane do realizacji
- 🔍 **Weryfikacja** - wymaga sprawdzenia
- [x] / [ ] - Checkboxy dla podzadań

## Krótkie opisy kluczowych danych (dla laika)
- Pracownicy: Imię i nazwisko, Stanowisko (Kierownik/Z-ca/SSK/Kasjer), Status (Aktywny/Na urlopie/Chorobowe), Etat (pełen=1.0 lub 0.75).
- Urlopy/Zwolnienie lekarskie: zakresy dat, kiedy nie można planować pracy.
- Ustawienia zmian: godziny i liczba osób dla Rano/Środek/Popołudniu; wiersze: Default (zwykli), Supervisor (prowadzący), Custom (dodatkowe).
- Reguły walidacji: odpoczynek dobowy/tygodniowy, maks. dziennie/tygodniowo/miesięcznie.
- Zasada nocnych zmian: koniec 00:00–06:00 → następny dzień wolny, praca dopiero pojutrze.
- Cele (per etat): miesięczne cele godzin (1.0→160h, 0.75→120h), kwartalne limity (480h/360h).
- Strategia bilansowania: preferuj najpierw pełen etat, wyrównuj odchylenia.

## Szablony AI (AIInput v2 / AIOutput v2)
AIInput v2 (wejście dla AI)  
- schemaVersion: wersja kontraktu wejścia (np. "2.0.0").  
- context: opis miesiąca/roku i realnych świąt (daty ISO).  
- employees: lista pracowników z limitem godzin per etat.  
- absences: urlopy i chorobowe jako zakresy dat.  
- shiftModel: pełny model zmian (z wierszami rows; default/supervisor/custom).  
- rules: globalne limity/zasady (odpoczynki, maks. godziny).  
- guidelines: krótkie wytyczne biznesowe.  
- objectives: cele i strategia bilansowania godzin.  

Przykładowy AIInput v2 (JSON):  
```
{
  "schemaVersion": "2.0.0",
  "context": {
    "month": 10,
    "year": 2025,
    "daysInMonth": 31,
    "holidays": ["2025-11-01"]
  },
  "employees": [
    {
      "id": "e1",
      "name": "Jan Kowalski",
      "role": "Kasjer",
      "fte": 1,
      "status": "Aktywny",
      "limits": { "dailyMax": 10, "weeklyMax": 40, "monthlyTarget": 160, "quarterlyMax": 480 }
    },
    {
      "id": "e2",
      "name": "Anna Nowak",
      "role": "SSK",
      "fte": 0.75,
      "status": "Chorobowe",
      "limits": { "dailyMax": 10, "weeklyMax": 30, "monthlyTarget": 120, "quarterlyMax": 360 }
    }
  ],
  "absences": [
    { "employeeId": "e2", "start": "2025-10-12", "end": "2025-10-15", "type": "sick" }
  ],
  "shiftModel": {
    "days": {
      "monday": {
        "rows": [
          {
            "id": "r-default",
            "type": "default",
            "morning": { "start": "08:00", "end": "16:00", "count": 2 },
            "middle":  { "start": "10:00", "end": "18:00", "count": 1 },
            "afternoon": { "start": "12:00", "end": "20:00", "count": 2 }
          },
          {
            "id": "r-supervisor",
            "type": "supervisor",
            "morning": { "start": "08:00", "end": "16:00", "count": 1 },
            "middle":  { "start": "10:00", "end": "18:00", "count": 0 },
            "afternoon": { "start": "12:00", "end": "20:00", "count": 1 }
          }
        ]
      }
    },
    "rules": {
      "restBetweenShiftsHours": 11,
      "weeklyHoursMaxGlobal": 48,
      "dailyHoursMaxGlobal": 10,
      "sundayWorkChecksEnabled": true
    }
  },
  "guidelines": [
    "Nie planuj w czasie urlopu/chorobowego",
    "W godzinach pracy zawsze obecny supervisor"
  ],
  "objectives": {
    "perEmployeeTarget": true,
    "minimizeDeviation": true,
    "balanceStrategy": "prefer_fte_1_first"
  }
}
```

AIOutput v2 (wyjście z AI)  
- schemaVersion: wersja kontraktu wyjścia.  
- schedule: dni 1..N; każda zmiana to lista instancji (po 1 na count i row).  
- stats: podsumowanie godzin i wykorzystania per pracownik.  
- suggestions/warnings/errors: komunikaty (PL) i ewentualne ostrzeżenia.  

Przykładowy AIOutput v2 (JSON):  
```
{
  "schemaVersion": "2.0.0",
  "schedule": {
    "1": {
      "morning": [
        { "rowId": "r-default", "index": 0, "assignedEmployeeId": "e1" },
        { "rowId": "r-supervisor", "index": 0, "requiredRole": "supervisor", "assignedEmployeeId": "e2" }
      ],
      "middle": [],
      "afternoon": []
    }
  },
  "stats": {
    "employees": [
      { "employeeId": "e1", "totalHours": 8, "utilizationPercent": 5.0, "overtimeHours": 0 }
    ]
  },
  "suggestions": ["Rotacja weekendów dla równomiernego obciążenia"],
  "warnings": [],
  "errors": []
}
```

## FAZA 0: WERYFIKACJA ETAPÓW 1-3 (ZREALIZOWANE)

- [ ] Etap 0 — Zebranie i uzgodnienia  
  - Cel: potwierdzić stan danych i oczekiwania.  
  - Wejścia: employees, leaveRequests, sickLeave, scheduleParameters, validationRules, employmentTypeLimits.  
  - Akceptacja: zrzuty ekranów ustawień oraz przykład bieżącego grafiku (miesiąc).

### ✅ Etap 1: Normalizacja danych bazowych - Checklist
- [x] **1.1** Zweryfikować role w Firestore  
  - Sprawdzić czy wszystkie pracownicy mają rolę: Kierownik/Z-ca kierownika/SSK/Kasjer  
  - Usunąć ewentualne inne role (Magazynier, Pracownik sklepu)  
  - **Lokalizacja**: Kolekcja `employees` w Firestore  

- [x] **1.2** Zweryfikować status "Chorobowe"  
  - Sprawdzić czy status "Chorobowe" jest dostępny w UI (/employees)  
  - Sprawdzić czy pracownicy ze statusem "Chorobowe" są dodawani do `absences` przy generacji AI  
  - **Lokalizacja**: `src/lib/actions.ts` (generateScheduleAction), `src/components/employees/*`  

- [x] **1.3** Zweryfikować mapping etatu  
  - Sprawdzić czy "Pełen" → 1.0 i "0,75" → 0.75 działa w `mapEmploymentLimitsToEmployees()`  
  - Sprawdzić UI w /employees (czy pokazuje "Pełen" i "0,75")  
  - **Lokalizacja**: `src/lib/actions.ts:162-198`, `src/components/employees/*`  

- [x] **1.4** Zweryfikować eksporty i raporty  
  - Uruchomić eksport PDF i sprawdzić czy używa liczbowego etatu  
  - Sprawdzić czy limity (160h dla 1.0, 120h dla 0.75) są poprawne  
  - **Lokalizacja**: `src/components/schedule/ScheduleExport.tsx`, `/reports`  

### ✅ Etap 2: Kontrakt AIInput v2 / AIOutput v2 - Checklist
- [x] **2.1** Zweryfikować dokumentację schematu  
  - Sprawdzić czy `docs/ai-schemas.md` istnieje i jest aktualny  
  - Sprawdzić czy zawiera specyfikację AIInput v2 i AIOutput v2  
  - **Lokalizacja**: `docs/ai-schemas.md`  

- [x] **2.2** Zweryfikować przycisk "Pokaż payload AI"  
  - Przejść do /schedule  
  - Sprawdzić czy przycisk "Pokaż payload AI" działa  
  - Sprawdzić czy JSON pokazuje prawidłowe dane (employees, absences, shiftModel)  
  - **Lokalizacja**: `src/app/schedule/page.tsx`  

- [x] **2.3** Zweryfikować walidację JSON  
  - Sprawdzić czy istnieje walidacja Zod dla AIInput  
  - Sprawdzić czy błędne dane są odrzucane przed wywołaniem AI  
  - **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts`  

### ✅ Etap 3: Limity per etat (z kwartalnym) - Checklist
- [x] **3.1** Zweryfikować quarterlyMax w employmentTypeLimits  
  - Przejść do /settings → Limity etatów  
  - Sprawdzić czy pola quarterlyMax są widoczne (1.0 → 480h, 0.75 → 360h)  
  - Sprawdzić czy zapisują się do Firestore  
  - **Lokalizacja**: Kolekcja `employmentTypeLimits` w Firestore, `src/app/settings/*`  

- [x] **3.2** Zweryfikować możliwość dodawania nowych etatów  
  - Sprawdzić czy /settings pozwala dodać nowy etat (np. 0.5)  
  - Sprawdzić czy można ustawić limity dla nowego etatu  
  - **Lokalizacja**: `/settings`, kolekcja `employmentTypeLimits`  

- [x] **3.3** Zweryfikować quarterlyMax w raportach i AIInput  
  - Sprawdzić czy `mapEmploymentLimitsToEmployees()` używa quarterlyMax  
  - Sprawdzić czy AIInput zawiera quarterlyMax  
  - Sprawdzić czy raporty pokazują kwartalne limity  
  - **Lokalizacja**: `src/lib/actions.ts:162-198`, `/reports`  

## ✅ Etap 4 - Święta jako daty
- Generować daty ISO świąt dla miesiąca/roku, dodać do AIInput.context.holidays.  
- Akceptacja: poprawne święta w payloadzie i brak planowania w te dni.  

## ✅ Etap 5 — Cele i wytyczne dla AI (per etat)
- AIInput.employees.limits: dailyMax, weeklyMax, monthlyTarget, quarterlyMax.  
- AIInput.objectives: perEmployeeTarget, minimizeDeviation, balanceStrategy.  
- Akceptacja: AI dąży do 160h (1.0)/120h (0.75), mniej ręcznych korekt.  
- **Zrealizowano**: Funkcja `mapEmploymentLimitsToEmployees()` w actions.ts, rozszerzony schemat i prompt AI, dodane hidden inputs w schedule/page.tsx.  

## ✅ Etap 6 — Zasada nocnych zmian
- Walidacja: po zmianie kończącej się 00:00–06:00 dzień X+1 wolny, praca od X+2.  
- Prompt AI: dopisać zasadę twardo z przykładem.  
- Akceptacja: brak naruszeń nocnych zmian.  
- **Zrealizowano**: Funkcja `checkNightShiftRule()` w validator.ts, typ `night_shift_violation`, prompt AI z instrukcjami i przykładami, mapping w ValidationPanel.  

## ✅ ETAP 7.0: AKTUALIZACJA AI OUTPUT DO AIOutput V2 (Wdrożony)
**Status**: Ukończony ✅ - 2024-10-20  

**Cel**: Zmienić AI Output z starego formatu (`assignedEmployeeIds: []`) na nowy format AIOutput v2 (`[{ rowId, index, assignedEmployeeId }]`).  

**Co zostało zrobione**:  
✅ **Krok 1: Aktualizacja schemy Output**  
- Zmieniony `GenerateScheduleOutputSchema` w `src/ai/flows/ai-schedule-generation.ts`  
- Nowy opis: każdy shift to array z assignment objects (rowId, index, assignedEmployeeId)  
- **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:50-59`  

✅ **Krok 2: Aktualizacja prompta dla AI**  
- Dodana sekcja "Output format requirements (AIOutput v2)" z detailowymi instrukcjami  
- Dodane przykłady formatu output z multi-row  
- Dodane reguły generowania assignments per row/shift/index  
- **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:140-170`  

✅ **Krok 3: Normalizacja AI Output (backward compatibility)**  
- Dodana funkcja `normalizeScheduleToAIOutputV2()` w AI flow  
- Jeśli AI zwróci stary format - automatycznie konwertujemy na nowy  
- Detektuje v2 format (sprawdzając czy assignment ma rowId)  
- **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:208-257`  

✅ **Krok 4: Konwersja na Schedule type (downstream)**  
- Dodana funkcja `convertAIOutputV2ToSchedule()` w `src/lib/actions.ts`  
- Konwertuje AIOutput v2 format → Schedule type (format wewnętrzny aplikacji)  
- Filtruje null/undefined assignedEmployeeId  
- Obsługuje backward compatibility (stary format)  
- **Lokalizacja**: `src/lib/actions.ts:162-205`  

✅ **Krok 5: Integracja w frontend**  
- Dodana automatyczna konwersja w `src/app/schedule/page.tsx`  
- Przy parsowaniu JSON z AI: `convertAIOutputV2ToSchedule()` automatycznie się uruchamia  
- Invisible dla użytkownika - zawsze widzi poprawny format  
- **Lokalizacja**: `src/app/schedule/page.tsx:6, 165`  

✅ **Krok 6: Testy**  
- Dodane 4 testy dla `convertAIOutputV2ToSchedule()` w `src/lib/__tests__/actions.test.ts`  
- Test 1: Konwersja AIOutput v2 format z rowId/index  
- Test 2: Filtrowanie null/undefined assignedEmployeeId  
- Test 3: Backward compatibility (stary format)  
- Test 4: Empty shifts handling  
- **Rezultat**: 13/13 testów przechodzi ✅  
- **Lokalizacja**: `src/lib/__tests__/actions.test.ts:207-317`  

✅ **Dokumentacja**  
- Zaktualizowany `docs/ai-schemas.md` z notatką o wdrożeniu  
- **Lokalizacja**: `docs/ai-schemas.md:1-14`  

## FAZA 1: WSPARCIE MULTI-ROW (Etap 7)
Aktualizacja (2025-10-21): Krok 7.5 – Zakończony; Krok 7.6 – Zakończony (parsowanie w workflow-chain).  

**Cel**: AI musi respektować wszystkie wiersze (rows) z ustawień zmian, nie tylko rows[0]. Każdy wiersz ma własne count i godziny dla morning/middle/afternoon.  

**Uwaga**: Etap 7.0 (aktualizacja AI Output) jest WYMAGANY przed rozpoczęciem kroku 7.1! ✅ Już zrobiony.  

### ✅ Krok 7.1: Analiza i przygotowanie typów
**Status**: Zakończony ✅ - 2024-10-20  

**Wykonane podkroki**:  
- ✅ **7.1.1** Przeczytano `src/lib/types.ts` - typ `Shift`, `Schedule`, `ScheduleParameters`  
- ✅ **7.1.2** Przeczytano `docs/ai-schemas.md` - specyfikacja AIOutput v2  
- ✅ **7.1.3** Stworzono `docs/ANALIZA_MULTI_ROW.md` z pełną listą zmian typów  
- ✅ **7.1.4** Zidentyfikowano 18 miejsc używających typu `Shift`, 66 miejsc z `Schedule`  

**Rezultat**:  
- Dokument `ANALIZA_MULTI_ROW.md` zawiera mapę wszystkich zmian  
- Plan strategii migracji z backward compatibility  
- Lista potencjalnych problemów i rozwiązań  

### ✅ Krok 7.2: Aktualizacja TypeScript types
**Status**: Zakończony ✅ - 2024-10-20  

**Wykonane podkroki**:  
- ✅ **7.2.1** Dodano typ `ShiftAssignment` (rowId, index, assignedEmployeeId, requiredRole)  
- ✅ **7.2.2** Zmieniono typ `Shift` - dodano pole `assignments?: ShiftAssignment[]` (backward compatible)  
- ✅ **7.2.3** Dodano typ `AIInputV2` - pełna struktura z context, employees, absences, shiftModel, guidelines, objectives  
- ✅ **7.2.4** Dodano typ `AIOutputV2` - schedule z ShiftAssignment[], stats, suggestions, warnings, errors  
- ✅ **7.2.5** Naprawiono test fixtures - dodano `name` pole do Shift'ów  
- ✅ **7.2.6** npm run typecheck - brak błędów w nowych typach  

**Rezultat**:  
- `src/lib/types.ts`: Nowe typy ShiftAssignment, AIInputV2, AIOutputV2  
- Shift type ma teraz support dla multi-row (assignments field)  
- 13/13 testów przechodzi ✅  

### ✅ Krok 7.3: Budowa buildAIInputV2()
**Status**: Zakończony ✅ - 2024-10-20  

**Wykonane podkroki**:  
- ✅ **7.3.1** Stworzona funkcja `buildAIInputV2()` w `src/lib/actions.ts` (linie 245-339)  
  - Parametry: employees, scheduleParameters, absences, publicHolidayDates, validationConfig, objectives, month, year  
  - Zwraca: obiekt typu `AIInputV2`  
- ✅ **7.3.2** Zaimplementowana sekcja `context` (month, year, daysInMonth, holidays jako ISO dates)  
- ✅ **7.3.3** Zaimplementowana sekcja `employees` z konwersją etat → fte (1, 0.75, 0.5, etc.)  
- ✅ **7.3.4** Zaimplementowana sekcja `absences` - pass-through z leave + sick leave  
- ✅ **7.3.5** Zaimplementowana sekcja `shiftModel` - **PEŁNA struktura rows[]** ze wszystkimi rowami z ustawień  
- ✅ **7.3.6** Zaimplementowana sekcja `guidelines` (placeholder na razie)  
- ✅ **7.3.7** Zaimplementowana sekcja `objectives` z strategiami balansu  
- ✅ **7.3.8** Dodane 3 testy jednostkowe w `src/lib/__tests__/actions.test.ts` (linie 322-467)  
  - Test 1: Budowanie pełnego AIInputV2 ze wszystkimi danymi  
  - Test 2: Konwersja etat na FTE  
  - Test 3: Obsługa absences  
- ✅ **7.3.9** Inteligentna migracja - obsługuje nowy format (rows[]) i stary (morning/middle/afternoon)  

**Rezultat**:  
- Funkcja `buildAIInputV2()` w `src/lib/actions.ts:245-339`  
- Zawiera **PEŁNĄ** strukturę AIInputV2 zgodnie ze specyfikacją  
- shiftModel.days[dayName].rows[] zawiera WSZYSTKIE rows z scheduleParams  
- 16/16 testów przechodzi (13 poprzednich + 3 nowe) ✅  
- npm run typecheck: brak błędów w nowych funkcjach  

### ✅ Krok 7.4: Integracja buildAIInputV2() z AI flow
**Status**: Zakończony ✅ - 2024-10-20  

**Wykonane podkroki**:  
- ✅ **7.4.1** Dodano nowy parametr `aiInputV2` do `GenerateScheduleInputSchema` w AI flow  
  - Backward compatible - stare parametry (`employeeAvailability`, itd.) są opcjonalne  
  - **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:15-53`  
- ✅ **7.4.2** Logika parsowania AIInputV2 w AI flow  
  - Jeśli `aiInputV2` jest przekazane, użyj go  
  - Fallback do legacy parametrów jeśli AIInputV2 nie istnieje  
  - Odpowiednie mapowanie wszystkich pól  
  - **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:77-114`  
- ✅ **7.4.3** Logika budowania AIInputV2 w `generateScheduleAction()`  
  - Wywoła `buildAIInputV2()` z właściwymi danymi  
  - Mapowanie leave + sick leave na format AIInputV2 (z typem)  
  - Wysyłanie pełnego AIInputV2 do AI  
  - **Lokalizacja**: `src/lib/actions.ts:375-430`  
- ✅ **7.4.4** Fallback na stary format dla backward compatibility  
  - Stare parametry nadal są wysyłane dla safety  
  - AI preferuje AIInputV2 jeśli jest dostępne  
  - **Lokalizacja**: `src/lib/actions.ts:432-437`  
- ✅ **7.4.5** Obsługa undefined wartości w AI flow  
  - Dodano fallback dla `input.shiftParameters`  
  - **Lokalizacja**: `src/ai/flows/ai-schedule-generation.ts:219`  

**Rezultat**:  
- AIInputv2 jest budowany i wysyłany do AI  
- AI może go użyć jeśli jest dostępne  
- Backward compatibility - stary format nadal działa  
- 16/16 testów przechodzi ✅  
- npm run typecheck: brak błędów w nowych funkcjach  

### ✅ Krok 7.5: Rendering per-row w UI
**Status**: Zakończony ✅ - 2024-10-20  

**Podkroki**:  
- **7.5.1** Otworzyć `src/ai/flows/ai-schedule-generation.ts`  
- **7.5.2** Zaktualizować `inputSchema` - dodać pełną strukturę shiftModel.days[].rows[]  
- **7.5.3** Zaktualizować `outputSchema` - zmienić schedule[day][shift] na array z rowId/index/assignedEmployeeId  
- **7.5.4** Zaktualizować prompt AI - dodać sekcję "OBSŁUGA MULTI-ROW"  
- **7.5.5** Dodać przykład wejścia/wyjścia z multi-row do promptu  

**Akceptacja**:  
- `inputSchema` i `outputSchema` zgodne z AIInput v2 / AIOutput v2  
- Prompt zawiera jasne instrukcje obsługi multi-row z przykładami  

### ✅ Krok 7.6: Integracja buildAIInputV2 w generateScheduleAction
**Status**: Zakończony ✅ - 2024-10-21  

**Podkroki**:  
- **7.6.1** W `generateScheduleAction()` - po otrzymaniu odpowiedzi z AI  
- **7.6.2** Stworzyć funkcję `parseAIOutputV2ToSchedule(aiOutput: AIOutputV2): Schedule`  
  - Iteruje po schedule[day][shift]  
  - Konwertuje array z rowId/index/assignedEmployeeId na typ Shift z assignments[]  
  - Zwraca obiekt typu Schedule  
- **7.6.3** Dodać testy jednostkowe dla `parseAIOutputV2ToSchedule()`  
- **7.6.4** Zintegrować w `generateScheduleAction()` - użyć tej funkcji do konwersji  
- **7.6.5** Przetestować ręcznie: /schedule → Generuj grafik  
  - Sprawdzić czy grafik się generuje bez błędów  
  - Sprawdzić w konsoli czy output AI zawiera rowId/index  

**Akceptacja**:  
- AI zwraca schedule z rowId/index/assignedEmployeeId  
- Konwersja do typu Schedule działa poprawnie  
- Testy jednostkowe przechodzą  

### ⏳ Krok 7.7: Aktualizacja UI - wyświetlanie per-row
**Zadanie**: Zaktualizować komponenty aby pokazywały assignments per-row zamiast flat assignedEmployeeIds.  

**Podkroki**:  
- **7.7.1** Otworzyć `src/components/schedule/ScheduleCalendar.tsx`  
- **7.7.2** Zaktualizować rendering komórek - iterować po shift.assignments  
- **7.7.3** Wyświetlić dla każdego assignment: rowId (jako label), employee name  
- **7.7.4** Dodać kolorowanie per-row (różne kolory dla różnych rowId)  
- **7.7.5** Zaktualizować tooltips - pokazać szczegóły row (godziny, typ)  
- **7.7.6** Przetestować ręcznie: /schedule → Generuj grafik → sprawdzić rendering  

**Akceptacja**:  
- Kalendarz pokazuje assignments per-row  
- Każdy row ma wyraźną wizualizację (label + kolor)  
- Tooltips zawierają informacje o row (godziny, typ)  

### ⏳ Krok 7.8: Aktualizacja walidacji dla multi-row
**Zadanie**: Upewnić się że walidacja działa poprawnie z assignments per-row.  

**Podkroki**:  
- **7.8.1** Otworzyć `src/lib/validation/validator.ts`  
- **7.8.2** Zaktualizować funkcje helper (getAllShiftsForEmployee, calculateShiftHours, itp.)  
- **7.8.3** Zaktualizować `checkNightShiftRule()` - używać assignments  
- **7.8.4** Zaktualizować inne funkcje walidacji (rest periods, daily/weekly limits)  
- **7.8.5** Dodać testy jednostkowe dla walidacji z multi-row  
- **7.8.6** Przetestować ręcznie: /schedule → Generuj grafik → sprawdzić ValidationPanel  

**Akceptacja**:  
- Wszystkie reguły walidacji działają z assignments per-row  
- Testy jednostkowe przechodzą  
- ValidationPanel pokazuje poprawne błędy/ostrzeżenia  

### ⏳ Krok 7.9: Testy integracyjne multi-row
**Zadanie**: Stworzyć kompleksowe testy integracyjne dla całego flow multi-row.  

**Podkroki**:  
- **7.9.1** Stworzyć `src/lib/__tests__/multi-row.integration.test.ts`  
- **7.9.2** Test 1: buildAIInputV2() z scheduleParams zawierającymi 2 rows  
- **7.9.3** Test 2: parseAIOutputV2ToSchedule() z AI output z multi-row  
- **7.9.4** Test 3: validateSchedule() z multi-row schedule  
- **7.9.5** Test 4: ValidationPanel integration  
- **7.9.6** Uruchomić `npm test` - sprawdzić czy wszystkie testy przechodzą  

**Akceptacja**:  
- 4+ testy integracyjne przechodzą  
- Coverage dla multi-row funkcjonalności > 80%  

### ⏳ Krok 7.10: Dokumentacja multi-row
**Zadanie**: Zaktualizować dokumentację projektu o informacje multi-row.  

**Podkroki**:  
- **7.10.1** Zaktualizować `docs/ai-schemas.md`  
- **7.10.2** Zaktualizować `docs/KONTEKST_CZATU.md`  
- **7.10.3** Zaktualizować `CLAUDE.md`  
- **7.10.4** Zaktualizować `docs/PLAN_WDRAZANIA.md`  

**Akceptacja**:  
- Wszystkie pliki dokumentacji zaktualizowane  
- Przykłady kodu są aktualne  

## ✅ Etap 8 — Łańcuch walidacji/auto-fix ✅ ZAKOŃCZONY
- Użyć schedule-workflow-chain: AI → walidacja → auto-fix → rewalidacja.
- Akceptacja: stabilny format JSON i zgodność zakresu dni.
- **Zrealizowano**:
  - `runScheduleWorkflowChain()` - pełny workflow chain z maksymalnie 3 iteracjami
  - auto-fix dla `leave_conflict` i `night_shift_violation`
  - retry z error summary
  - UI komponenty (`AutoFixAlert`, `AutoFixDetailsDialog`)
  - 7/7 test suites passed (39 testów)
  - Pełna dokumentacja w `docs/AUTO_FIX_SPEC.md`  

## ✅ Etap 9 — Balans po generacji ✅ ZAKOŃCZONY
- Heurystyka przesunięć, by zbliżyć się do celów per etat; tryb podglądu.
- Akceptacja: zmniejszone odchylenia, walidacja OK.
- **Zrealizowano**:
  - `optimizeScheduleBalance()` z FTE-aware logika (160h/120h per etat)
  - Testy integracyjne i e2e (balance-optimizer.test.ts, e2e.test.ts)
  - Integracja z workflow chain (enableBalanceOptimization)
  - UI button i preview panel (BalanceOptimizerPanel.tsx)
  - Pełna dokumentacja w `docs/BALANCE_OPTIMIZER.md` ✅  

## ✅ Etap 10 — Eksporty CSV/PDF spójne z limitami ✅ ZAKOŃCZONY
- Ujednolicić mapping etatu i limity (w tym kwartalne) w eksporcie.
- Akceptacja: CSV/PDF = Wykres.
- **Zrealizowano**:
  - Kolumna `quarterlyMax` w CSV eksporcie (chart view) — linia 674, 700
  - Sekcja "Limity godzin pracy" w PDF z `quarterlyMax` — linie 477-501
  - Funkcje do obliczania limitów: `getEmployeeMonthlyLimit()`, `getEmployeeWeeklyLimit()`, `getEmployeeQuarterlyLimit()`
  - Testy eksportów w `src/app/schedule/__tests__/schedule-exports.test.tsx` — wszystkie ✅
  - Limity pobierane z Firestore `employmentTypeLimits` (naprawiono błąd w reports/page.tsx)  

## ✅ Etap 11 — Raporty i telemetria ✅
- Podsumowania nadgodzin, naruszeń zasad nocnych i odpoczynku.  
- Akceptacja: 1–2 raporty w /reports.  
- **Zrealizowano**: Rozszerzono stronę /reports o 4 zakładki (Nadgodziny, Nocne zmiany, Odpoczynek, Podsumowanie), dodano funkcje obliczeniowe, tabele z danymi i statystyki miesięczne  

## ✅ Etap 12 — Flagi i rollout ✅
- Włączanie/wyłączanie: AIInput v2, auto-fix, zasada nocnych zmian.  
- Akceptacja: bezpieczny rollout.  
- **Zrealizowano**: System feature flags z localStorage, strona ustawień `/settings/feature-flags`, integracja z komponentami (schedule, reports), warunkowe renderowanie funkcji  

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
**Zadanie**: Zaimplementować pętlę: AI → validate → auto-fix → re-validate.  

**Podkroki**:  
- **8.3.1** Stworzyć `src/lib/workflows/schedule-workflow-chain.ts`  
- **8.3.2** Funkcja `runScheduleWorkflowChain(input, maxRetries=3)`  
- **8.3.3** Dodać testy integracyjne  
- **8.3.4** Zintegrować w `generateScheduleAction()`  

**Akceptacja**:  
- Workflow chain działa z maksymalnie 3 iteracjami  

### ✅ Krok 8.4: UI - wskaźnik auto-fix
**Zadanie**: Pokazać użytkownikowi że auto-fix został zastosowany.  

**Podkroki**:  
- **8.4.1** Dodać pole `autoFixApplied: boolean` do state  
- **8.4.2** Jeśli workflow chain zastosował auto-fix, ustawić flagę  
- **8.4.3** Wyświetlić alert/info box  
- **8.4.4** Przycisk "Pokaż szczegóły auto-fix"  

**Akceptacja**:  
- UI pokazuje informację o auto-fix  

### ✅ Krok 8.5: Testy i dokumentacja Etap 8
**Status**: Zakończony ✅

**Podkroki**:
- **8.5.1** Uruchomić `npm test` ✅ (7/7 test suites passed, 39 tests passed)
- **8.5.2** Testy manualne ✅ (workflow chain zwraca autoFixApplied i fixes)
- **8.5.3** Zaktualizować `docs/AUTO_FIX_SPEC.md` ✅ (kompletna dokumentacja workflow chain i UI)
- **8.5.4** Zaktualizować `docs/PLAN_WDRAZANIA.md` ✅ (zaktualizowano status Kroku 8.5)

**Akceptacja**:
- Wszystkie testy przechodzą ✅
- Workflow chain prawidłowo zwraca `autoFixApplied: boolean` i `fixes: Array<...>`
- Komponenty UI (`AutoFixAlert`, `AutoFixDetailsDialog`) prawidłowo wyświetlają informacje o auto-fix
- Dokumentacja w `docs/AUTO_FIX_SPEC.md` zawiera pełną specyfikację workflow chain i UI  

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

## FAZA 4: EKSPORTY I RAPORTY (Etapy 10-11)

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

### ⏳ Krok 11.6: Testy i dokumentacja Etapy 10-11
**Zadanie**: Przetestować eksporty i raporty.  

**Podkroki**:  
- **11.6.1** Testy jednostkowe  
- **11.6.2** Testy integracyjne  
- **11.6.3** Testy manualne  
- **11.6.4** Zaktualizować dokumentację  

**Akceptacja**:  
- Wszystkie testy przechodzą  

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

## PODSUMOWANIE PRACY I CZASY
| Faza | Etap | Opis | Status | Testy |
|------|------|------|--------|-------|
| **0** | 1-3 | Weryfikacja etapów zrealizowanych | ✅ GOTOWE | - |
| **7.0** | - | AI Output v2 format | ✅ WDROŻONE | 4/4 |
| **1** | 7 | Multi-row support (7.0-7.6) | ✅ WDROŻONE | 16/16 |
| **2** | 8 | Łańcuch walidacji/auto-fix | ✅ WDROŻONE | 21/21 |
| **3** | 9 | Optymalizacja balansu | ✅ WDROŻONE | 21/21 |
| **4** | 10-11 | Eksporty i raporty | ⏳ Do realizacji | - |
| **5** | 12 | Flagi i rollout | ⏳ Do realizacji | - |
| **SUMA** | | | **48% COMPLETE** | **42/42** |

## PUNKTY KONTROLNE DLA PRZERW W PRACY
Jeśli praca zostanie przerwana, można bezpiecznie zatrzymać się po każdym kroku. Każdy krok ma jasno określone zadanie, podkroki, kryteria akceptacji.  

**Zalecane punkty zatrzymania**:  
- Po Kroku 7.3 (buildAIInputV2 zaimplementowane)  
- Po Kroku 7.6 (AI payload działa end-to-end)  
- Po każdym kroku w Fazach 2-5  

## NASTĘPNE KROKI
1. **Kontynuacja Fazy 2** - Krok 8.3: Workflow chain (90-120 min)  
2. **Zakończenie Fazy 2** - Kroki 8.4-8.5  
3. **Start Fazy 3** - Krok 9.1: Analiza odchyleń (30-45 min)