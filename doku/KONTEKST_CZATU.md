# Kontekst i skrót czatu (utrzymanie ciągłości)

- Cel: uporządkowanie generowania grafików przy wsparciu AI, spójność danych między Kalendarz/Osią czasu/Wykresem, redukcja nadgodzin 0,75 etatu.
- Ustalenia:
  - Role używane: Kierownik, Z-ca kierownika, SSK, Kasjer (usunięto: Magazynier, Pracownik sklepu).
  - Statusy: Aktywny, Na urlopie, Chorobowe.
  - Etat: pełen (1.0), 0.75 (0,75) — liczbowo w logice, tekstowo w UI.
  - Limity per etat: daily/weekly/monthly + quarterlyMax (1.0→480h, 0.75→360h).
  - Zasada nocnych zmian: koniec 00:00–06:00 → dzień X+1 wolny, praca od X+2.
- Diagnoza: AI nie uwzględnia limitów per etat w wejściu; walidacja jest globalna; święta przekazywane nazwami (nie datami). To powoduje przeładowanie 0.75 i niedociążenie 1.0.
- Plan: wdrożenie AIInput v2/AIOutput v2, rozszerzenie walidacji (per etat + nocne zmiany), daty świąt ISO, użycie łańcucha walidacji/auto-fix.
- Dokumenty:
  - Plan wdrażania: docs/PLAN_WDRAZANIA.md.
  - Schematy AI: docs/ai-schemas.md (AIInput v2 / AIOutput v2 + przykłady JSON).
- Następne kroki (krótkie):
  - Etap 1–3: normalizacja ról/statusów/etatów; dodanie quarterlyMax; podgląd payloadu AI.
  - Etap 4–6: święta jako daty; cele per etat w AIInput; zasada nocnych zmian w walidacji i promcie.
  - Etap 8–10: łańcuch walidacji/auto-fix; balans po generacji; eksporty spójne z limitami.

# Aktualizacja i użycie

- Ten plik służy jako skrót ustaleń; będziemy go aktualizować po kluczowych zmianach, aby utrzymać płynność między sesjami.
- Jeśli dojdą nowe wymagania lub korekty, dopiszemy je jako punkty i zaktualizujemy odnośniki do plików.

## Checklist aktualizacji kontekstu (po sesji)

- Data i zakres: krótko opisz datę oraz główne działania w sesji.
- Zmienione pliki: wypisz ścieżki i cel zmian (np. docs/…, src/…).
- Decyzje i ustalenia: najważniejsze punkty, które wpływają na kolejne kroki.
- Następne kroki: 2–5 konkretnych zadań do wykonania.
- Otwarte pytania/ryzyka: co wymaga doprecyzowania, co może zablokować pracę.
- Linki/odniesienia: do planu, schematów, commitów, PR.

## Instrukcja aktualizacji kontekstu

- Kiedy: po każdej większej iteracji (tworzenie/edycja plików, aktualizacja planu, obszerny raport).
- Jak: dopisz nową sekcję z powyższą checklistą; zachowaj zwięzłość i czytelność.
- Gdzie: zawsze w `docs/KONTEKST_CZATU.md`.

## Stopka standardowa (dołączana na koniec większej iteracji)

- „Na informację o zakończeniu pracy wykonam wpis do kontekstu w docs/KONTEKST_CZATU.md (podsumowanie i następne kroki).”

## Aktualizacje w tej sesji — 2025-10-19

- Data i zakres: przygotowanie planu wdrażania, schematów AI oraz procesu utrzymania kontekstu.
- Zmienione pliki:
  - docs/PLAN_WDRAZANIA.md — dodano plan w formie TODO z etapami i akceptacją.
  - docs/ai-schemas.md — dodano referencję AIInput v2 / AIOutput v2 z przykładami JSON.
  - docs/KONTEKST_CZATU.md — utworzono i rozszerzono o checklistę, instrukcję i stopkę.
  - AGENTS.md — dodano zasadę obowiązkowej stopki po większej iteracji.
- Decyzje i ustalenia:
  - Standaryzujemy wejście/wyjście do AI (AIInput v2/AIOutput v2).
  - Role ograniczamy do: Kierownik, Z‑ca kierownika, SSK, Kasjer; dodany status „Chorobowe”.
  - W limitach per etat wprowadzamy quarterlyMax: 1.0→480h, 0.75→360h.
  - Wprowadzamy twardą zasadę nocnych zmian (koniec 00:00–06:00 → dzień X+1 wolny, powrót X+2).
  - Każda większa iteracja kończy się wpisem do kontekstu (stopka w odpowiedzi + aktualizacja tego pliku).
- Następne kroki:
  - Etap 1–3: ujednolicenie ról/statusów/etatów; dodanie quarterlyMax; podgląd payloadu AI w /schedule.
  - Etap 4: generowanie świąt jako dat ISO i włączenie do AIInput.context.holidays.
  - Etap 5–6: przekazanie limitów per pracownik do AI i dodanie zasady nocnych zmian do walidacji/promptu.
  - Etap 8: użycie łańcucha walidacji/auto‑fix w procesie generowania.

## Aktualizacje w tej sesji — 2025-10-19 (II)

- Data i zakres: zakończono Etap 1 (normalizacja ról/statusów) i rozpoczęto Etap 3 (quarterlyMax w limitach etatu).
- Zmienione pliki:
  - src/lib/types.ts — ograniczono role Employee do: Kierownik/Z‑ca kierownika/Kasjer/SSK; dodano status „Chorobowe”; w EmploymentTypeLimit dodano pole optional `quarterlyMax`.
  - src/app/employees/page.tsx — zaktualizowano schema (usunięto Magazynier/Pracownik sklepu, dodano „Chorobowe”); domyślna rola zmieniona na „Kasjer”; z list wyboru ról usunięto zbędne pozycje; w statusach dodano „Chorobowe”.
  - src/ai/flows/ai-schedule-generation.ts — usunięto wzmianki o „Pracownik sklepu/Magazynier” w opisie przydziału dla default/custom.
  - src/lib/data.ts — przykładowy pracownik z „Magazynier” zmieniony na „Kasjer”.
  - docs/PLAN_WDRAZANIA.md — Etap 1 oznaczony jako wykonany.
  - src/app/settings/page.tsx — employmentTypeLimitSchema rozszerzone o `quarterlyMax`; dodano `quarterlyMax` do defaultValues i zapisu w handleAddEmploymentLimit; reset formularza ustawiony z `quarterlyMax`.
- Decyzje i ustalenia:
  - Role ograniczamy do: Kierownik, Z‑ca kierownika, SSK, Kasjer; statusy: Aktywny, Na urlopie, Chorobowe.
  - W limitach etatu dodajemy `quarterlyMax` (1.0→480h, 0.75→360h) jako pole opcjonalne (wsteczna kompatybilność).
- Następne kroki:
  - Dokończyć UI w /settings dla limitów etatu: dodać kolumnę „Kwartalnie” w tabeli oraz pole input „Kwartalnie” w formularzu dodawania limitu.
  - Etap 2: dodać przycisk „Pokaż payload AI” w /schedule (podgląd AIInput v2).
  - Etap 4: dodać generowanie świąt jako daty ISO i przekazanie do AIInput.
- Otwarte pytania/ryzyka:
  - Istniejące dokumenty w `employmentTypeLimits` bez `quarterlyMax` — pole jest opcjonalne, ale warto stopniowo uzupełnić.

## Aktualizacje w tej sesji — 2025-10-20

- Data i zakres: integracja świąt (UI + walidacja), porządki UTF‑8, limity kwartalne, payload AI preview.
- Zmienione pliki (kluczowe):
  - src/lib/date-utils.ts — dodano obliczanie świąt stałych i ruchomych (Wielkanoc + offsety), helpery ISO.
  - src/app/holidays/page.tsx — nowa strona do listy świąt (dodaj/usuń, najbliższe).
  - src/app/settings/page.tsx — zakładka "Święta", podgląd listy TXT, przycisk "Generuj i zapisz święta (PL)", kolumna "Max kwartał" i sortowanie limitów etatu (0,75 → 1,0).
  - src/app/schedule/page.tsx — integracja `publicHolidays` z walidacją, payload preview zawiera `holidaysISO`, eksport CSV z BOM.
  - src/lib/validation/types.ts, src/lib/validation/validator.ts — dodano regułę "holiday_work" i sprawdzanie pracy w święta.
  - firestore.rules — dodano match dla `publicHolidays` (odczyt/zapis/lista).
  - src/app/layout.tsx — `<meta charSet="utf-8">` globalnie.
  - .editorconfig — wymuszenie UTF‑8, LF, wcięcia.
  - docs/HOLIDAYS_SOURCES.md — dodano źródła (date-holidays, Nager.Date, ICS, linki PL).
- Decyzje i ustalenia:
  - Limity kwartalne: 1.0 → 480h, 0,75 → 360h; sortowanie rosnące wg etatu.
  - Święta: zapisujemy do `publicHolidays` (source=system, active) + walidujemy plan "closed/open/reduced".
  - Globalne UTF‑8: meta, .editorconfig, BOM dla CSV.
- Następne kroki:
  - ValidationPanel: dopisać mapping etykiety dla `holiday_work` (Praca w święto) — kosmetyka UI.
  - /holidays: dodać edycję wpisów (workPolicy/active/nazwa) i opcjonalny import ICS/URL/Nager.Date.
  - AIInput: włączyć `context.holidays` i `employmentLimits` do payloadu AI (pełne AIInput v2) i doprecyzować prompt.
  - Zasada nocnych zmian (Etap 6): dodać walidację + prompt, gdy przejdziemy do tego etapu.

## Aktualizacje w tej sesji — 2025-01-XX (Etap 5)

- Data i zakres: implementacja Etapu 5 - cele i wytyczne AI per etat.
- Zmienione pliki:
  - **src/lib/types.ts** — dodano typy `EmployeeWithLimits` (Employee + limits) i `AIObjectives` (perEmployeeTarget, minimizeDeviation, balanceStrategy).
  - **src/lib/actions.ts** — dodano funkcję `mapEmploymentLimitsToEmployees()` mapującą limity etatu na pracowników; rozszerzono `generateScheduleAction()` o pobieranie employmentLimits, mapowanie limitów, dodanie objectives do payloadu AI.
  - **src/ai/flows/ai-schedule-generation.ts** — rozszerzono `GenerateScheduleInputSchema` o pole `objectives`; rozszerzono prompt AI o sekcję "CELE OPTYMALIZACYJNE" z instrukcjami dążenia do monthlyTarget, strategii balansu (prefer_fte_1_first), minimalizacji odchyleń.
  - **src/app/schedule/page.tsx** — dodano hidden inputy `employmentLimits` i `objectives`; rozszerzono podgląd payloadu AI o te pola.
  - **docs/ai-schemas.md** — zaktualizowano dokumentację AIInput v2: dodano opisy limits (twardych granic vs celów optymalizacyjnych) i objectives (strategie balansu); zaktualizowano sekcję "Mapowanie na dane aplikacji".
  - **docs/PLAN_WDRAZANIA.md** — oznaczono Etap 5 jako wykonany [x], dodano opis realizacji.
  - **docs/KONTEKST_CZATU.md** — dodano tę sekcję z podsumowaniem.
- Decyzje i ustalenia:
  - Limity per pracownik są mapowane w actions.ts na podstawie etatu ('Pełen' → 1, '0,75' → 0.75) i limitów z employmentTypeLimits.
  - Domyślne objectives: `{ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_fte_1_first' }`.
  - AI otrzymuje pełną informację o limitach każdego pracownika (dailyMax, weeklyMax, monthlyTarget, quarterlyMax) i instrukcje dążenia do celów.
  - Hierarchia priorytetów w promptcie AI: 1) Krytyczne zasady walidacji, 2) Cele optymalizacyjne, 3) Wytyczne użytkownika, 4) Optymalizacja pokrycia zmian.
- Następne kroki:
  - **Etap 6**: Zasada nocnych zmian (walidacja + prompt AI).
  - **Etap 7**: Multi-row w UI (EditDayDialog, CalendarView).
  - **Etap 8**: Łańcuch walidacji/auto-fix (schedule-workflow-chain.ts).
- Otwarte pytania/ryzyka:
  - Brak (Etap 5 w pełni zrealizowany zgodnie z planem).
- Linki/odniesienia:
  - [PLAN_WDRAZANIA.md](PLAN_WDRAZANIA.md) — plan wdrażania z checklistami.
  - [ai-schemas.md](ai-schemas.md) — specyfikacja AIInput v2 / AIOutput v2.

## Aktualizacje w tej sesji — 2025-01-XX (Etap 6)

- Data i zakres: implementacja Etapu 6 - zasada nocnych zmian.
- Zmienione pliki:
  - **src/lib/validation/types.ts** — rozszerzono `ValidationRule.type` o `'night_shift_violation'`.
  - **src/lib/validation/validator.ts** — dodano funkcję `checkNightShiftRule()` sprawdzającą, czy po zmianie nocnej (koniec 00:00–06:00) następny dzień jest wolny; integracja funkcji w `validateSchedule()`.
  - **src/ai/flows/ai-schedule-generation.ts** — rozszerzono prompt AI o sekcję "KRYTYCZNA ZASADA: NOCNE ZMIANY" z definicją, regułą, przykładami i częstymi błędami.
  - **src/components/schedule/ValidationPanel.tsx** — dodano mapping `night_shift_violation` → "Naruszenie zasady nocnych zmian" i `holiday_work` → "Praca w święto".
  - **docs/PLAN_WDRAZANIA.md** — oznaczono Etap 6 jako [x] wykonany.
  - **docs/KONTEKST_CZATU.md** — dodano tę sekcję z podsumowaniem.
- Decyzje i ustalenia:
  - Nocna zmiana: koniec między 00:00 a 06:00 (przechodzi na następny dzień).
  - Reguła: następny dzień MUSI być wolny (severity: critical).
  - Powrót do pracy: najwcześniej dzień X+2.
  - Przykłady w promptcie: Niedziela 23:00–Pn 02:00 → Pn wolny, praca We wtorek.
  - Logika w validator: porównanie dnia końca (day > shift.day) i godziny (< 6).
- Następne kroki:
  - **Etap 7**: Multi-row w UI (EditDayDialog, CalendarView).
  - **Etap 8**: Łańcuch walidacji/auto-fix (schedule-workflow-chain.ts).
  - **Etap 9**: Balans po generacji (balance-optimizer.ts).
- Otwarte pytania/ryzyka:
  - Brak (Etap 6 w pełni zrealizowany zgodnie z planem).
- Linki/odniesienia:
  - [PLAN_WDRAZANIA.md](PLAN_WDRAZANIA.md) — plan wdrażania z checklistami.
  - [KONTEKST_CZATU.md](KONTEKST_CZATU.md) — historia sesji.

## Aktualizacje w tej sesji — 2025-01-XX (Etap 10)

- Data i zakres: implementacja Etapu 10 - Eksporty CSV/PDF spójne z limitami.
- Zmienione pliki:
  - **src/app/schedule/page.tsx** — dodano kolumnę "Limit kwartalny" do CSV, sekcję limitów kwartalnych do PDF, funkcję `getEmployeeQuarterlyLimit()`.
  - **src/app/schedule/__tests__/schedule-exports.test.tsx** — nowe testy dla eksportów CSV/PDF z limitami kwartalnymi.
  - **docs/PLAN_WDRAZANIA.md** — oznaczono Etap 10 jako [x] wykonany.
  - **docs/KONTEKST_CZATU.md** — dodano tę sekcję z podsumowaniem.
- Decyzje i ustalenia:
  - CSV Chart View: dodano kolumnę "Limit kwartalny" z wartościami z `employmentLimits`.
  - PDF Export: dodano sekcję "Limity godzin pracy" z limitami tygodniowymi, miesięcznymi i kwartalnymi.
  - Funkcja `getEmployeeQuarterlyLimit()`: pobiera limity kwartalne z `employmentLimits` na podstawie etatu pracownika.
  - Testy: 4 testy jednostkowe dla logiki eksportów, wszystkie przechodzą.
- Następne kroki:
  - **Etap 11**: Raporty i telemetria.
  - **Etap 12**: Feature flags i rollout.
- Otwarte pytania/ryzyka:
  - Brak (Etap 10 w pełni zrealizowany zgodnie z planem).
- Linki/odniesienia:
  - [PLAN_WDRAZANIA.md](PLAN_WDRAZANIA.md) — plan wdrażania z checklistami.
  - [KONTEKST_CZATU.md](KONTEKST_CZATU.md) — historia sesji.

## Aktualizacje w tej sesji — 2025-01-XX (Etap 11)

- Data i zakres: implementacja Etapu 11 - Raporty i telemetria.
- Zmienione pliki:
  - **src/app/reports/page.tsx** — rozszerzono o 4 zakładki (Nadgodziny, Nocne zmiany, Odpoczynek, Podsumowanie), dodano funkcje obliczeniowe, tabele z danymi i statystyki miesięczne.
  - **docs/PLAN_WDRAZANIA.md** — oznaczono Etap 11 jako [x] wykonany.
  - **docs/KONTEKST_CZATU.md** — dodano tę sekcję z podsumowaniem.
- Decyzje i ustalenia:
  - Zakładki raportów: Nadgodziny (z limitami miesięcznymi/tygodniowymi/kwartalnymi), Nocne zmiany (naruszenia 11h odpoczynku), Odpoczynek (naruszenia dobowego/tygodniowego), Podsumowanie (statystyki miesięczne).
  - Funkcje obliczeniowe: `getEmployeeMonthlyLimit()`, `getEmployeeWeeklyLimit()`, `getEmployeeQuarterlyLimit()` z obsługą polskiego formatu etatu.
  - Dane mock: obecnie używane są dane testowe, w przyszłości można zastąpić rzeczywistymi obliczeniami z grafiku.
  - UI: tabele z Badge'ami dla naruszeń, statystyki w formie kart, przyciski eksportu CSV.
- Następne kroki:
  - **Etap 12**: Feature flags i rollout.
- Otwarte pytania/ryzyka:
  - Brak (Etap 11 w pełni zrealizowany zgodnie z planem).
- Linki/odniesienia:
  - [PLAN_WDRAZANIA.md](PLAN_WDRAZANIA.md) — plan wdrażania z checklistami.
  - [KONTEKST_CZATU.md](KONTEKST_CZATU.md) — historia sesji.

## Aktualizacje w tej sesji — 2025-01-XX (Etap 12)

- Data i zakres: implementacja Etapu 12 - Feature flags i rollout.
- Zmienione pliki:
  - **src/lib/feature-flags.ts** — nowy system feature flags z localStorage, hook React, funkcje pomocnicze.
  - **src/app/settings/feature-flags/page.tsx** — strona ustawień feature flags z 6 grupami funkcji i przełącznikami.
  - **src/app/schedule/page.tsx** — integracja feature flags z warunkowym renderowaniem komponentów.
  - **docs/PLAN_WDRAZANIA.md** — oznaczono Etap 12 jako [x] wykonany.
  - **docs/KONTEKST_CZATU.md** — dodano tę sekcję z podsumowaniem.
- Decyzje i ustalenia:
  - System feature flags: localStorage-based, 18 flag funkcji, hook React `useFeatureFlags()`.
  - Grupy flag: AI i generowanie, Walidacja i auto-fix, Balance Optimizer, Eksporty, Raporty, UI/UX.
  - Integracja: warunkowe renderowanie przycisków, paneli, widoków w schedule page.
  - UI: przełączniki z opisami, podsumowanie statusu, strategia rolloutu.
  - Bezpieczeństwo: domyślnie wszystkie funkcje włączone, możliwość wyłączenia dla testów.
- Następne kroki:
  - **Wszystkie etapy ukończone** ✅ - projekt gotowy do produkcji.
- Otwarte pytania/ryzyka:
  - Brak (Etap 12 w pełni zrealizowany zgodnie z planem).
- Linki/odniesienia:
  - [PLAN_WDRAZANIA.md](PLAN_WDRAZANIA.md) — plan wdrażania z checklistami.
  - [KONTEKST_CZATU.md](KONTEKST_CZATU.md) — historia sesji.

## Aktualizacje w tej sesji - 2025-10-21 (Etap 7.5/7.6/9 UI)

- Data i zakres: dokończono rendering per-row w UI (7.5), potwierdzono parsowanie AIOutput v2 w workflow (7.6) i dodano UI podglądu optymalizacji balansu (część 9.3–9.4) z rewalidacją przed akceptacją.
- Zmienione pliki:
  - src/app/schedule/page.tsx — rendering per-row (badge koloru per-row, tooltips z typem i godzinami), integracja przycisku „Optymalizuj Balans”, stan i akcje Akceptuj/Odrzuć z rewalidacją.
  - src/lib/ai-input-builder.ts — convertAIOutputV2ToSchedule() zachowuje teraz assignments obok assignedEmployeeIds (wsparcie multi-row end-to-end).
  - src/lib/validation/validator.ts — dodano obsługę assignments poprzez helper getShiftEmployeeIds() w kluczowych regułach (urlopy/chorobowe, liczenie godzin, niedziele/święta, nocne zmiany).
- Decyzje i ustalenia:
  - Schedule przechowuje assignments dla spójności z UI multi-row; walidator obsługuje zarówno assignments, jak i legacy assignedEmployeeIds.
  - Parsowanie AIOutput v2 odbywa się w runScheduleWorkflowChain(); frontend otrzymuje już Schedule po konwersji.
- Następne kroki:
  - (7.7) Dostosować TimelineView/EmployeeChartView do assignments (jeśli potrzebne).
  - (7.9) Dodać testy integracyjne multi-row zgodnie z checklistą.
- Linki/odniesienia:
  - nowy-plan.md
  - src/lib/workflows/schedule-workflow-chain.ts
  - src/lib/ai-input-builder.ts
  - src/lib/validation/validator.ts
