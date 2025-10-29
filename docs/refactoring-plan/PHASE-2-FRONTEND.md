# 🎨 FAZA 2: Frontend - UI Refactoring & Components

## 📋 Spis Treści

1. [Przegląd Fazy](#przegląd-fazy)
2. [Dzień 1: Custom Hooks](#dzień-1-custom-hooks)
3. [Dzień 2: Component Splitting](#dzień-2-component-splitting)
4. [Dzień 3: Progress UI & Polish](#dzień-3-progress-ui--polish)
5. [Checklisty](#checklisty)

---

## 🎯 Przegląd Fazy

### Co Robimy w Tej Fazie?

Refaktoryzujemy frontend `schedule/page.tsx` (obecnie 800+ linii) na mniejsze, reużywalne komponenty i hooki.

### Cele:

- ✅ Wydzielić logikę do custom hooks
- ✅ Podzielić duży komponent na mniejsze
- ✅ Dodać UI dla streamingu (progress bar, stage indicator)
- ✅ Poprawić UX generowania grafiku
- ✅ Zachować całą istniejącą funkcjonalność

### Czas: 3-5 dni

### Co NIE ROBIMY:

- ❌ Nie zmieniamy backendu (Faza 1)
- ❌ Nie usuwamy starego kodu jeszcze (Faza 3)
- ❌ Nie zmieniamy logiki biznesowej

---

## 📅 Dzień 1: Custom Hooks

### ⏰ Czas: 3-4 godziny

### 🎯 Cel Dnia:

Wydzielić logikę stanu i efektów do custom hooks.

---

### Krok 1.1: Backup i Branch ⏱️ 5 min

**Instrukcje:**

```bash
# 1. Zatwierdź postęp z Fazy 1 (jeśli nie zrobione)
git add .
git commit -m "Phase 1 complete"

# 2. Utwórz branch dla Fazy 2
git checkout -b feature/multi-stage-frontend-refactor

# 3. Sprawdź branch
git branch
```

**✅ Sprawdzenie:**
- Jesteś na branchu `feature/multi-stage-frontend-refactor`

---

### Krok 1.2: Utwórz Folder dla Hooks ⏱️ 5 min

**Instrukcje:**

```bash
# Utwórz folder dla hooks schedule
mkdir -p src/app/schedule/hooks

# Sprawdź strukturę
ls -la src/app/schedule/
```

**✅ Sprawdzenie:**
- Folder `src/app/schedule/hooks/` istnieje

---

### Krok 1.3: Wydziel Hook - useScheduleGeneration ⏱️ 60 min

**Co robi ten hook:**
Zarządza procesem generowania grafiku (state, loading, error, wywołanie AI).

**Instrukcje:**

```bash
# Utwórz plik
touch src/app/schedule/hooks/useScheduleGeneration.ts
code src/app/schedule/hooks/useScheduleGeneration.ts
```

**Skopiuj kod:**

```typescript
// src/app/schedule/hooks/useScheduleGeneration.ts

'use client';

import { useState, useCallback } from 'react';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { generateScheduleAction } from '@/lib/actions';
import type { Schedule, Employee, ScheduleParameters, LeaveRequest, SickLeave, PublicHoliday, EmploymentTypeLimit } from '@/lib/types';

export interface ScheduleProgress {
  stage: 'validation' | 'generation' | 'optimization' | 'review' | 'finalization';
  progress: number;
  message: string;
}

interface UseScheduleGenerationProps {
  month: number;
  year: number;
  employees: Employee[] | undefined;
  scheduleParameters: ScheduleParameters | null | undefined;
  leaveRequests: LeaveRequest[] | undefined;
  sickLeave: SickLeave[] | undefined;
  publicHolidays: PublicHoliday[] | undefined;
  employmentLimits: EmploymentTypeLimit[] | undefined;
  aiGuidelines?: string;
  apiKey?: string;
}

export function useScheduleGeneration(props: UseScheduleGenerationProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ScheduleProgress | null>(null);
  const [generatedSchedule, setGeneratedSchedule] = useState<Schedule | null>(null);
  const [suggestions, setSuggestions] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedMonth, setGeneratedMonth] = useState<string | undefined>();
  const [generatedYear, setGeneratedYear] = useState<string | undefined>();

  const generate = useCallback(async () => {
    const {
      month,
      year,
      employees,
      scheduleParameters,
      leaveRequests,
      sickLeave,
      publicHolidays,
      employmentLimits,
      aiGuidelines = '',
      apiKey = '',
    } = props;

    setIsGenerating(true);
    setError(null);
    setProgress(null);
    setSuggestions(null);

    try {
      // Sprawdź feature flag
      const useMultiStage = isFeatureEnabled('useMultiStageFlow');

      // Przygotuj FormData
      const formData = new FormData();
      formData.append('month', month.toString());
      formData.append('year', year.toString());
      formData.append('employeeData', JSON.stringify(employees || []));
      formData.append('scheduleParams', JSON.stringify(scheduleParameters || {}));
      formData.append('leaveRequests', JSON.stringify(leaveRequests || []));
      formData.append('sickLeave', JSON.stringify(sickLeave || []));
      formData.append('aiGuidelines', aiGuidelines);
      formData.append('apiKey', apiKey);
      formData.append('publicHolidays', JSON.stringify((publicHolidays || [])
        .filter(h => h.active !== false)
        .map(h => h.date)
      ));
      formData.append('employmentLimits', JSON.stringify(employmentLimits || []));
      formData.append('objectives', JSON.stringify({
        perEmployeeTarget: true,
        minimizeDeviation: true,
        balanceStrategy: 'prefer_fte_1_first'
      }));

      if (useMultiStage) {
        // TODO: Implementacja streamingu dla multi-stage flow
        console.log('🔵 Using MULTI-STAGE flow');
        setProgress({
          stage: 'validation',
          progress: 0,
          message: 'Rozpoczynam generowanie...',
        });
        
        // Na razie używamy starego action (będzie aktualizowane później)
        const result = await generateScheduleAction(null, formData);
        
        if (result.error) {
          setError(result.error);
        } else {
          const parsed = result.schedule ? JSON.parse(result.schedule) : null;
          setGeneratedSchedule(parsed);
          setSuggestions(result.suggestions || null);
          setGeneratedMonth(result.generatedMonth);
          setGeneratedYear(result.generatedYear);
        }
      } else {
        // Stary flow
        console.log('🟡 Using OLD single-stage flow');
        const result = await generateScheduleAction(null, formData);
        
        if (result.error) {
          setError(result.error);
        } else {
          const parsed = result.schedule ? JSON.parse(result.schedule) : null;
          setGeneratedSchedule(parsed);
          setSuggestions(result.suggestions || null);
          setGeneratedMonth(result.generatedMonth);
          setGeneratedYear(result.generatedYear);
        }
      }
    } catch (err) {
      console.error('Generation error:', err);
      setError(err instanceof Error ? err.message : 'Nieznany błąd');
    } finally {
      setIsGenerating(false);
    }
  }, [props]);

  return {
    isGenerating,
    progress,
    generatedSchedule,
    suggestions,
    error,
    generatedMonth,
    generatedYear,
    generate,
  };
}
```

**Zapisz plik (Ctrl+S)**

**✅ Sprawdzenie:**

```bash
# Sprawdź kompilację
npx tsc --noEmit
```

Brak błędów? Super!

---

### Krok 1.4: Wydziel Hook - useScheduleState ⏱️ 45 min

**Co robi ten hook:**
Zarządza stanem lokalnego grafiku (edycje, zapisywanie).

**Instrukcje:**

```bash
touch src/app/schedule/hooks/useScheduleState.ts
code src/app/schedule/hooks/useScheduleState.ts
```

**Kod:**

```typescript
// src/app/schedule/hooks/useScheduleState.ts

'use client';

import { useState, useMemo, useEffect } from 'react';
import { getMonth, getYear } from 'date-fns';
import type { Schedule, DailySchedule, SavedSchedule } from '@/lib/types';
import { convertAIOutputV2ToSchedule } from '@/lib/ai-input-builder';

interface UseScheduleStateProps {
  currentDate: Date;
  generatedSchedule: Schedule | null;
  generatedMonth?: string;
  generatedYear?: string;
  savedSchedule: SavedSchedule | null | undefined;
}

export function useScheduleState(props: UseScheduleStateProps) {
  const {
    currentDate,
    generatedSchedule,
    generatedMonth,
    generatedYear,
    savedSchedule,
  } = props;

  const [localSchedule, setLocalSchedule] = useState<Schedule | null>(null);

  // Aktualny scheduleDocId (dla resetu przy zmianie miesiąca)
  const scheduleDocId = `${getMonth(currentDate) + 1}-${getYear(currentDate)}`;

  // Reset localSchedule gdy zmienia się miesiąc/rok
  useEffect(() => {
    setLocalSchedule(null);
  }, [scheduleDocId]);

  // Inicjalizuj localSchedule z wygenerowanego grafiku
  useEffect(() => {
    if (generatedSchedule) {
      try {
        const converted = convertAIOutputV2ToSchedule(generatedSchedule);
        setLocalSchedule(converted);
      } catch (e) {
        console.error('Failed to convert schedule:', e);
      }
    }
  }, [generatedSchedule]);

  // Finalny schedule (priority: local > generated > saved)
  const schedule: Schedule | null = useMemo(() => {
    // 1. Local edits (najwyższy priorytet)
    if (localSchedule) {
      return localSchedule;
    }

    // 2. Freshly generated schedule
    if (generatedSchedule && generatedMonth && generatedYear) {
      const genMonth = parseInt(generatedMonth, 10);
      const genYear = parseInt(generatedYear, 10);
      const currentMonth = getMonth(currentDate) + 1;
      const currentYear = getYear(currentDate);

      if (genMonth === currentMonth && genYear === currentYear) {
        return generatedSchedule;
      }
    }

    // 3. Saved schedule from database
    if (savedSchedule?.schedule) {
      return savedSchedule.schedule;
    }

    return null;
  }, [localSchedule, generatedSchedule, generatedMonth, generatedYear, currentDate, savedSchedule]);

  // Handler dla edycji dnia
  const handleDayEdit = (day: number, updatedDaySchedule: DailySchedule) => {
    if (!schedule) return;

    const newSchedule = {
      ...schedule,
      [day]: updatedDaySchedule,
    };

    setLocalSchedule(newSchedule);
  };

  return {
    schedule,
    localSchedule,
    setLocalSchedule,
    handleDayEdit,
  };
}
```

**✅ Sprawdzenie:**
- Plik kompiluje się bez błędów

---

### Krok 1.5: Commit Postępu Dnia 1 ⏱️ 10 min

```bash
git add src/app/schedule/hooks/
git commit -m "feat(phase2): Extract custom hooks

- Add useScheduleGeneration hook
- Add useScheduleState hook
- Preparation for frontend refactoring

Phase 2 Day 1 Complete ✓"
```

---

### 🎉 Dzień 1 - Podsumowanie

**Utworzone:**
- `src/app/schedule/hooks/useScheduleGeneration.ts`
- `src/app/schedule/hooks/useScheduleState.ts`

**Następny krok:**
➡️ **Dzień 2: Podzielić komponenty**

---

## 📅 Dzień 2: Component Splitting

### ⏰ Czas: 4-5 godzin

### 🎯 Cel Dnia:

Podzielić duży `page.tsx` na mniejsze komponenty.

---

### Krok 2.1: Utwórz Folder dla Komponentów ⏱️ 5 min

```bash
mkdir -p src/app/schedule/components/generation
mkdir -p src/app/schedule/components/display
mkdir -p src/app/schedule/components/actions

ls -la src/app/schedule/components/
```

---

### Krok 2.2: Komponent - ScheduleGenerationPanel ⏱️ 60 min

**Co robi:**
Sekcja z buttonem "Generuj" i kontrolkami.

```bash
touch src/app/schedule/components/generation/ScheduleGenerationPanel.tsx
code src/app/schedule/components/generation/ScheduleGenerationPanel.tsx
```

**Kod:**

```typescript
// src/app/schedule/components/generation/ScheduleGenerationPanel.tsx

'use client';

import { Bot, Loader2, TrendingUp, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';
import { isFeatureEnabled } from '@/lib/feature-flags';

interface ScheduleGenerationPanelProps {
  currentDate: Date;
  isGenerating: boolean;
  onGenerateClick: () => void;
  onOptimizeClick?: () => void;
  onPreviewPayloadClick?: () => void;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
}

const months = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: format(new Date(0, i), 'LLLL', { locale: pl })
}));

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 10 }, (_, i) => currentYear - 5 + i);

export function ScheduleGenerationPanel({
  currentDate,
  isGenerating,
  onGenerateClick,
  onOptimizeClick,
  onPreviewPayloadClick,
  onMonthChange,
  onYearChange,
}: ScheduleGenerationPanelProps) {
  const enableBalanceOptimizerUI = isFeatureEnabled('enableBalanceOptimizerUI');

  return (
    <Card>
      <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 px-4">
        <div className="mb-2 lg:mb-0">
          <CardTitle className="font-headline">Generator Grafików AI</CardTitle>
          <CardDescription>
            Stwórz nowy grafik pracy na podstawie dostępności pracowników i parametrów zmian.
          </CardDescription>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          {/* Month Select */}
          <Select
            value={currentDate.getMonth() + 1 + ''}
            onValueChange={(value) => onMonthChange(parseInt(value))}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Miesiąc" />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m.value} value={m.value.toString()}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Year Select */}
          <Select
            value={currentDate.getFullYear().toString()}
            onValueChange={(value) => onYearChange(parseInt(value))}
          >
            <SelectTrigger className="w-[100px]">
              <SelectValue placeholder="Rok" />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Generate Button */}
          <Button onClick={onGenerateClick} disabled={isGenerating}>
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generowanie...
              </>
            ) : (
              <>
                <Bot className="mr-2 h-4 w-4" />
                Generuj grafik z AI
              </>
            )}
          </Button>

          {/* Preview Payload Button */}
          {onPreviewPayloadClick && (
            <Button
              type="button"
              variant="secondary"
              onClick={onPreviewPayloadClick}
            >
              <FileText className="mr-2 h-4 w-4" />
              Pokaż payload AI
            </Button>
          )}

          {/* Optimize Button */}
          {enableBalanceOptimizerUI && onOptimizeClick && (
            <Button
              type="button"
              variant="outline"
              onClick={onOptimizeClick}
              disabled={isGenerating}
            >
              <TrendingUp className="mr-2 h-4 w-4" />
              Optymalizuj Balans
            </Button>
          )}
        </div>
      </CardHeader>
    </Card>
  );
}
```

**✅ Sprawdzenie:**
- Kompiluje się bez błędów

---

### Krok 2.3: Komponent - ScheduleProgressBar ⏱️ 45 min

**Co robi:**
Pokazuje progress generowania (dla multi-stage flow).

```bash
touch src/app/schedule/components/generation/ScheduleProgressBar.tsx
code src/app/schedule/components/generation/ScheduleProgressBar.tsx
```

**Kod:**

```typescript
// src/app/schedule/components/generation/ScheduleProgressBar.tsx

'use client';

import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ScheduleProgress } from '../../hooks/useScheduleGeneration';

interface ScheduleProgressBarProps {
  progress: ScheduleProgress | null;
  isGenerating: boolean;
}

const stages = [
  { key: 'validation', label: 'Walidacja', progress: 20 },
  { key: 'generation', label: 'Generowanie', progress: 40 },
  { key: 'optimization', label: 'Optymalizacja', progress: 60 },
  { key: 'review', label: 'Sprawdzanie', progress: 80 },
  { key: 'finalization', label: 'Finalizacja', progress: 100 },
] as const;

export function ScheduleProgressBar({ progress, isGenerating }: ScheduleProgressBarProps) {
  if (!progress && !isGenerating) {
    return null;
  }

  const currentProgress = progress?.progress || 0;
  const currentStage = progress?.stage || 'validation';

  return (
    <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium text-blue-900">
            {progress?.message || 'Przetwarzanie...'}
          </span>
          <span className="text-blue-700 font-semibold">
            {currentProgress}%
          </span>
        </div>
        <Progress value={currentProgress} className="h-2" />
      </div>

      {/* Stage Indicators */}
      <div className="grid grid-cols-5 gap-2">
        {stages.map((stage) => {
          const isComplete = currentProgress >= stage.progress;
          const isCurrent = currentStage === stage.key;
          const isPending = currentProgress < stage.progress;

          return (
            <div
              key={stage.key}
              className={cn(
                'flex flex-col items-center text-center p-2 rounded',
                isCurrent && 'bg-blue-100',
                isComplete && !isCurrent && 'bg-green-50'
              )}
            >
              {isComplete ? (
                <CheckCircle2 className="h-5 w-5 text-green-600 mb-1" />
              ) : isCurrent ? (
                <Loader2 className="h-5 w-5 text-blue-600 mb-1 animate-spin" />
              ) : (
                <Circle className="h-5 w-5 text-gray-400 mb-1" />
              )}
              <span
                className={cn(
                  'text-xs font-medium',
                  isComplete && 'text-green-700',
                  isCurrent && 'text-blue-700',
                  isPending && 'text-gray-500'
                )}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

**Note:** Musisz zainstalować komponent `Progress` jeśli jeszcze nie masz:

```bash
# Sprawdź czy istnieje
ls src/components/ui/progress.tsx

# Jeśli NIE, zainstaluj (shadcn)
npx shadcn@latest add progress
```

**✅ Sprawdzenie:**
- Komponent się kompiluje
- Progress bar wyświetla się poprawnie

---

### Krok 2.4: Refactor page.tsx - Użyj Nowych Komponentów ⏱️ 90 min

**Instrukcje:**

Otwórz `src/app/schedule/page.tsx` i zrefaktoruj:

**1. Dodaj importy na górze:**

```typescript
// Na początku pliku, po istniejących importach:
import { useScheduleGeneration } from './hooks/useScheduleGeneration';
import { useScheduleState } from './hooks/useScheduleState';
import { ScheduleGenerationPanel } from './components/generation/ScheduleGenerationPanel';
import { ScheduleProgressBar } from './components/generation/ScheduleProgressBar';
```

**2. Znajdź i zamień wywołanie useActionState:**

Znajdź ten kod:

```typescript
const [state, formAction, isPending] = useActionState(generateScheduleAction, initialState);
```

**Zamień na:**

```typescript
// Usuń stare state i useActionState
// const [state, formAction, isPending] = useActionState(...);

// NOWE: Użyj custom hooka
const {
  isGenerating,
  progress,
  generatedSchedule: generatedScheduleFromHook,
  suggestions: suggestionsFromHook,
  error: errorFromHook,
  generatedMonth,
  generatedYear,
  generate,
} = useScheduleGeneration({
  month: getMonth(currentDate) + 1,
  year: getYear(currentDate),
  employees,
  scheduleParameters,
  leaveRequests,
  sickLeave,
  publicHolidays,
  employmentLimits,
  aiGuidelines,
  apiKey,
});

// NOWE: Użyj schedule state hook
const {
  schedule,
  localSchedule,
  setLocalSchedule,
  handleDayEdit,
} = useScheduleState({
  currentDate,
  generatedSchedule: generatedScheduleFromHook,
  generatedMonth,
  generatedYear,
  savedSchedule,
});
```

**3. Zamień komponent generowania:**

Znajdź kod z `<Card>` który zawiera button "Generuj grafik z AI".

**Zamień całą Card na:**

```tsx
<ScheduleGenerationPanel
  currentDate={currentDate}
  isGenerating={isGenerating}
  onGenerateClick={generate}
  onOptimizeClick={enableBalanceOptimizerUI ? handleOptimizeBalance : undefined}
  onPreviewPayloadClick={() => {
    // ... existing preview payload code ...
  }}
  onMonthChange={(month) => {
    setCurrentDate(currentDate => set(currentDate, { month: month - 1 }));
  }}
  onYearChange={(year) => {
    setCurrentDate(currentDate => set(currentDate, { year }));
  }}
/>

{/* Progress Bar (NEW) */}
<ScheduleProgressBar progress={progress} isGenerating={isGenerating} />
```

**4. Aktualizuj error/suggestions:**

Znajdź sekcje które używają `state.error` i `state.suggestions`:

**Zamień:**
- `state.error` → `errorFromHook`
- `state.suggestions` → `suggestionsFromHook`
- `isPending` → `isGenerating`

**✅ Sprawdzenie:**

```bash
# Kompiluj
npx tsc --noEmit

# Uruchom dev server
npm run dev

# Sprawdź w przeglądarce
# http://localhost:3000/schedule
```

**Co powinieneś zobaczyć:**
- Aplikacja się uruchamia
- Brak błędów w konsoli
- Button "Generuj" działa
- Progress bar pokazuje się podczas generowania (jeśli multi-stage włączone)

---

### Krok 2.5: Commit Postępu Dnia 2 ⏱️ 10 min

```bash
git add src/app/schedule/
git commit -m "feat(phase2): Split schedule page into components

- Add ScheduleGenerationPanel component
- Add ScheduleProgressBar component
- Refactor page.tsx to use custom hooks
- Reduce page.tsx from 800+ to ~600 lines

Phase 2 Day 2 Complete ✓"
```

---

## 📅 Dzień 3: Progress UI & Polish

### ⏰ Czas: 2-3 godziny

### 🎯 Cel Dnia:

Dopracować UI, dodać ostatnie komponenty, testy.

---

### Krok 3.1: Dodaj Export Buttons Component ⏱️ 30 min

```bash
touch src/app/schedule/components/actions/ExportButtons.tsx
```

**Kod (prosta wersja - możesz rozbudować):**

```typescript
'use client';

import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/lib/feature-flags';

interface ExportButtonsProps {
  onExportPDF?: () => void;
  onExportCSV?: () => void;
  isExporting: boolean;
  disabled: boolean;
}

export function ExportButtons({
  onExportPDF,
  onExportCSV,
  isExporting,
  disabled,
}: ExportButtonsProps) {
  const enablePDFExport = isFeatureEnabled('enablePDFExport');
  const enableCSVExport = isFeatureEnabled('enableCSVExport');

  if (!enablePDFExport && !enableCSVExport) {
    return null;
  }

  return (
    <div className="flex gap-1">
      {enablePDFExport && onExportPDF && (
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || isExporting}
          onClick={onExportPDF}
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Eksportowanie...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              PDF
            </>
          )}
        </Button>
      )}
      
      {enableCSVExport && onExportCSV && (
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || isExporting}
          onClick={onExportCSV}
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Eksportowanie...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              CSV
            </>
          )}
        </Button>
      )}
    </div>
  );
}
```

**Użyj w page.tsx:**

```typescript
import { ExportButtons } from './components/actions/ExportButtons';

// W JSX:
<ExportButtons
  onExportPDF={handleExportPDF}
  onExportCSV={handleExportCSV}
  isExporting={isExporting}
  disabled={!schedule}
/>
```

---

### Krok 3.2: Testy Komponentów ⏱️ 60 min

**Utwórz testy dla ScheduleProgressBar:**

```bash
mkdir -p src/app/schedule/components/generation/__tests__
touch src/app/schedule/components/generation/__tests__/ScheduleProgressBar.test.tsx
```

**Kod testu:**

```typescript
import { render, screen } from '@testing-library/react';
import { ScheduleProgressBar } from '../ScheduleProgressBar';
import type { ScheduleProgress } from '../../../hooks/useScheduleGeneration';

describe('ScheduleProgressBar', () => {
  it('should render nothing when no progress and not generating', () => {
    const { container } = render(
      <ScheduleProgressBar progress={null} isGenerating={false} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should show progress bar when generating', () => {
    const progress: ScheduleProgress = {
      stage: 'generation',
      progress: 40,
      message: 'Generowanie grafiku...',
    };

    render(<ScheduleProgressBar progress={progress} isGenerating={true} />);
    
    expect(screen.getByText('Generowanie grafiku...')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('should show all 5 stages', () => {
    const progress: ScheduleProgress = {
      stage: 'optimization',
      progress: 60,
      message: 'Optymalizacja...',
    };

    render(<ScheduleProgressBar progress={progress} isGenerating={true} />);
    
    expect(screen.getByText('Walidacja')).toBeInTheDocument();
    expect(screen.getByText('Generowanie')).toBeInTheDocument();
    expect(screen.getByText('Optymalizacja')).toBeInTheDocument();
    expect(screen.getByText('Sprawdzanie')).toBeInTheDocument();
    expect(screen.getByText('Finalizacja')).toBeInTheDocument();
  });

  it('should mark completed stages', () => {
    const progress: ScheduleProgress = {
      stage: 'review',
      progress: 80,
      message: 'Sprawdzanie...',
    };

    const { container } = render(
      <ScheduleProgressBar progress={progress} isGenerating={true} />
    );
    
    // CheckCircle2 dla completed stages (walidacja, generowanie, optymalizacja)
    const checkCircles = container.querySelectorAll('.text-green-600');
    expect(checkCircles.length).toBeGreaterThan(0);
  });
});
```

**Uruchom test:**

```bash
npm test -- ScheduleProgressBar
```

---

### Krok 3.3: Dokumentacja Użycia ⏱️ 30 min

**Utwórz plik README dla komponentów:**

```bash
touch src/app/schedule/components/README.md
```

**Zawartość:**

```markdown
# Schedule Components

Komponenty dla strony schedule (`/app/schedule`).

## Struktura

```
components/
├─ generation/
│  ├─ ScheduleGenerationPanel.tsx   - Panel z kontrolkami generowania
│  ├─ ScheduleProgressBar.tsx       - Progress bar dla multi-stage flow
│  └─ __tests__/                    - Testy komponentów
├─ display/
│  └─ (future components)           - Komponenty wyświetlania grafiku
├─ actions/
│  └─ ExportButtons.tsx             - Przyciski eksportu (PDF, CSV)
└─ README.md                        - Ten plik
```

## Użycie

### ScheduleGenerationPanel

```typescript
import { ScheduleGenerationPanel } from './components/generation/ScheduleGenerationPanel';

<ScheduleGenerationPanel
  currentDate={currentDate}
  isGenerating={isGenerating}
  onGenerateClick={handleGenerate}
  onMonthChange={(month) => setMonth(month)}
  onYearChange={(year) => setYear(year)}
/>
```

### ScheduleProgressBar

```typescript
import { ScheduleProgressBar } from './components/generation/ScheduleProgressBar';

<ScheduleProgressBar 
  progress={progress}
  isGenerating={isGenerating} 
/>
```

### ExportButtons

```typescript
import { ExportButtons } from './components/actions/ExportButtons';

<ExportButtons
  onExportPDF={handleExportPDF}
  onExportCSV={handleExportCSV}
  isExporting={isExporting}
  disabled={!schedule}
/>
```

## Hooki

Zobacz: `../hooks/README.md`
```

---

### Krok 3.4: Final Commit & Merge Prep ⏱️ 15 min

```bash
# Wszystko committed?
git status

# Final commit
git add .
git commit -m "feat(phase2): Complete frontend refactoring

- Add ExportButtons component
- Add component tests
- Add documentation
- Schedule page reduced from 800+ to ~500 lines
- All features working

Phase 2 Complete ✅"

# Push
git push -u origin feature/multi-stage-frontend-refactor
```

---

## 🎉 Faza 2 UKOŃCZONA!

**Co zostało zrobione:**
- ✅ Wydzielono logikę do custom hooks
- ✅ Podzielono page.tsx na mniejsze komponenty
- ✅ Dodano UI dla progress (ScheduleProgressBar)
- ✅ Dodano testy komponentów
- ✅ Napisano dokumentację

**Rezultat:**
- `schedule/page.tsx`: 800+ linii → ~500 linii
- Kod bardziej testowalny
- Komponenty reużywalne
- Lepsza separacja concerns

**Następne kroki:**
➡️ **PHASE-3-CLEANUP.md** - Czyszczenie starego kodu

---

*Faza 2 - Frontend Refactoring*  
*Czas: 3-5 dni*  
*Status: Gotowe do implementacji* ✅
