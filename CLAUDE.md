# LadybirdGraf / GrafikManager Local — Kompleksowy Kontekst Projektu

---

## Opis Projektu  
**LadybirdGraf (aka GrafikManager Local)** to polska aplikacja webowa do zarządzania grafikiem pracy, wykorzystująca AI (Google Gemini przez Firebase Genkit) i ścisłe reguły Kodeksu Pracy. Generuje grafiki z uwzględnieniem dostępności pracowników, wymagań zmianowych oraz wszystkich kluczowych wymagań prawnych.


## Architektura i Technologie
- **Next.js 15.5.5 App Router + Turbopack** (frontend, SSR React Server Actions)
- **TypeScript** ze ścisłym typowaniem
- **Firebase Client SDK:** Firestore, Auth, lokalne emulatory
- **Genkit AI (Google Gemini):** generowanie grafik AI, podpowiedzi, walidacje
- **shadcn/ui + Tailwind CSS:** pełna biblioteka komponentów UI + utilsy
- **date-fns** (lokalizacja polska)
- **jsPDF + html2canvas:** eksport grafiku do PDF
- **react-hook-form + Zod:** zaawansowane formularze i walidacje


## Kluczowe Komendy Developerskie
```
npm run dev         # Next.js na localhost:9002 (domyślnie z produkcyjnym Firebase)
npm run genkit:dev  # Dev server AI (Genkit)
npm run genkit:watch
npm run build
npm run typecheck
npm run lint
npm test            # Testy Jest
```

**Firebase:**
- Domyślnie: Produkcyjne Firebase z chmury (nie wymaga Java/Docker)
- Opcjonalnie: Emulatory lokalne (ustaw `NEXT_PUBLIC_USE_EMULATORS=true` w `.env.local` i uruchom `npm run emulators`, wymaga Java)


## Architektura Przepływu Danych
- **Client → ServerActions → Genkit AI → Client**
- Kluczowe działania (np. generacja grafiku) odbywają się jako React Server Actions, z walidacją danych i obsługą stanu przez `useActionState`.
- Realtime: Custom hooks (`useCollection`, `useDoc`) zawsze muszą być opakowane w `useMemoFirebase` aby uniknąć re-renderów.
- Stan lokalny klienta synchronizowany z Firestore i AI (priorytet: lokalne edycje > AI wygenerowany = aktualny miesiąc > zapisane w Firestore).


## Struktura Katalogów
- `src/app/` — główne strony, layouty (konwencja App Router)
- `src/components/` — podział na „app” (specyficzne) i „ui” (shadcn generics)
- `src/firebase/` — konfiguracja, custom hooks, providery
- `src/lib/` — utils, typy (`types.ts`), akcje
- `src/ai/` — AI flows, logika Genkit
- `emulator-data/` — dane seedujące Firestore podczas uruchomienia emulatora


## Kluczowe Strony
- `/` — Dashboard i kalendarz, tooltipy przydziałów
- `/schedule` — AI generowanie + edytor kalendarza + eksport PDF + panel walidacji
- `/employees` — CRUD, zakładki (lista, urlopy, archiwum)
- `/settings` — Parametry zmian, konfiguracja AI, reguły walidacji (wszystko w zakładkach)
- `/reports` — Panel raportów


## Główne Kolekcje Firestore
- **employees:** Dane pracowników (id, imię, nazwisko, rola, status, umiejętności, etat)
- **scheduleParameters:** Parametry zmian (harmonogramy tygodniowe)
- **scheduleTemplates:** Szablony parametrów zmian
- **schedules:** Grafik pracy (kluczowanie: miesiąc-rok) + podpowiedzi
- **leaveRequests:** Urlopy pracowników (id prac., daty, status)


## Kluczowy Flow AI
- **Plik:** `src/ai/flows/ai-schedule-generation.ts`
- **Constraints:** AI generuje dokładnie liczbę kluczy `daysInMonth` z zakresu (np. „1” do „31” na październik)
- **Input:** Zawsze uwzględnia polskie święta (listy hardkodowane w `src/lib/actions.ts`), urlopy pracowników, parametry zmian.
- **Output:** Surowy JSON np. `{ "1": { "morning": { "assignedEmployeeIds": ["id"] } } }`
- **Sugerowanie rozwiązań oraz błędów — zawsze w języku polskim**
- **Konfiguracja AI:** Wyłącznie przez localStorage (`ai_api_key`, `ai_guidelines`) w ustawieniach


## System Typów
- **Employee:** Dodatkowe pola (tygodniowe/godzinowe limity do walidacji)
- **Schedule:** Zagłębiona struktura: {dni: {zmiana: {assignedEmployeeIds}}}
- **SavedSchedule:** Zapisany grafik z miesiącem/rokiem/sugestiami
- **ScheduleParameters:** Powiązanie dni tygodnia → zmiany → ilości
- **Role (pol.):** Kierownik, Z-ca kierownika, Kasjer, Magazynier, Pracownik sklepu, SSK


## Priorytet Źródeł Grafiku
1. lokalne edycje klienta (“localSchedule”) — najwyższy
2. świeżo wygenerowany przez AI (“state.schedule”, jeśli jest zgodny z widocznym miesiącem/rokiem)
3. zapisany w Firestore (“savedSchedule”) — fallback


## System Walidacji
- Podstawowe reguły (zgodność z Kodeksem Pracy):
  - min. 11h odpoczynku między zmianami
  - min. 35h nieprzerwanego odpoczynku tygodniowego
  - limit godzin dziennych/tygodniowych/miesięcznych
  - zgodność z pracą w niedziele/święta
  - urlopy pracownika
- Panel pokazuje ilość błędów krytycznych, ostrzeżeń, zgodnych pozycji + tabelę problemów/propozycji rozwiązań


## Kluczowe Konwencje
- **Wszystkie UI, komunikaty, podpowiedzi i walidacje — zawsze po polsku**
- **Date handling:** Zero-based miesiące (date-fns) vs 1-based w Firestore i display
- **PDF Export:** Rozkład kalendarza do A4, pełna szerokość i kolorystyka zmian, plik `grafik-YYYY-MM.pdf`
- **Aktualizacje Firestore:** Wyłącznie nieblokujące funkcje (`updateDocumentNonBlocking`, itp.)
- **Infinite re-renders:** Obowiązkowo używaj `useMemoFirebase`!
- **Walidacja:** Grafik AI tylko gdy zgodny z aktualnym miesiącem — kod dodatkowo weryfikuje zgodność przy nawigacji miesięcznej


## Kontekst Prawa Pracy (PL)
- **11h minimum rest między zmianami**
- **35h rest tygodniowy**
- **40h tydzień pracy (pełny etat), 30h (0.75 FTE)**
- **Ograniczenia pracy w niedziele/święta**
- **Święta narodowe — lista hardkodowana (src/lib/actions.ts)**


## Typowe Problemy i „Gotchas”
- Błędne refs: Zawsze opakowuj Firestore w `useMemoFirebase`
- Błąd wyświetlenia grafiku po nawigacji miesięcy — walidacja!
- Timestamps wymagają `.toDate()` przed użyciem w date-fns
- Klucze API w localStorage, nigdy w env
- Emulatory muszą być uruchomione PRZED `npm run dev`


## Wzorce Komponentów
- Importuj zawsze z `@/components/ui/*` (shadcn/ui)
- Formularze: react-hook-form + Zod
- Loading states: 3. parametr z `useActionState` (isPending)
- Aktualizacje: funkcje non-blocking z firebase

---

Ten plik zawiera całościowe podsumowanie projektu i jego architektury — gotowy do użytku jako kontekst podczas dalszej współpracy, pytań technicznych lub debugowania w LadybirdGraf/GrafikManager Local.