# Multi-Stage Schedule Generation - Instrukcja Użycia

## 📖 Przegląd

Nowy system generowania grafiku wykorzystuje wieloetapowy proces (multi-stage flow), który:
- ✅ Waliduje dane przed wysłaniem do AI
- 📊 Streamuje postęp w czasie rzeczywistym
- 🔧 Wykonuje mikro-optymalizacje
- 👁️ Pozwala na przegląd wstępnego grafiku
- 🔄 Automatycznie retry w przypadku błędów
- 📈 Generuje szczegółowe statystyki i raporty

---

## 🚀 Podstawowe Użycie

### 1. Import

```typescript
import { 
  multiStageScheduleFlow, 
  generateScheduleWithRetry,
  streamScheduleGeneration,
  type MultiStageScheduleInput,
  type ScheduleProgress,
  type CompleteScheduleOutput
} from '@/ai/flows/multi-stage-schedule-generation';
```

### 2. Prosty Sposób (bez streamingu)

```typescript
const input: MultiStageScheduleInput = {
  month: '12',
  year: '2024',
  aiInputV2: JSON.stringify({
    schemaVersion: '2.0',
    context: {
      month: 12,
      year: 2024,
      daysInMonth: 31,
      holidays: ['2024-12-25', '2024-12-26'],
    },
    employees: [...],
    shiftModel: {...},
    guidelines: ['Balansuj godziny równomiernie'],
    objectives: {
      perEmployeeTarget: true,
      minimizeDeviation: true,
      balanceStrategy: 'prefer_full_time_first',
    },
  }),
  optimizationLevel: 'balanced', // 'fast' | 'balanced' | 'thorough'
};

// Z automatycznym retry
const result = await generateScheduleWithRetry(input, 3);

if (result.status === 'completed') {
  const schedule = JSON.parse(result.schedule!);
  console.log('Grafik wygenerowany!', schedule);
  console.log('Statystyki:', result.statistics);
  console.log('Raport jakości:', result.qualityReport);
} else if (result.status === 'failed') {
  console.error('Błąd:', result.error);
}
```

### 3. Ze Streamingiem Postępu

```typescript
async function generateWithProgress() {
  const generator = streamScheduleGeneration(input);
  
  try {
    for await (const progress of generator) {
      // progress: ScheduleProgress
      console.log(`[${progress.stage}] ${progress.progress}% - ${progress.message}`);
      
      // Aktualizuj UI
      updateProgressBar(progress.progress);
      showMessage(progress.message);
      
      // Opcjonalnie: wyświetl częściowe dane
      if (progress.data) {
        console.log('Dodatkowe dane:', progress.data);
      }
    }
    
    const result = await generator.return();
    console.log('Finał:', result);
    
  } catch (error) {
    console.error('Błąd podczas generowania:', error);
  }
}
```

---

## 🎨 Integracja z React

### Komponent z Progress Bar

```typescript
// src/components/schedule/MultiStageScheduleGenerator.tsx

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  streamScheduleGeneration, 
  type ScheduleProgress 
} from '@/ai/flows/multi-stage-schedule-generation';

export function MultiStageScheduleGenerator({ 
  scheduleInput 
}: { 
  scheduleInput: any 
}) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ScheduleProgress | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    setResult(null);

    try {
      const generator = streamScheduleGeneration(scheduleInput);

      for await (const progressUpdate of generator) {
        setProgress(progressUpdate);
      }

      const finalResult = await generator.return();
      setResult(finalResult);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nieznany błąd');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Button 
        onClick={handleGenerate} 
        disabled={isGenerating}
      >
        {isGenerating ? 'Generowanie...' : 'Wygeneruj Grafik'}
      </Button>

      {progress && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-medium capitalize">{progress.stage}</span>
            <span>{progress.progress}%</span>
          </div>
          <Progress value={progress.progress} />
          <p className="text-sm text-muted-foreground">{progress.message}</p>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result && result.status === 'completed' && (
        <div className="border rounded-lg p-4 space-y-2">
          <h3 className="font-semibold">Grafik Wygenerowany! ✓</h3>
          
          <div className="text-sm space-y-1">
            <p><strong>Wynik jakości:</strong> {result.qualityReport?.score}/100</p>
            <p><strong>Balans:</strong> {result.statistics?.balanceScore}/100</p>
            
            {result.qualityReport?.strengths.length > 0 && (
              <div>
                <p className="font-medium text-green-600">Mocne strony:</p>
                <ul className="list-disc list-inside">
                  {result.qualityReport.strengths.map((s: string, i: number) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {result.qualityReport?.issues.length > 0 && (
              <div>
                <p className="font-medium text-orange-600">Problemy:</p>
                <ul className="list-disc list-inside">
                  {result.qualityReport.issues.map((issue: string, i: number) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {result.suggestions && result.suggestions.length > 0 && (
              <div>
                <p className="font-medium">Sugestie AI:</p>
                <ul className="list-disc list-inside">
                  {result.suggestions.map((suggestion: string, i: number) => (
                    <li key={i}>{suggestion}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
```

---

## ⚙️ Opcje Konfiguracji

### Poziomy Optymalizacji

```typescript
type OptimizationLevel = 'fast' | 'balanced' | 'thorough';

// 'fast' - 3 iteracje, szybkie generowanie (1-2 min)
// 'balanced' - 5 iteracji, dobry kompromis (2-4 min) [DOMYŚLNE]
// 'thorough' - 10 iteracji, dokładna optymalizacja (5-8 min)
```

### Przegląd Użytkownika

```typescript
const input: MultiStageScheduleInput = {
  // ... inne pola
  requiresUserReview: true, // Wstrzymaj po wstępnym grafiku
};

const result = await multiStageScheduleFlow(input);

if (result.status === 'awaiting_review') {
  // Pokaż użytkownikowi wstępny grafik
  const draftSchedule = JSON.parse(result.draftSchedule!);
  
  // Po przeglądzie:
  // - Użytkownik akceptuje → zapisz grafik
  // - Użytkownik wprowadza zmiany → wznów flow z poprawkami
  // - Użytkownik odrzuca → wygeneruj ponownie
}
```

---

## 📊 Etapy Generowania

### 1. Validation (Walidacja)
- Sprawdzenie poprawności danych wejściowych
- Wykrycie konfliktów (urlopy, święta)
- Ostrzeżenia o potencjalnych problemach

**Progress:** 0-100%

### 2. Generation (Generowanie)
- Przygotowanie prompta dla AI
- Wysłanie zapytania do Gemini 2.5 Pro
- Parsowanie wygenerowanego grafiku

**Progress:** 0-100%

### 3. Optimization (Optymalizacja)
- Mikro-optymalizacje przez AI Tools
- Balansowanie godzin
- Sprawdzanie limitów

**Progress:** 0-100%

### 4. Review (Przegląd) - OPCJONALNY
- Prezentacja wstępnego grafiku
- Możliwość manualnych poprawek
- Generowanie sugestii

**Progress:** 0-100%

### 5. Finalization (Finalizacja)
- Obliczanie statystyk
- Generowanie raportu jakości
- Finalizacja grafiku

**Progress:** 0-100%

---

## 🔧 Troubleshooting

### Błąd Parsowania AI Output

**Problem:** AI generuje tekst, który nie jest poprawnym JSON-em.

**Rozwiązanie:**
```typescript
// System automatycznie spróbuje ponownie z trybem 'fast'
const result = await generateScheduleWithRetry(input, 3);
```

### Przekroczenie Limitów

**Problem:** Pracownicy przekraczają miesięczne limity godzin.

**Rozwiązanie:**
- Sprawdź `result.statistics.limitViolations`
- Dostosuj `objectives` w inputcie
- Użyj `optimizationLevel: 'thorough'` dla lepszej optymalizacji

### Zbyt Wolne Generowanie

**Problem:** Generowanie trwa zbyt długo.

**Rozwiązanie:**
```typescript
const input: MultiStageScheduleInput = {
  // ... inne pola
  optimizationLevel: 'fast', // Skróć czas do 1-2 min
};
```

### Niezbalansowane Godziny

**Problem:** Niektórzy pracownicy mają znacznie więcej godzin niż inni.

**Rozwiązanie:**
- Sprawdź `result.statistics.balanceScore`
- Dostosuj `objectives.balanceStrategy`
- Dodaj guideline: "Balansuj godziny równomiernie między pracownikami"

---

## 📈 Monitorowanie i Logi

### Włączanie Szczegółowych Logów

```typescript
// W konsoli będziesz widział:
// [Multi-Stage Flow] Próba 1/3
// [validation] Rozpoczynam walidację...
// [generation] Wysyłam zapytanie do AI...
// [optimization] Rozpoczynam optymalizację...
// [finalization] Grafik gotowy! 🎉
```

### Analiza Statystyk

```typescript
if (result.status === 'completed') {
  const stats = result.statistics;
  
  console.log('Średnia godzin na pracownika:', stats.averageHoursPerEmployee);
  console.log('Wynik balansowania:', stats.balanceScore);
  console.log('Naruszenia limitów:', stats.limitViolations.length);
  console.log('Rozkład weekendów:', stats.weekendDistribution);
}
```

---

## 🔮 Przyszłe Rozszerzenia

### Planowane Features
- [ ] AI Tools dla mikro-optymalizacji (balanceWeeklyHours, optimizeWeekend, etc.)
- [ ] Interrupt points - interakcja z użytkownikiem podczas generowania
- [ ] Multi-agent approach - specjalizowane agenty AI
- [ ] Integracja z OR-Tools dla constraint solving
- [ ] Gemini Thinking Mode - wgląd w proces myślenia AI
- [ ] Grounding - uziemienie w zewnętrznych danych (przepisy)

### Możliwe Ulepszenia
- Cache często używanych promptów
- Parallel generation dla dużych grafików
- Incremental optimization - optymalizuj tylko zmienione części
- Historical learning - AI uczy się z poprzednich grafików

---

## 📚 Dodatkowe Zasoby

- [Strategia Generowania Grafiku](./AI_SCHEDULE_GENERATION_STRATEGY.md)
- [Genkit Flows Docs](https://genkit.dev/docs/flows)
- [Genkit Streaming Docs](https://genkit.dev/docs/flows#streaming-flows)
- [Gemini 2.5 Pro Docs](https://ai.google.dev/gemini-api/docs/models/gemini)

---

**Ostatnia aktualizacja:** 29 października 2025
