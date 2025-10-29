# 🏗️ Architektura - Diagramy i Przepływ Danych

## 📊 Spis Treści

1. [Obecny Stan (PRZED)](#obecny-stan-przed)
2. [Docelowy Stan (PO)](#docelowy-stan-po)
3. [Przepływ Danych - Multi-Stage Flow](#przepływ-danych---multi-stage-flow)
4. [Struktura Komponentów](#struktura-komponentów)
5. [Integracja z Firebase](#integracja-z-firebase)
6. [Przepływ Błędów](#przepływ-błędów)

---

## 🔴 Obecny Stan (PRZED)

### Diagram Przepływu (Single-Stage)

```
┌─────────────────────────────────────────────────────────┐
│                    UŻYTKOWNIK                           │
│                 (schedule/page.tsx)                     │
└────────────────────┬────────────────────────────────────┘
                     │ Kliknięcie "Generuj"
                     ▼
┌─────────────────────────────────────────────────────────┐
│              Frontend Component                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  const handleGenerateSchedule = async () => {   │   │
│  │    setIsLoading(true);                          │   │
│  │    // ... 300 linii kodu ...                    │   │
│  │  }                                              │   │
│  └─────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────┘
                     │ Wywołanie API
                     ▼
┌─────────────────────────────────────────────────────────┐
│         ai-schedule-generation.ts (OLD)                 │
│  ┌─────────────────────────────────────────────────┐   │
│  │  export const scheduleFlow = ai.defineFlow({    │   │
│  │    // Wszystko w jednym kroku                   │   │
│  │    // Brak streamingu                           │   │
│  │    // Brak retry                                │   │
│  │  });                                            │   │
│  └─────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────┘
                     │ 2-3 minuty bez feedbacku
                     ▼
┌─────────────────────────────────────────────────────────┐
│                    AI (Gemini)                          │
│  • Generuje cały grafik na raz                          │
│  • Jeśli błąd = cały proces od nowa                     │
│  • Brak informacji o postępie                           │
└────────────────────┬────────────────────────────────────┘
                     │ Sukces lub błąd
                     ▼
┌─────────────────────────────────────────────────────────┐
│              Frontend Receives Result                   │
│  • Sukces: Wyświetla cały grafik                        │
│  • Błąd: "Błąd parsowania AI output" ❌                 │
└─────────────────────────────────────────────────────────┘
```

### 🐛 Problemy Obecnego Systemu

1. **Brak feedbacku** - Użytkownik czeka 2-3 minuty bez informacji
2. **Single point of failure** - Jeden błąd = cały proces od nowa
3. **Trudny debugging** - Nie wiadomo gdzie dokładnie wystąpił błąd
4. **Brak możliwości wznowienia** - Musi zacząć od początku
5. **300+ linii w jednym komponencie** - Trudne w utrzymaniu

---

## 🟢 Docelowy Stan (PO)

### Diagram Przepływu (Multi-Stage)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         UŻYTKOWNIK                                  │
│                    (schedule/page.tsx)                              │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │  • Czysty komponent (100 linii zamiast 300)               │     │
│  │  • Używa custom hooks                                      │     │
│  │  • Logika w osobnych plikach                               │     │
│  └───────────────────────────────────────────────────────────┘     │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Kliknięcie "Generuj"
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              useScheduleGeneration Hook                             │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │  • Stan (progress, status, error)                         │     │
│  │  • Logika obsługi streamingu                              │     │
│  │  • Retry logic                                            │     │
│  └───────────────────────────────────────────────────────────┘     │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Wywołanie Multi-Stage Flow
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│         multi-stage-schedule-generation.ts (NEW)                    │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │                     STAGE 1: Validation                    │     │
│  │  ↓ stream: "Walidacja danych... 20%"                      │     │
│  │                     STAGE 2: Generation                    │     │
│  │  ↓ stream: "Generowanie grafiku... 40%"                   │     │
│  │                     STAGE 3: Optimization                  │     │
│  │  ↓ stream: "Optymalizacja... 60%"                         │     │
│  │                     STAGE 4: Review                        │     │
│  │  ↓ stream: "Sprawdzanie... 80%"                           │     │
│  │                     STAGE 5: Finalization                  │     │
│  │  ↓ stream: "Finalizacja... 100%"                          │     │
│  └───────────────────────────────────────────────────────────┘     │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Real-time updates
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    AI (Gemini) + Tools                              │
│  • Dzieli proces na 5 etapów                                        │
│  • Każdy etap osobno walidowany                                     │
│  • Retry per-stage (max 3x)                                         │
│  • Streaming progress updates                                       │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Real-time progress
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Frontend Components                                    │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │  <ScheduleProgressBar />                                   │     │
│  │  • Pokazuje aktualny etap                                  │     │
│  │  • Progress bar (0-100%)                                   │     │
│  │  • Komunikaty co się dzieje                                │     │
│  └───────────────────────────────────────────────────────────┘     │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │  <StageIndicator />                                        │     │
│  │  • 5 kroków z ikonami                                      │     │
│  │  • Aktywny etap podświetlony                               │     │
│  └───────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────┘
```

### ✅ Korzyści Nowego Systemu

1. **Real-time feedback** - Użytkownik widzi co się dzieje
2. **Resilience** - Błąd w jednym etapie = retry tylko tego etapu
3. **Łatwy debugging** - Dokładnie wiadomo gdzie wystąpił błąd
4. **Możliwość wznowienia** - (Przyszłość: interrupt pattern)
5. **Clean code** - Komponenty <100 linii, separation of concerns

---

## 🔄 Przepływ Danych - Multi-Stage Flow

### Stage-by-Stage Breakdown

```
┌─────────────────────────────────────────────────────────────────────┐
│                        INPUT DATA                                   │
│  {                                                                  │
│    employees: Employee[],                                           │
│    dates: DateRange,                                                │
│    constraints: Constraints,                                        │
│    aiGuidelines: string                                             │
│  }                                                                  │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  STAGE 1: VALIDATION                                                │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Input:  Raw data                                        │      │
│  │  Do:     • Sprawdź poprawność danych                     │      │
│  │          • Weryfikuj constraints                         │      │
│  │          • Sprawdź dostępność pracowników                │      │
│  │  Output: ValidationResult                                │      │
│  │  Stream: "Walidacja... 20%"                              │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  STAGE 2: GENERATION                                                │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Input:  ValidationResult                                │      │
│  │  Do:     • Generuj bazowy grafik                         │      │
│  │          • Przypisz pracowników do zmian                 │      │
│  │          • Uwzględnij podstawowe constraints             │      │
│  │  Output: BaseSchedule                                    │      │
│  │  Stream: "Generowanie... 40%"                            │      │
│  │  Retry:  Max 3x on failure                               │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  STAGE 3: OPTIMIZATION                                              │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Input:  BaseSchedule                                    │      │
│  │  Do:     • Optymalizuj rozkład godzin                    │      │
│  │          • Balansuj pracę między pracownikami            │      │
│  │          • Minimalizuj konflikty                         │      │
│  │  Output: OptimizedSchedule                               │      │
│  │  Stream: "Optymalizacja... 60%"                          │      │
│  │  Tools:  Balance optimizer                               │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  STAGE 4: REVIEW                                                    │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Input:  OptimizedSchedule                               │      │
│  │  Do:     • Sprawdź czy spełnia wszystkie wymagania       │      │
│  │          • Wykryj potencjalne problemy                   │      │
│  │          • Wygeneruj sugestie poprawek (jeśli potrzeba)  │      │
│  │  Output: ReviewResult                                    │      │
│  │  Stream: "Sprawdzanie... 80%"                            │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  STAGE 5: FINALIZATION                                              │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Input:  ReviewResult                                    │      │
│  │  Do:     • Zastosuj finalne poprawki                     │      │
│  │          • Formatuj dane do zapisu                       │      │
│  │          • Przygotuj podsumowanie                        │      │
│  │  Output: CompleteScheduleOutput                          │      │
│  │  Stream: "Finalizacja... 100%"                           │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        OUTPUT DATA                                  │
│  {                                                                  │
│    schedule: ScheduleEntry[],                                       │
│    summary: {                                                       │
│      totalHours: number,                                            │
│      employeesScheduled: number,                                    │
│      warnings: string[]                                             │
│    },                                                               │
│    metadata: {                                                      │
│      generatedAt: Date,                                             │
│      stages: StageResult[]                                          │
│    }                                                                │
│  }                                                                  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🧩 Struktura Komponentów

### Przed (Monolith)

```
src/app/schedule/page.tsx (300+ linii)
├─ useState × 10
├─ useEffect × 5
├─ handleGenerateSchedule() (100+ linii)
├─ handleSaveSchedule() (50+ linii)
├─ handleDeleteEntry() (30+ linii)
└─ 200+ linii JSX
```

### Po (Modular)

```
src/app/schedule/
├─ page.tsx (100 linii)                    ← Główny komponent
│  └─ Używa hooków i komponentów
│
├─ hooks/
│  ├─ useScheduleGeneration.ts             ← Logika generowania
│  ├─ useScheduleState.ts                  ← Stan grafiku
│  └─ useScheduleValidation.ts             ← Walidacja
│
└─ components/
   ├─ ScheduleGenerationSection/
   │  ├─ index.tsx                         ← Sekcja generowania
   │  ├─ ScheduleProgressBar.tsx           ← Progress bar
   │  ├─ StageIndicator.tsx                ← Wskaźnik etapów
   │  └─ GenerationControls.tsx            ← Przyciski
   │
   ├─ ScheduleViewSection/
   │  ├─ index.tsx                         ← Sekcja widoku
   │  ├─ ScheduleGrid.tsx                  ← Tabela grafiku
   │  └─ ScheduleFilters.tsx               ← Filtry
   │
   └─ ScheduleActionsSection/
      ├─ index.tsx                         ← Sekcja akcji
      └─ ScheduleActions.tsx               ← Zapisz/Usuń
```

**Korzyści:**
- Każdy plik <100 linii
- Łatwe testowanie
- Reużywalne komponenty
- Separation of concerns

---

## 🔥 Integracja z Firebase

### Przepływ Danych z Firestore

```
┌─────────────────────────────────────────────────────────────────────┐
│                    FIRESTORE DATABASE                               │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Collection: employees                                   │      │
│  │  Collection: schedules                                   │      │
│  │  Collection: constraints                                 │      │
│  │  Collection: aiGuidelines                                │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Real-time listeners
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Firebase Client Provider                               │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  • Zarządza połączeniem                                  │      │
│  │  • Cachuje dane lokalnie                                 │      │
│  │  • Offline support                                       │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │ Dostarcza dane
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              React Components                                       │
│  • Automatyczne update przy zmianie danych                          │
│  • Optymistyczne UI updates                                         │
└─────────────────────────────────────────────────────────────────────┘
```

### Gdzie Zapisujemy Dane

**Input Data (Odczyt):**
- `employees` → Pobierane z Firestore
- `constraints` → Pobierane z Firestore
- `aiGuidelines` → Pobierane z Firestore

**Generated Schedule (Zapis):**
- `schedules` → Zapisywane do Firestore
- `metadata` → Zapisywane do Firestore
- `summary` → Zapisywane do Firestore

---

## ⚠️ Przepływ Błędów

### Error Handling Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BŁĄD WYSTĄPIŁ                                │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│         Który etap?                                                 │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Stage 1: Validation Error                               │      │
│  │  → Natychmiast zwróć błąd                                │      │
│  │  → Nie próbuj ponownie (złe dane)                        │      │
│  └──────────────────────────────────────────────────────────┘      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Stage 2-5: AI/Network Error                             │      │
│  │  → Retry (max 3x)                                        │      │
│  │  → Exponential backoff (1s, 2s, 4s)                     │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│         Retry Logic                                                 │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Attempt 1: Try immediately                              │      │
│  │  Attempt 2: Wait 1s, try again                           │      │
│  │  Attempt 3: Wait 2s, try again                           │      │
│  │  Attempt 4: Wait 4s, final attempt                       │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│         Sukces lub Final Failure                                    │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Sukces:                                                 │      │
│  │  → Kontynuuj do następnego etapu                         │      │
│  │  → Stream: "Kontynuuję..."                               │      │
│  └──────────────────────────────────────────────────────────┘      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Failure:                                                │      │
│  │  → Zatrzymaj cały proces                                 │      │
│  │  → Zwróć szczegółowy błąd                                │      │
│  │  → Stream: "Błąd na etapie X: ..."                       │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Frontend Error Display                                 │
│  • Pokaż error message                                              │
│  • Zasugeruj możliwe rozwiązania                                    │
│  • Button: "Spróbuj ponownie"                                       │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🎯 Feature Flag Pattern

### Stopniowe Przejście

```
┌─────────────────────────────────────────────────────────────────────┐
│                    .env.local                                       │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  NEXT_PUBLIC_USE_MULTI_STAGE=false  ← Start             │      │
│  │  NEXT_PUBLIC_USE_MULTI_STAGE=true   ← Po testach        │      │
│  └──────────────────────────────────────────────────────────┘      │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Kod w Komponencie                                      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  const useMultiStage =                                   │      │
│  │    process.env.NEXT_PUBLIC_USE_MULTI_STAGE === 'true';  │      │
│  │                                                          │      │
│  │  if (useMultiStage) {                                    │      │
│  │    // Nowy flow                                          │      │
│  │    await multiStageScheduleFlow.runFlow(data);           │      │
│  │  } else {                                                │      │
│  │    // Stary flow (backup)                                │      │
│  │    await scheduleFlow.runFlow(data);                     │      │
│  │  }                                                       │      │
│  └──────────────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────┘
```

**Dlaczego to ważne:**
- ✅ Można łatwo wrócić do starego systemu
- ✅ Testowanie na produkcji bez ryzyka
- ✅ Stopniowe wdrożenie (A/B testing)

---

## 📈 Monitoring i Metryki

### Co Będziemy Mierzyć

```
┌─────────────────────────────────────────────────────────────────────┐
│                        METRYKI                                      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Performance:                                            │      │
│  │  • Czas generowania (przed vs po)                       │      │
│  │  • Success rate (przed vs po)                           │      │
│  │  • Liczba retry (per stage)                             │      │
│  └──────────────────────────────────────────────────────────┘      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  User Experience:                                        │      │
│  │  • Czas do pierwszego feedbacku                         │      │
│  │  • Liczba abandoned requests                            │      │
│  │  • User satisfaction scores                             │      │
│  └──────────────────────────────────────────────────────────┘      │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Errors:                                                 │      │
│  │  • Błędy per stage                                       │      │
│  │  • Najczęstsze typy błędów                              │      │
│  │  • Czas debugowania (przed vs po)                       │      │
│  └──────────────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔍 Przykład Pełnego Przepływu

### Happy Path (Wszystko OK)

```
Użytkownik klika "Generuj"
    ↓
Frontend: setIsLoading(true)
    ↓
Backend: multiStageScheduleFlow.runFlow()
    ↓
STAGE 1: Validation
    ↓ stream: "Walidacja danych... 20%"
    ↓ Frontend: updateProgress(20)
    ↓ ✅ Sukces
    ↓
STAGE 2: Generation (Attempt 1)
    ↓ stream: "Generowanie grafiku... 40%"
    ↓ Frontend: updateProgress(40)
    ↓ ❌ Błąd: timeout
    ↓
STAGE 2: Generation (Attempt 2 - retry)
    ↓ Wait 1s...
    ↓ stream: "Ponawiam generowanie... 40%"
    ↓ Frontend: updateProgress(40, "Retry 1/3")
    ↓ ✅ Sukces
    ↓
STAGE 3: Optimization
    ↓ stream: "Optymalizacja... 60%"
    ↓ Frontend: updateProgress(60)
    ↓ ✅ Sukces
    ↓
STAGE 4: Review
    ↓ stream: "Sprawdzanie... 80%"
    ↓ Frontend: updateProgress(80)
    ↓ ✅ Sukces
    ↓
STAGE 5: Finalization
    ↓ stream: "Finalizacja... 100%"
    ↓ Frontend: updateProgress(100)
    ↓ ✅ Sukces
    ↓
Frontend: setIsLoading(false)
Frontend: displaySchedule(result)
Frontend: showSuccessMessage("Grafik wygenerowany!")
```

---

## 🎨 UI/UX Mockups

### Progress Bar Component

```
┌─────────────────────────────────────────────────────────────────────┐
│  Generowanie Grafiku                                                │
│                                                                     │
│  [▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░] 60%                                      │
│                                                                     │
│  Optymalizacja rozkładu godzin...                                   │
│                                                                     │
│  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐                      │
│  │  ✓  │  │  ✓  │  │ ... │  │     │  │     │                      │
│  │Walid│  │ Gen │  │ Opt │  │Review│ │Final│                      │
│  └─────┘  └─────┘  └─────┘  └─────┘  └─────┘                      │
│                                                                     │
│  Etap 3 z 5                                                         │
└─────────────────────────────────────────────────────────────────────┘
```

### Error State

```
┌─────────────────────────────────────────────────────────────────────┐
│  ⚠️ Błąd Generowania                                                │
│                                                                     │
│  Wystąpił błąd na etapie: Generowanie (Stage 2)                    │
│                                                                     │
│  Szczegóły: AI API timeout po 3 próbach                            │
│                                                                     │
│  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐                      │
│  │  ✓  │  │  ✗  │  │     │  │     │  │     │                      │
│  │Walid│  │ Gen │  │ Opt │  │Review│ │Final│                      │
│  └─────┘  └─────┘  └─────┘  └─────┘  └─────┘                      │
│                                                                     │
│  Sugestie:                                                          │
│  • Sprawdź połączenie internetowe                                   │
│  • Spróbuj ponownie za chwilę                                       │
│  • Zmniejsz zakres dat                                              │
│                                                                     │
│  [Spróbuj Ponownie]  [Anuluj]                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 📦 Struktura Plików

### Lokalizacja Kluczowych Plików

```
src/
├─ ai/
│  └─ flows/
│     ├─ ai-schedule-generation.ts          ← STARY (zostanie)
│     └─ multi-stage-schedule-generation.ts ← NOWY (główny)
│
├─ app/
│  └─ schedule/
│     ├─ page.tsx                           ← Główny komponent
│     ├─ hooks/                             ← Hooki (nowe)
│     └─ components/                        ← Komponenty (nowe)
│
├─ lib/
│  ├─ validation/                           ← Walidacja (istniejące)
│  └─ optimization/                         ← Optymalizacja (istniejące)
│
└─ components/
   └─ schedule/                             ← Współdzielone komponenty
```

---

## 🎯 Następne Kroki

**Zrozumiałeś architekturę?**

Przejdź do szczegółowej implementacji:

➡️ **`PHASE-1-BACKEND.md`** - Integracja Multi-Stage Flow

---

**Potrzebujesz więcej szczegółów?**

Zobacz:
- `PHASE-1-TESTS.md` - Jak testować
- `TROUBLESHOOTING.md` - Rozwiązywanie problemów
- `GLOSSARY.md` - Definicje terminów

---

*Diagram architektury - Wersja 1.0*  
*Ostatnia aktualizacja: 29 października 2025*
