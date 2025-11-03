# LadybirdGraf / GrafikManager Local — Kompleksowy Kontekst Projektu

This file provides comprehensive guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## 🚀 WAŻNE: Instrukcja Użycia ZEN Tools

**Jeśli w wypowiedzi użyjesz słowa "zen" (w dowolnej formie), będę automatycznie używać zen tools i trzymać się ich aż do momentu, gdy wyraźnie powiesz, że skończyliśmy z tym zadaniem.**

Przykłady:
- "Użyj zen do debugowania tego problemu" → Będę używać `mcp__zen__debug` do końca
- "Zastosuj zen do refaktoringu" → Będę używać `mcp__zen__thinkdeep` lub `mcp__zen__planner`
- "Zen to" → Będę trzymać się zen tools aż powiesz "gotowe" lub "koniec"

---

## Opis Projektu

**LadybirdGraf (aka GrafikManager Local)** to polska aplikacja webowa do zarządzania grafikiem pracy, wykorzystująca AI (Google Gemini przez Firebase Genkit) i ścisłe reguły Kodeksu Pracy. Generuje grafiki z uwzględnieniem dostępności pracowników, wymagań zmianowych oraz wszystkich kluczowych wymagań prawnych.

**Current Version:** 2.0.0 (Production-ready, multi-stage flow)
**Tech Stack:** Next.js 15.5.5 + React 18 + TypeScript 5 + Firebase + Genkit + shadcn/ui

---

## ⚠️ WAŻNE: Wymaganie Języka Polskiego

**Zawsze używaj języka polskiego w całym projekcie.** Jest to wymóg obowiązkowy:

- ✅ **Wszystkie wiadomości użytkownika (UI)** - po polsku
- ✅ **Wszystkie komentarze w kodzie** - po polsku
- ✅ **Wszystkie komunikaty błędów** - po polsku
- ✅ **Wszystkie nazwy zmiennych i funkcji związane z biznesem** - najlepiej po polsku (np. `validateZmiany()`, `employeeStatus = 'Aktywny'`)
- ✅ **Wszystkie wiadomości logowania** - po polsku
- ✅ **Wszystkie sugestie i propozycje rozwiązań z AI** - zawsze po polsku

Języka angielskiego używaj **TYLKO** dla:
- Nazwania zmiennych technicznych (ang. `useState`, `useEffect`, `className`)
- Importów bibliotek (ang. `import`, `from`)
- Konfiguracji technicznej (ang. `NEXT_PUBLIC_*`, `process.env`)

---

## Architektura i Technologie

- **Next.js 15.5.5 App Router + Turbopack** (frontend, SSR React Server Actions)
- **TypeScript** ze ścisłym typowaniem
- **Firebase Client SDK:** Firestore, Auth, lokalne emulatory
- **Genkit AI (Google Gemini):** generowanie grafik AI, podpowiedzi, walidacje
- **shadcn/ui + Tailwind CSS:** pełna biblioteka komponentów UI + utilsy
- **date-fns** (lokalizacja polska)
- **jsPDF + html2canvas:** eksport grafiku do PDF
- **react-hook-form + Zod:** zaawansowane formularze i walidacje

---

## Kluczowe Komendy Developerskie

### Development
```bash
npm run dev              # Next.js na localhost:9002 (domyślnie z produkcyjnym Firebase)
npm run genkit:dev       # Dev server AI (Genkit) z hot-reload
npm run genkit:watch
npm run typecheck        # Sprawdzenie TypeScript bez emitowania (wyłap błędy wcześnie)
npm run lint             # Run ESLint na wszystkich plikach źródłowych
```

### Testing
```bash
npm test                 # Uruchom wszystkie testy Jest
npm test -- src/path/to/file.test.ts --verbose  # Uruchom jeden test
npm run test:watch       # Watch mode (re-run na zmianę pliku)
npm run test:coverage    # Wygeneruj raport pokrycia
```

### Building & Production
```bash
npm run build            # Build Next.js + weryfikacja TypeScript
npm start                # Uruchom serwer produkcyjny
```

### Firebase (Lokalny dev - opcjonalnie)
```bash
npm run emulators        # Uruchom lokalne emulatory Firebase (wymaga Java)
# Następnie ustaw NEXT_PUBLIC_USE_EMULATORS=true w .env.local
```

**Firebase:**
- Domyślnie: Produkcyjne Firebase z chmury (nie wymaga Java/Docker)
- Opcjonalnie: Emulatory lokalne (ustaw `NEXT_PUBLIC_USE_EMULATORS=true` w `.env.local` i uruchom `npm run emulators`, wymaga Java)

---

## Architektura Przepływu Danych

- **Client → ServerActions → Genkit AI → Client**
- Kluczowe działania (np. generacja grafiku) odbywają się jako React Server Actions, z walidacją danych i obsługą stanu przez `useActionState`.
- Realtime: Custom hooks (`useCollection`, `useDoc`) zawsze muszą być opakowane w `useMemoFirebase` aby uniknąć re-renderów.
- Stan lokalny klienta synchronizowany z Firestore i AI (priorytet: lokalne edycje > AI wygenerowany = aktualny miesiąc > zapisane w Firestore).

---

## Struktura Katalogów

```
src/
├── app/                  # Next.js App Router pages & layouts
│   ├── page.tsx          # Dashboard / Home
│   ├── schedule/         # Main schedule editor (AI generation, calendar, validation)
│   ├── employees/        # Employee CRUD (list, create, edit, archive)
│   ├── validation/       # Schedule validation & auto-fix panel
│   ├── reports/          # Analytics & reporting (overtime, night shifts, rest violations)
│   ├── settings/         # Configuration (shift parameters, AI guidelines, feature flags)
│   └── [other routes]/
├── components/
│   ├── app/              # Page-specific components (calendar, dialogs, panels)
│   ├── schedule/         # Schedule-specific components (validation, table, timeline)
│   └── ui/               # shadcn/ui primitives (~30+ reusable UI components)
├── firebase/             # Firebase configuration & custom hooks
│   ├── config.ts         # Firebase project setup
│   ├── provider.tsx      # React Context for Firebase SDKs
│   ├── firestore/
│   │   ├── use-collection.tsx  # Real-time collection subscriptions (ALWAYS wrap with useMemoFirebase)
│   │   └── use-doc.tsx         # Real-time document subscriptions
│   └── non-blocking-updates.tsx # Async Firestore writes (fire-and-forget)
├── lib/
│   ├── types.ts          # Central TypeScript definitions (Employee, Schedule, SavedSchedule)
│   ├── actions.ts        # React Server Actions for AI & database operations
│   ├── date-utils.ts     # Polish holidays, date helpers
│   ├── utils.ts          # FTE conversion, Tailwind cn(), formatters
│   ├── ai-guidelines.ts  # AI configuration (localStorage management)
│   ├── ai-input-builder.ts # Constructs AIInput v2 for Genkit flows
│   ├── validation/       # Schedule validation engine
│   │   ├── validator.ts  # 11-hour rest, 35-hour weekly rest, limits
│   │   └── auto-fix.ts   # Auto-fix algorithm for common violations
│   └── optimization/     # Optimization algorithms
│       └── balance-optimizer.ts # Balance work hours across employees
└── ai/                   # Google Genkit AI orchestration
    ├── genkit.ts         # Genkit instance with Google AI plugin
    ├── prompts.ts        # System prompts (Polish language)
    ├── flows/
    │   ├── multi-stage-schedule-generation.ts  # NEW: 5-stage streaming generation + RAG + Tools
    │   ├── ai-schedule-generation.ts           # Legacy single-stage (backward compatibility)
    │   ├── ai-optimization-suggestions.ts      # Optimization suggestions
    │   └── scheduleRAG.ts                      # Retrieval-Augmented Generation (indexing + retrieval)
    └── tools/
        └── schedule-validation-tools.ts        # Genkit Tools: validateEmployeeLimits, checkRestPeriod, calculateEmployeeHours
```

---

## Kluczowe Strony

| Route | Opis |
|-------|------|
| `/` | Dashboard z przeglądem kalendarza |
| `/schedule` | Główny edytor: generacja AI, kalendarz, walidacja, eksport |
| `/employees` | Zarządzanie pracownikami (CRUD, urlopy, archiwum) |
| `/validation` | Wyniki walidacji & sugestie auto-fix |
| `/reports` | Analityka (nadgodziny, zmiany nocne, naruszenia odpoczynku) |
| `/settings` | Konfiguracja (zmiany, wytyczne AI, flagi funkcji, motyw) |
| `/holidays` | Zarządzanie polskimi świętami |

---

## Główne Kolekcje Firestore

| Kolekcja | Kluczowe Pola | Opis |
|----------|---------------|------|
| **employees** | id, firstName, lastName, role, etat, status, skills | Dane pracowników |
| **schedules** | month, year, schedule, suggestions | Wygenerowane/zapisane grafiki |
| **scheduleParameters** | monday-sunday with shift configs | Szablony zmian tygodniowych |
| **leaveRequests** | employeeId, startDate, endDate, status, reason | Wnioski o urlop |
| **settings** | aiApiKey, aiGuidelines, features | Konfiguracja aplikacji |

---

## Kluczowy Flow AI

- **Plik:** `src/ai/flows/multi-stage-schedule-generation.ts` (zalecane) oraz `src/ai/flows/ai-schedule-generation.ts` (legacy)
- **Constraints:** AI generuje dokładnie liczbę kluczy `daysInMonth` z zakresu (np. „1" do „31" na październik)
- **Input:** Zawsze uwzględnia polskie święta (listy hardkodowane w `src/lib/actions.ts`), urlopy pracowników, parametry zmian.
- **Output:** Surowy JSON np. `{ "1": { "morning": { "assignedEmployeeIds": ["id"] } } }`
- **RAG Integration:** Przed generowaniem (Stage 2) automatycznie pobiera podobne grafiki z bazy wiedzy i dodaje jako kontekst do promptu
- **Genkit Tools:** AI używa narzędzi walidacyjnych w czasie rzeczywistym (`validateEmployeeLimits`, `checkRestPeriod`, `calculateEmployeeHours`)
- **Auto-indexing:** Po zapisie grafiku (`schedule/page.tsx`) automatycznie indeksuje go do RAG dla przyszłych generacji
- **Sugerowanie rozwiązań oraz błędów — zawsze w języku polskim**
- **Konfiguracja AI:** Wyłącznie przez localStorage (`ai_api_key`, `ai_guidelines`) w ustawieniach

---

## System Typów

- **Employee:** Dodatkowe pola (tygodniowe/godzinowe limity do walidacji)
- **Schedule:** Zagłębiona struktura: {dni: {zmiana: {assignedEmployeeIds}}}
- **SavedSchedule:** Zapisany grafik z miesiącem/rokiem/sugestiami
- **ScheduleParameters:** Powiązanie dni tygodnia → zmiany → ilości
- **Role (pol.):** Kierownik, Z-ca kierownika, Kasjer, Magazynier, Pracownik sklepu, SSK

### Type Definitions (src/lib/types.ts)

```typescript
// Full-Time Equivalent (Etat)
type FTE = 1 | 0.75 | 0.5 | 0.25;

// Employee record
type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  role: 'Kierownik' | 'Z-ca kierownika' | 'Kasjer' | 'Magazynier' | 'Pracownik sklepu' | 'SSK';
  status: 'Aktywny' | 'Na urlopie' | 'Chorobowe';
  etat: FTE;
  skills: string[];
  weeklyHours?: number;  // Max hours per week (e.g., 40 for full-time, 30 for 0.75)
  monthlyHours?: number; // Max hours per month
  createdAt?: any;
  updatedAt?: any;
};

// Schedule structure (day -> shift -> assignments)
type Schedule = {
  [dayOfMonth: string]: {  // "1", "2", ..., "31"
    [shiftName: string]: {  // "morning", "afternoon", "evening"
      assignedEmployeeIds?: string[];  // Legacy format
      assignments?: ShiftAssignment[];  // v2 format
    }
  }
};

// Saved schedule in Firestore
type SavedSchedule = {
  id?: string;
  month: number;       // 1-12 (not zero-based in Firestore)
  year: number;
  schedule: Schedule;
  suggestions?: string; // AI optimization suggestions
  createdAt?: any;
  updatedAt?: any;
};

// Shift configuration
type ShiftSetting = {
  start: string;       // "06:00"
  end: string;         // "14:00"
  count: number;       // How many employees needed
  hours?: number;      // Duration in hours
};

// Shift parameters per day of week
type ScheduleParameters = {
  monday: DailyShiftSettings;
  tuesday: DailyShiftSettings;
  // ... (wednesday through sunday)
  sunday: DailyShiftSettings;
};

type DailyShiftSettings = {
  shifts: {
    morning?: ShiftSetting;
    afternoon?: ShiftSetting;
    evening?: ShiftSetting;
    // ... other shifts
  };
  minEmployees?: number;
};
```

---

## Priorytet Źródeł Grafiku

1. lokalne edycje klienta ("localSchedule") — najwyższy
2. świeżo wygenerowany przez AI ("state.schedule", jeśli jest zgodny z widocznym miesiącem/rokiem)
3. zapisany w Firestore ("savedSchedule") — fallback

---

## System Walidacji

Podstawowe reguły (zgodność z Kodeksem Pracy):
- min. 11h odpoczynku między zmianami
- min. 35h nieprzerwanego odpoczynku tygodniowego
- limit godzin dziennych/tygodniowych/miesięcznych
- zgodność z pracą w niedziele/święta
- urlopy pracownika

Panel pokazuje ilość błędów krytycznych, ostrzeżeń, zgodnych pozycji + tabelę problemów/propozycji rozwiązań

**File:** `src/lib/validation/validator.ts`
**Auto-fix:** `src/lib/validation/auto-fix.ts` (solves common violations automatically)

Example validation call:
```typescript
const result = validateSchedule(
  schedule,        // The schedule to validate
  employees,       // Employee list
  leaveRequests,   // Time-off requests
  shiftParams,     // Shift configuration
  month, year      // Context
);

if (result.violations.length > 0) {
  console.log('Found', result.violations.length, 'violations');
  const fixes = autoFix(result.violations, schedule, employees);
  // Apply fixes if acceptable
}
```

---

## Kluczowe Konwencje

- **Wszystkie UI, komunikaty, podpowiedzi i walidacje — zawsze po polsku**
- **Date handling:** Zero-based miesiące (date-fns) vs 1-based w Firestore i display
- **PDF Export:** Rozkład kalendarza do A4, pełna szerokość i kolorystyka zmian, plik `grafik-YYYY-MM.pdf`
- **Aktualizacje Firestore:** Wyłącznie nieblokujące funkcje (`updateDocumentNonBlocking`, itp.)
- **Infinite re-renders:** Obowiązkowo używaj `useMemoFirebase`!
- **Walidacja:** Grafik AI tylko gdy zgodny z aktualnym miesiącem — kod dodatkowo weryfikuje zgodność przy nawigacji miesięcznej

---

## Kontekst Prawa Pracy (PL)

- **11h minimum rest między zmianami**
- **35h rest tygodniowy**
- **40h tydzień pracy (pełny etat), 30h (0.75 FTE)**
- **Ograniczenia pracy w niedziele/święta**
- **Święta narodowe — lista hardkodowana (src/lib/actions.ts)**

---

## Key Patterns & Conventions

### Page Structure (Client Components)
```tsx
'use client';

import { useActionState } from 'react';
import { useCollection } from '@/firebase';
import { useMemoFirebase } from '@/hooks/useMemoFirebase'; // CRITICAL: Always wrap Firestore queries
import { generateScheduleAction } from '@/lib/actions';

export default function SchedulePage() {
  // 1. Fetch real-time Firestore data with memoization (prevents infinite re-renders)
  const queryRef = useMemoFirebase(
    () => query(employeesCollection, where('status', '==', 'Aktywny')),
    [employeesCollection]
  );
  const { data: employees } = useCollection<Employee>(queryRef);

  // 2. Local editing state
  const [localSchedule, setLocalSchedule] = useState(initialSchedule);

  // 3. Server action for AI/database operations with loading state
  const [state, formAction, isPending] = useActionState(
    generateScheduleAction,
    { success: false }
  );

  // 4. Render with shadcn/ui components
  return (
    <div>
      <ScheduleGenerationPanel isLoading={isPending} />
      <form action={formAction}>
        <input name="employees" value={JSON.stringify(employees)} />
        <button type="submit" disabled={isPending}>Generate</button>
      </form>
    </div>
  );
}
```

### Server Actions Pattern (src/lib/actions.ts)
```tsx
'use server';

import { ai, createGenkitWithApiKey } from '@/ai/genkit';
import { logger } from '@/lib/logger';

export async function generateScheduleAction(
  previousState: any,
  formData: FormData
) {
  try {
    // 1. Extract & validate input
    const month = parseInt(formData.get('month') as string);
    const year = parseInt(formData.get('year') as string);

    // 2. Load user's AI API key (from Firestore or localStorage via Context)
    const apiKey = await getUserApiKey(); // Verify authorization

    // 3. Build AIInput v2 structure
    const aiInput = buildAIInput(employees, shiftParams, month, year);

    // 4. Call Genkit AI flow with streaming
    const result = await multiStageGenerateSchedule(aiInput, apiKey);

    // 5. Validate output against Polish Labor Code
    const validation = validateSchedule(result.schedule, employees, leaveRequests);

    // 6. Auto-fix if needed
    let finalSchedule = result.schedule;
    if (validation.violations.length > 0) {
      const fixes = autoFix(validation.violations, finalSchedule, employees);
      finalSchedule = applyFixes(finalSchedule, fixes);
    }

    // 7. Save to Firestore (non-blocking - don't await)
    updateDocumentNonBlocking(firestore, docRef, { schedule: finalSchedule });

    // 8. Auto-index for RAG (non-blocking - don't await)
    indexScheduleForRAGAction(finalSchedule, employees).catch(error => {
      logger.warn('RAG indexing failed (non-blocking):', error);
    });

    // 9. Return result to client for re-rendering
    return {
      success: true,
      schedule: finalSchedule,
      validation: validation,
      suggestions: result.optimizationSuggestions
    };
  } catch (error) {
    logger.error('Schedule generation failed', error);
    return { success: false, error: error.message };
  }
}
```

### Using shadcn/ui Components
All UI comes from `@/components/ui/*` (Radix UI-based, Tailwind-styled):
```tsx
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils'; // Tailwind class merging

// Example with conditional styling
<Button
  className={cn(
    'px-4 py-2',
    isLoading && 'opacity-50 cursor-not-allowed'
  )}
  disabled={isLoading}
>
  {isLoading ? 'Loading...' : 'Submit'}
</Button>
```

### Form Handling (react-hook-form + Zod)
```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const formSchema = z.object({
  shiftName: z.string().min(1, 'Shift name required'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format'),
  employeeCount: z.number().min(1, 'At least 1 employee required')
});

export function ShiftForm() {
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { shiftName: '', startTime: '', employeeCount: 1 }
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <input {...form.register('shiftName')} />
      {form.formState.errors.shiftName && (
        <span>{form.formState.errors.shiftName.message}</span>
      )}
      <button type="submit">Save</button>
    </form>
  );
}
```

---

## AI & Genkit Flows

### Multi-Stage Generation (Recommended)
**File:** `src/ai/flows/multi-stage-schedule-generation.ts`

**Status:** ✅ Etapy 1-3 ukończone (RAG + Tools + Enhanced Prompts)

5-stage process with real-time progress streaming:
1. **Validation** - Verify inputs, check employee availability
2. **Generation** - AI (Gemini) generates raw schedule **with RAG context + Tools validation**
3. **Optimization** - AI suggests improvements (load balancing, preferences)
4. **Review** - Validate AI output against Polish Labor Code
5. **Finalization** - Save to Firestore, **auto-index for RAG**, return suggestions

**Key Features:**
- **RAG Retrieval (Stage 2):** Automatycznie pobiera podobne grafiki z bazy wiedzy (top 3) przed generowaniem
- **Genkit Tools:** AI używa narzędzi walidacyjnych w czasie rzeczywistym podczas generowania:
  - `validateEmployeeLimits` - sprawdza limity godzin dziennych/tygodniowych/miesięcznych
  - `checkRestPeriod` - weryfikuje 11h odpoczynku między zmianami
  - `calculateEmployeeHours` - oblicza aktualne godziny pracownika
- **Auto-indexing:** Po zapisie grafiku automatycznie indeksuje go do RAG (nieblokujące)

Enable with: `NEXT_PUBLIC_USE_MULTI_STAGE=true`

### RAG (Retrieval-Augmented Generation)
**File:** `src/ai/flows/scheduleRAG.ts`

**Funkcjonalność:**
- **Indexing:** Konwertuje `Schedule` do tekstu i zapisuje w vector store z metadanymi (month, year, employeeCount, roles, shift patterns)
- **Retrieval:** Pobiera podobne grafiki na podstawie zapytania semantycznego
- **Auto-indexing:** Włączony w `schedule/page.tsx` - każde zapisanie grafiku indeksuje go automatycznie

**Funkcje pomocnicze:**
- `scheduleToText()` - konwersja Schedule → tekst do embeddingu
- `extractScheduleMetadata()` - ekstrakcja metadata (month, year, employeeCount, roleDistribution, shiftPattern)
- `indexScheduleForRAG()` - główna funkcja indeksowania (Server Action: `indexScheduleForRAGAction`)

### Genkit Tools (Walidacja w czasie rzeczywistym)
**File:** `src/ai/tools/schedule-validation-tools.ts`

**Dostępne Tools:**
1. **`validateEmployeeLimits`** - Sprawdza limity godzin pracownika:
   - Input: `employeeId`, `schedule`, `month`, `year`
   - Output: `isValid`, `violations[]`, `currentHours`, `limits`
   - Weryfikuje: daily/weekly/monthly limits, zgodność z etatem

2. **`checkRestPeriod`** - Sprawdza odpoczynek między zmianami:
   - Input: `employeeId`, `shift1End`, `shift2Start`, `requiredHours` (default: 11)
   - Output: `isValid`, `actualHours`, `violationMessage`
   - Weryfikuje: min. 11h odpoczynku (Kodeks Pracy)

3. **`calculateEmployeeHours`** - Oblicza godziny pracownika:
   - Input: `employeeId`, `schedule`, `month`, `year`, `shiftDurations`
   - Output: `dailyHours`, `weeklyHours`, `monthlyHours`
   - Oblicza: dzienne/tygodniowe/miesięczne godziny z grafiku

**Użycie w AI:**
- Tools są dostępne podczas generowania grafiku (Stage 2)
- AI może wywołać je wielokrotnie (`maxTurns`: fast=5, balanced=10, thorough=15)
- Tools mają wstrzyknięty kontekst (employees, scheduleParams) przez wrapper functions:
  - `createValidateEmployeeLimitsToolWithContext()`
  - `createCalculateEmployeeHoursToolWithContext()`

### Legacy Single-Stage (Backward Compatibility)
**File:** `src/ai/flows/ai-schedule-generation.ts`

Simple one-call AI generation (no progress streaming, no RAG, no Tools).

### Building AI Input
**File:** `src/lib/ai-input-builder.ts`

Constructs AIInput v2 with:
- Employee list (skills, availability, limits)
- Leave requests
- Shift parameters
- Polish holidays
- Previous schedules (for context)

### AI Guidelines
Users can customize AI behavior in `/settings` → "Ustawienia AI":
- Additional constraints (preferred shifts, time-off reasons)
- Generation priorities (balance vs. coverage)
- Custom rules (e.g., "no shifts on Fridays for John")

Stored in localStorage as `ai_guidelines` and passed to every Genkit flow.

### Plan Implementacji
**File:** `docs/genkit-enhancement-plan.md`

Szczegółowy plan wdrożenia z checklistą zadań:
- ✅ **Etap 1:** Integracja RAG (indexing + retrieval) - Ukończony
- ✅ **Etap 2:** Wdrożenie Genkit Tools - Ukończony
- ✅ **Etap 3:** Ulepszenie promptu z kontekstem RAG + Tools - Ukończony
- ⏳ **Etap 4:** Rozszerzenie RAG o embedding podobieństwa - W trakcie
- ⏳ **Etap 5:** Monitoring i metryki jakości - Planowane

---

## Testing

### Jest Setup
```bash
npm test                  # Run all tests
npm test -- src/lib/validation/__tests__/validator.test.ts  # Single file
npm run test:watch       # Watch mode
```

**Test files location:** `src/**/__tests__/*.test.ts(x)`

### Key Test Files
- `src/lib/validation/__tests__/validator.integration.test.ts` - Validation rules
- `src/lib/optimization/__tests__/balance-optimizer.test.ts` - Hour balancing
- `src/app/schedule/__tests__/` - Component & export tests

### Example Test
```typescript
describe('Schedule Validator', () => {
  it('should detect 11-hour rest violations', () => {
    const violations = validateSchedule(testSchedule, testEmployees, []).violations;

    expect(violations).toContainEqual(
      expect.objectContaining({
        type: 'REST_VIOLATION',
        employeeId: expect.any(String)
      })
    );
  });

  it('should auto-fix simple conflicts', () => {
    const violations = [/* ... */];
    const fixes = autoFix(violations, testSchedule, testEmployees);

    expect(fixes.length).toBeGreaterThan(0);
  });
});
```

---

## Feature Flags

Control behavior via environment variables (`.env.local`):

```
NEXT_PUBLIC_USE_MULTI_STAGE=true       # Use 5-stage AI generation (default: true)
NEXT_PUBLIC_USE_EMULATORS=false        # Use local Firebase emulators (default: false, requires Java)
NEXT_PUBLIC_ENABLE_AUTO_FIX=true       # Enable auto-fix panel (default: true)
NEXT_PUBLIC_ENABLE_BALANCE=true        # Enable balance optimizer (default: true)
NEXT_PUBLIC_ENABLE_DEBUG=false         # Enable debug logging (default: false)
```

Restart dev server after changing feature flags.

---

## Common Patterns & Gotchas

### ✅ DO

- **Memoize Firestore queries:** Always wrap `useCollection` / `useDoc` queries with `useMemoFirebase(..., [deps])` to prevent infinite re-renders
- **Use non-blocking updates:** Prefer `updateDocumentNonBlocking()` over `await updateDoc()` for better UX
- **Validate timestamps:** Call `.toDate()` on Firestore timestamps before passing to date-fns functions
- **Type everything:** All new code must pass `npm run typecheck` with strict mode
- **Polish language:** All UI, error messages, and comments in Polish
- **shadcn/ui only:** Import UI components from `@/components/ui/*`
- **Server actions:** Use for AI calls, database writes, sensitive operations

### ❌ DON'T

- **Direct Firestore in render:** Never call `query()` directly in component body (causes infinite loops)
- **Ignore TypeScript errors:** Fix all errors before committing (or use `// @ts-ignore` with justification)
- **Store API keys in code:** Always use localStorage or Firestore with user authorization
- **Blocking database writes:** Don't `await updateDoc()` in user-facing flows
- **Console.log in production:** Use `src/lib/logger.ts` for all logging
- **Forget to test:** Always write tests for business logic and validation rules

---

## Typowe Problemy i „Gotchas"

- Błędne refs: Zawsze opakowuj Firestore w `useMemoFirebase`
- Błąd wyświetlenia grafiku po nawigacji miesięcy — walidacja!
- Timestamps wymagają `.toDate()` przed użyciem w date-fns
- Klucze API w localStorage, nigdy w env
- Emulatory muszą być uruchomione PRZED `npm run dev`

---

## Development Workflow

### ⚠️ WAŻNE: Serwery Development

**Serwery są ZAWSZE uruchomione przez użytkownika podczas pracy i działają w tle.**

Dostępne serwery:
- **Next.js App:** http://localhost:9002/
- **Firebase Emulators UI:** http://127.0.0.1:4001/firestore/default/data/ai_guidelines/04dCb6QInp4glVowgZjW
- **Genkit Dev Server:** http://localhost:4000/

**Zasady:**
- ❌ **NIE resetuj serwerów** - są zarządzane przez użytkownika
- ✅ Jeśli potrzebujesz zresetować serwer → **informuj użytkownika** o takiej potrzebie
- ✅ Założenie: wszystkie serwery działają i są dostępne podczas pracy
- ✅ Jeśli serwer nie odpowiada → sprawdź czy jest uruchomiony, ale **nie restartuj automatycznie**

### Setup
```bash
# 1. Install dependencies
npm install

# 2. Create .env.local with Firebase project settings
NEXT_PUBLIC_FIREBASE_PROJECT_ID=studio-4860047526-acc4a
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_USE_MULTI_STAGE=true
NEXT_PUBLIC_USE_EMULATORS=false

# 3. Start dev server
npm run dev

# 4. (Optional) Start Genkit AI server in another terminal
npm run genkit:dev

# 5. Open http://localhost:9002
```

### Before Committing
```bash
npm run typecheck    # Verify TypeScript
npm run lint         # Check code style
npm test             # Run all tests
npm run build        # Verify production build (optional, slow)
```

### Code Review Checklist
- [ ] Types pass `npm run typecheck`
- [ ] No ESLint errors (`npm run lint`)
- [ ] Tests pass (`npm test`)
- [ ] All UI/messages in Polish
- [ ] Firestore queries wrapped with `useMemoFirebase`
- [ ] No sensitive data (API keys) in code
- [ ] Commit message is clear and concise

---

## Debugging Tips

### "Schedule not updating after generation"
→ Check `updateDocumentNonBlocking()` was called
→ Verify Firestore listener is properly subscribed (check React DevTools)

### "Infinite re-renders with Firestore"
→ Wrap query with `useMemoFirebase()`
→ Check deps array in useMemo

### "Validation errors not showing"
→ Ensure `validateSchedule()` is called after AI generation
→ Check that leaveRequests are properly fetched

### "AI generation stuck"
→ Check browser console for errors
→ Verify `NEXT_PUBLIC_USE_MULTI_STAGE=true` in `.env.local`
→ Check Genkit flow logs in terminal

### "TypeScript errors but build succeeds"
→ Build has `ignoreBuildErrors: true` intentionally
→ Run `npm run typecheck` to see real errors
→ Use `// @ts-expect-error` if intentional

---

## Performance Notes

- **Turbopack** makes dev builds ~3-5x faster than Webpack
- **Memoization** prevents unnecessary re-renders with Firestore data
- **Non-blocking updates** keep UI responsive during database writes
- **Code splitting** automatic via Next.js App Router
- **CSS tree-shaking** via Tailwind's JIT compiler

---

## Useful Links & Files

- **Main schedule logic:** `src/app/schedule/page.tsx`
- **Validation engine:** `src/lib/validation/validator.ts`
- **AI integration:** `src/ai/flows/multi-stage-schedule-generation.ts`
- **Types reference:** `src/lib/types.ts`
- **Server actions:** `src/lib/actions.ts`
- **Firebase setup:** `src/firebase/`

---

## Git Workflow

**Main branch:** `main`
**Feature branches:** `feature/feature-name`

```bash
# Create feature branch
git checkout -b feature/my-feature

# Commit (with clear message)
git add .
git commit -m "feat: Add new validation rule for Sunday work"

# Push and create PR
git push origin feature/my-feature
```

---

Last updated: November 2025
Project Version: 2.0.0

Ten plik zawiera całościowe podsumowanie projektu i jego architektury — gotowy do użytku jako kontekst podczas dalszej współpracy, pytań technicznych lub debugowania w LadybirdGraf/GrafikManager Local.
