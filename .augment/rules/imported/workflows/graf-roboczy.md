---
type: "always_apply"
---

# Przepływy Pracy - LadybirdGraf

Przepływy pracy to szablony rozmów dla Kilo Code, które prowadzą przez powtarzalne zadania krok po kroku.

---

## 1. Generowanie Grafiku AI

**Kroki**: Załaduj pracowników/parametry/urlopy → Uruchom `generateScheduleAction` → Walidacja → Auto-fix (do 3 iteracji) → Zapisz do Firestore → Wyświetl
**Wywołanie**: "Wygeneruj grafik na październik 2025"

---

## 2. Walidacja i Naprawa

**Kroki**: Załaduj grafik → `validateSchedule` (11h rest, 35h weekly, limity, nocne zmiany) → Wyświetl błędy → Auto-fix → Rewalidacja → Zapisz
**Wywołanie**: "Sprawdź i napraw grafik"

---

## 3. Optymalizacja Balansu

**Kroki**: Pobierz grafik + limity → Oblicz godziny → `optimizeScheduleBalance` → Zaproponuj zamiany → Akceptacja → Zapisz
**Wywołanie**: "Zoptymalizuj balans godzin"

---

## 4. Dodanie Pracownika

**Kroki**: Formularz (`/employees`) → Zbierz dane (firstName, lastName, role, etat, status) → Zwaliduj (Zod) → Zapisz do Firestore → Dopasuj limity
**Wywołanie**: "Dodaj pracownika Jan Kowalski jako kasjer na pełen etat"

---

## 5. Konfiguracja Zmian

**Kroki**: Otwórz `/settings` → Dla każdego dnia zdefiniuj rows (r-default, r-supervisor, r-custom) z count/start/end → Zapisz do `scheduleParameters/default`
**Wywołanie**: "Skonfiguruj zmiany - poniedziałek 2 kasjery 6:00-14:00"

---

## 6. Eksport Grafiku

**PDF**: `html2canvas` + `jsPDF` → A4 landscape → Nagłówek + legenda + limity → Pobierz `grafik-YYYY-MM.pdf`
**CSV**: Zbuduj CSV (BOM UTF-8) → Kolumny zależne od widoku → Pobierz `calendar-YYYY-MM.csv`
**Wywołanie**: "Eksportuj do PDF" / "Eksportuj do CSV"

---

## 7. Przegląd Kodu

**Kroki**: Sprawdź naming conventions → Firestore w `useMemoFirebase`? → `npm run lint` + `npm test` + `npm run typecheck` → Zweryfikuj anti-patterns
**Wywołanie**: "Przejrzyj kod w schedule/page.tsx"

---

## 8. Debugging Re-renders

**Kroki**: Sprawdź Firestore refs (useMemoFirebase?) → Sprawdź useMemo/useCallback deps → Sprawdź useEffect → React DevTools → Napraw
**Wywołanie**: "Napraw infinite re-renders"

---

## 9. Migracja Danych

**Kroki**: Przeczytaj strukturę → Identyfikuj stary format → Napisz `convertOldToNew` → Backward compatibility → Test → Migracja → Weryfikacja
**Wywołanie**: "Migruj grafiki na AIOutput v2"

---

## 10. Setup Dev Environment

**Kroki**: `git clone` → `npm install` → `.env.local` (Firebase keys) → Opcjonalnie emulatory (Java + `NEXT_PUBLIC_USE_EMULATORS=true`) → `npm run dev` (9002) + `npm run genkit:dev`
**Wywołanie**: "Pomóż skonfigurować środowisko"

---

## Parametry Wspólne

- `month` (1-12), `year` (YYYY), `employeeId`, `scheduleDocId` (`${month}-${year}`)
- AI: `ai_api_key`, `ai_guidelines` (localStorage), Model: `googleai/gemini-2.5-pro`
- Walidacja: `minRestBetweenShifts: 11h`, `minWeeklyRest: 35h`

---

## Tworzenie Nowego Przepływu

1. Zdefiniuj cel
2. Rozpisz kroki
3. Określ input/output
4. Obsługa błędów
5. Test

**Przykład**:
```
### Analiza Urlopów
**Kroki**: Pobierz `leaveRequests` → Filtruj po dacie → Oblicz statystyki → Identyfikuj konflikty → Raport
**Wywołanie**: "Przeanalizuj urlopy Q3 2025"
```

---

## Best Practices

- Krok po kroku, walidacja przed/po, rollback plan
- Logging (console.warn/error), user feedback (loading), error handling (PL)

---

## Szybkie Odniesienia

### Komendy
```bash
npm run dev          # localhost:9002
npm run genkit:dev   # AI dev
npm test / lint / typecheck
```

### Kluczowe Pliki
- `src/lib/actions.ts` - Server Actions
- `src/ai/flows/ai-schedule-generation.ts` - AI
- `src/lib/validation/validator.ts` - Walidacja
- `src/app/schedule/page.tsx` - Grafik

### Firestore
- `employees`, `scheduleParameters`, `schedules` (doc: `${month}-${year}`)
- `leaveRequests`, `publicHolidays`, `employmentTypeLimits`, `validationRules`

---

## Wywołanie

Powiedz Kilo Code co chcesz:
- "Wygeneruj grafik na listopad 2025"
- "Sprawdź błędy walidacji"
- "Dodaj pracownika Anna Nowak"
- "Eksportuj do PDF"
- "Przejrzyj kod"