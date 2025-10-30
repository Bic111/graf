# Schedule Components Documentation

Dokumentacja komponentów dla modułu schedule w aplikacji Ladybird Graf.

## 📁 Struktura

```
src/app/schedule/components/
├── generation/          # Komponenty związane z generowaniem grafiku
│   ├── ScheduleGenerationPanel.tsx
│   ├── ScheduleProgressBar.tsx
│   └── __tests__/
│       └── ScheduleProgressBar.test.tsx
├── display/            # Komponenty do wyświetlania grafiku (TODO)
└── actions/            # Komponenty akcji (eksport, zapis)
    └── ExportButtons.tsx
```

## 🔧 Komponenty

### ScheduleGenerationPanel

**Lokalizacja:** `generation/ScheduleGenerationPanel.tsx`

Panel kontrolny do generowania grafiku z AI. Zawiera selektory miesiąca/roku oraz przyciski akcji.

#### Props

```typescript
interface ScheduleGenerationPanelProps {
  currentDate: Date;                            // Aktualnie wybrany miesiąc
  isGenerating: boolean;                        // Czy trwa generowanie
  onGenerateClick: () => void;                  // Handler kliknięcia "Generuj"
  onOptimizeClick?: () => void;                 // Handler optymalizacji (opcjonalny)
  onPreviewPayloadClick?: () => void;           // Handler podglądu payloadu (opcjonalny)
  onMonthChange: (value: string) => void;       // Handler zmiany miesiąca
  onYearChange: (value: string) => void;        // Handler zmiany roku
}
```

#### Użycie

```tsx
import { ScheduleGenerationPanel } from './components/generation/ScheduleGenerationPanel';

function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const { isGenerating, generate } = useScheduleGeneration(/* ... */);

  const handleMonthChange = (value: string) => {
    setCurrentDate(set(currentDate, { month: parseInt(value) }));
  };

  const handleYearChange = (value: string) => {
    setCurrentDate(set(currentDate, { year: parseInt(value) }));
  };

  return (
    <ScheduleGenerationPanel
      currentDate={currentDate}
      isGenerating={isGenerating}
      onGenerateClick={generate}
      onMonthChange={handleMonthChange}
      onYearChange={handleYearChange}
    />
  );
}
```

#### Feature Flags

- `enableBalanceOptimizerUI` - pokazuje przycisk "Optymalizuj"

---

### ScheduleProgressBar

**Lokalizacja:** `generation/ScheduleProgressBar.tsx`

Wizualizacja postępu generowania grafiku w 5 etapach z progress barem i ikonami statusu.

#### Props

```typescript
interface ScheduleProgressBarProps {
  progress: ScheduleProgress | null;   // Obiekt postępu lub null
  isGenerating: boolean;               // Czy trwa generowanie
}

// Typ ScheduleProgress z useScheduleGeneration:
interface ScheduleProgress {
  stage: 'validation' | 'generation' | 'optimization' | 'review' | 'finalization';
  progress: number;      // 0-100
  message: string;       // Opis aktualnego etapu
}
```

#### Użycie

```tsx
import { ScheduleProgressBar } from './components/generation/ScheduleProgressBar';
import { useScheduleGeneration } from './hooks/useScheduleGeneration';

function SchedulePage() {
  const { isGenerating, progress, generate } = useScheduleGeneration(/* ... */);

  return (
    <div>
      <button onClick={generate}>Generuj grafik</button>
      <ScheduleProgressBar 
        progress={progress} 
        isGenerating={isGenerating} 
      />
    </div>
  );
}
```

#### Etapy Postępu

| Etap | Progress | Opis |
|------|----------|------|
| `validation` | 20% | Walidacja danych wejściowych |
| `generation` | 40% | Generowanie grafiku z AI |
| `optimization` | 60% | Optymalizacja balansu godzin |
| `review` | 80% | Sprawdzanie i walidacja wyniku |
| `finalization` | 100% | Finalizacja grafiku |

#### Ikony Statusu

- ✅ **CheckCircle2** (zielony) - etap zakończony
- 🔄 **Loader2** (niebieski, animowany) - etap w trakcie
- ⭕ **Circle** (szary) - etap oczekujący

#### Testy

```bash
npm test -- ScheduleProgressBar
```

6 testów pokrywających:
- Renderowanie w stanie idle (null)
- Renderowanie podczas generowania
- Wyświetlanie postępu i komunikatów
- Oznaczanie zakończonych etapów
- Wszystkie 5 etapów

---

### ExportButtons

**Lokalizacja:** `actions/ExportButtons.tsx`

Przyciski do eksportu grafiku do PDF i CSV z obsługą feature flags.

#### Props

```typescript
interface ExportButtonsProps {
  onExportPDF?: () => void | Promise<void>;  // Handler eksportu PDF
  onExportCSV?: () => void | Promise<void>;  // Handler eksportu CSV
  isExporting?: boolean;                     // Stan eksportowania
  disabled?: boolean;                        // Wyłącz przyciski
}
```

#### Użycie

```tsx
import { ExportButtons } from './components/actions/ExportButtons';

function SchedulePage() {
  const [isExporting, setIsExporting] = useState(false);

  const handleExportPDF = async () => {
    setIsExporting(true);
    // ... logika eksportu PDF
    setIsExporting(false);
  };

  const handleExportCSV = () => {
    setIsExporting(true);
    // ... logika eksportu CSV
    setIsExporting(false);
  };

  return (
    <ExportButtons
      onExportPDF={handleExportPDF}
      onExportCSV={handleExportCSV}
      isExporting={isExporting}
      disabled={!schedule}
    />
  );
}
```

#### Feature Flags

- `enablePDFExport` - pokazuje przycisk PDF
- `enableCSVExport` - pokazuje przycisk CSV

Jeśli oba feature flags są `false`, komponent zwraca `null`.

---

## 🪝 Hooki

Komponenty współpracują z custom hookami znajdującymi się w `src/app/schedule/hooks/`:

### useScheduleGeneration

Zarządza procesem generowania grafiku z AI, w tym:
- Stan generowania (`isGenerating`)
- Postęp w 5 etapach (`progress: ScheduleProgress`)
- Wygenerowany grafik (`generatedSchedule`)
- Sugestie i błędy
- Funkcja `generate()` inicjująca proces

**Dokumentacja:** [hooks/useScheduleGeneration.ts](../hooks/useScheduleGeneration.ts)

### useScheduleState

Zarządza stanem grafiku z priorytetami:
1. Lokalne edycje (`localSchedule`)
2. Wygenerowany grafik (jeśli miesiąc/rok się zgadza)
3. Zapisany grafik z Firestore

**Dokumentacja:** [hooks/useScheduleState.ts](../hooks/useScheduleState.ts)

---

## 🎯 Przepływ Danych

```
┌─────────────────────────────────────────────────────────┐
│ page.tsx (Schedule Component)                           │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────────────────┐     ┌────────────────────┐   │
│  │ useScheduleGeneration│────>│ ScheduleGeneration │   │
│  │                      │     │ Panel              │   │
│  │ - isGenerating       │     └────────────────────┘   │
│  │ - progress           │              │               │
│  │ - generate()         │              │ onClick       │
│  └──────────────────────┘              v               │
│            │                    ┌────────────────────┐ │
│            │ progress           │ ScheduleProgressBar│ │
│            └───────────────────>│ - 5 stages         │ │
│                                 │ - icons & %        │ │
│  ┌──────────────────────┐      └────────────────────┘ │
│  │ useScheduleState     │                              │
│  │                      │                              │
│  │ - schedule (merged)  │      ┌────────────────────┐ │
│  │ - handleDayEdit()    │      │ ExportButtons      │ │
│  └──────────────────────┘      │ - PDF / CSV        │ │
│            │                    └────────────────────┘ │
│            v                             │              │
│  ┌──────────────────────┐               │ onClick      │
│  │ Calendar / Timeline  │               v              │
│  │ Display Components   │      [Export Handler]        │
│  └──────────────────────┘                              │
└─────────────────────────────────────────────────────────┘
```

---

## 🧪 Testing

### Uruchomienie Testów

```bash
# Wszystkie testy komponentów schedule
npm test -- src/app/schedule/components

# Konkretny komponent
npm test -- ScheduleProgressBar

# Z coverage
npm test -- --coverage src/app/schedule/components
```

### Mock lucide-react

Projekt zawiera mock dla `lucide-react` w `__mocks__/lucide-react.js`, który automatycznie renderuje ikony jako `<svg>` elementy z atrybutem `data-icon`.

---

## 🚀 Future Components (TODO)

### display/

Komponenty do wyświetlania grafiku:
- `CalendarView.tsx` - widok kalendarzowy
- `TimelineView.tsx` - oś czasu
- `ChartView.tsx` - wykresy analityczne

### actions/

Dodatkowe akcje:
- `SaveButton.tsx` - zapis grafiku do Firestore
- `UndoRedoButtons.tsx` - cofnij/ponów edycje

---

## 📦 Dependencies

- `@/components/ui/*` - shadcn/ui components (Button, Card, Progress, Select)
- `lucide-react` - ikony
- `date-fns` - operacje na datach
- `@/lib/feature-flags` - feature flag management
- `@/lib/types` - typy TypeScript

---

## 📝 Contributing

Przy dodawaniu nowych komponentów:

1. **Struktura plików:**
   - Komponent w odpowiednim podfolderze (`generation/`, `display/`, `actions/`)
   - Testy w `__tests__/ComponentName.test.tsx`
   - Export typu Props jako `interface ComponentNameProps`

2. **Dokumentacja:**
   - JSDoc komentarz z opisem i przykładem użycia
   - Aktualizacja tego README.md

3. **Feature Flags:**
   - Używaj `isFeatureEnabled()` dla opcjonalnych funkcji
   - Dokumentuj wymagane flagi w README

4. **Testy:**
   - Minimum 5 test cases (happy path, edge cases, error states)
   - Mock dependencies (lucide-react, Firebase)
   - Coverage > 80%

---

**Last Updated:** 30 października 2025  
**Phase:** Phase 2 - Frontend Refactoring  
**Commits:** bd0d4f3 (hooks), bcc0ac8 (components), 6c289d3 (ExportButtons), a310811 (tests)
