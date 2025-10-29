# Strategia Generowania Grafiku z AI - Kompleksowa Propozycja

## 📋 Podsumowanie Badań

### Kluczowe Możliwości Genkit
1. **Flows & Multi-step Workflows** - wbudowane wsparcie dla złożonych przepływów
2. **Streaming** - możliwość przesyłania częściowych wyników
3. **Tool Calling** - AI może wykonywać konkretne funkcje i operacje
4. **Structured Output** - gwarancja poprawnego formatu danych wyjściowych
5. **Interrupts** - możliwość wstrzymania procesu i interakcji z użytkownikiem
6. **RAG (Retrieval-Augmented Generation)** - wzbogacanie promptów o kontekst
7. **Evaluation & Monitoring** - wbudowane narzędzia do testowania i monitorowania
8. **Developer UI** - lokalne debugowanie i testowanie przepływów

### Najlepsze Praktyki z Branży (OptaPlanner, Timefold)
- **Constraint Solving** - wykorzystanie solverów do optymalizacji
- **Iteracyjne podejście** - stopniowe ulepszanie rozwiązania
- **Multi-objective optimization** - balansowanie wielu celów jednocześnie
- **Real-time feedback** - natychmiastowa informacja zwrotna
- **Hybrid approach** - połączenie AI z algorytmami optymalizacyjnymi

---

## 🎯 Proponowane Rozwiązanie: Multi-Stage AI Schedule Generation

### Architektura Przepływu

```
┌─────────────────────────────────────────────────────────────────┐
│                    ETAP 1: Walidacja & Przygotowanie             │
├─────────────────────────────────────────────────────────────────┤
│  • Walidacja danych wejściowych (pracownicy, zmiany, limity)    │
│  • Sprawdzenie konfliktów (urlopy, święta)                      │
│  • Przygotowanie kontekstu dla AI                               │
│  • Obliczenie podstawowych statystyk                            │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│              ETAP 2: Generowanie Wstępnego Grafiku               │
├─────────────────────────────────────────────────────────────────┤
│  • AI generuje szkielet grafiku (streaming wyników)             │
│  • Przypisanie pracowników do głównych zmian                    │
│  • Uwzględnienie priorytetów i preferencji                      │
│  • Parsowanie i walidacja częściowych wyników                   │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                 ETAP 3: Optymalizacja Lokalna                    │
├─────────────────────────────────────────────────────────────────┤
│  • AI Tools wykonują mikro-optymalizacje:                       │
│    - balanceWeeklyHours() - wyrównanie godzin                   │
│    - checkMonthlyLimits() - sprawdzenie limitów                 │
│    - optimizeWeekend() - optymalizacja weekendów                │
│  • Streaming postępu optymalizacji                              │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│              ETAP 4: Interrupt - Przegląd Użytkownika            │
├─────────────────────────────────────────────────────────────────┤
│  • Prezentacja wstępnego grafiku użytkownikowi                  │
│  • Wyświetlenie statystyk i potencjalnych problemów             │
│  • Możliwość manualnych poprawek                                │
│  • Decyzja: Akceptuj / Popraw / Regeneruj                       │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│               ETAP 5: Finalna Optymalizacja                      │
├─────────────────────────────────────────────────────────────────┤
│  • AI generuje sugestie ulepszeń                                │
│  • Ostateczne sprawdzenie zgodności z przepisami                │
│  • Generowanie raportu jakości grafiku                          │
│  • Zapis do bazy danych                                         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔧 Implementacja Techniczna

### 1. Nowa Struktura Flow

```typescript
// src/ai/flows/multi-stage-schedule-generation.ts

export const multiStageScheduleFlow = ai.defineFlow(
  {
    name: 'multiStageScheduleFlow',
    inputSchema: MultiStageScheduleInputSchema,
    streamSchema: ScheduleProgressSchema, // Streaming postępu
    outputSchema: CompleteScheduleOutputSchema,
  },
  async (input, { sendChunk }) => {
    
    // ETAP 1: Walidacja & Przygotowanie
    sendChunk({ stage: 'validation', progress: 0, message: 'Rozpoczynam walidację...' });
    const validationResult = await ai.run('validate-input', async () => {
      return validateScheduleInput(input);
    });
    
    if (!validationResult.isValid) {
      throw new Error(`Błędy walidacji: ${validationResult.errors.join(', ')}`);
    }
    sendChunk({ stage: 'validation', progress: 100, message: 'Walidacja zakończona' });

    // ETAP 2: Generowanie Wstępnego Grafiku
    sendChunk({ stage: 'generation', progress: 0, message: 'Generuję wstępny grafik...' });
    const { stream, response } = await ai.generateStream({
      model: googleAI.model('gemini-2.5-pro'),
      prompt: buildInitialSchedulePrompt(input),
      output: { schema: DraftScheduleSchema },
      tools: [
        assignEmployeeTool,
        checkAvailabilityTool,
        calculateHoursTool,
      ],
    });

    let draftSchedule = null;
    for await (const chunk of stream) {
      // Streaming częściowych wyników
      if (chunk.toolRequest) {
        sendChunk({ 
          stage: 'generation', 
          progress: 50, 
          message: `Wykonuję: ${chunk.toolRequest.name}` 
        });
      }
      if (chunk.text) {
        sendChunk({ 
          stage: 'generation', 
          progress: 75, 
          message: 'Parsowanie wyników...' 
        });
      }
    }
    
    draftSchedule = await response;
    sendChunk({ stage: 'generation', progress: 100, message: 'Wstępny grafik gotowy' });

    // ETAP 3: Optymalizacja Lokalna
    sendChunk({ stage: 'optimization', progress: 0, message: 'Optymalizuję grafik...' });
    const optimizedSchedule = await ai.run('local-optimization', async () => {
      return await localOptimization(draftSchedule, input, sendChunk);
    });
    sendChunk({ stage: 'optimization', progress: 100, message: 'Optymalizacja zakończona' });

    // ETAP 4: Interrupt - Przegląd (opcjonalny)
    if (input.requiresUserReview) {
      sendChunk({ stage: 'review', progress: 0, message: 'Oczekiwanie na przegląd...' });
      // Tutaj następuje przerwanie - użytkownik przegląda grafik w UI
      // Flow może zostać wznowione z poprawkami użytkownika
      return {
        status: 'awaiting_review',
        draftSchedule: optimizedSchedule,
        statistics: calculateStatistics(optimizedSchedule),
        suggestions: generateSuggestions(optimizedSchedule),
      };
    }

    // ETAP 5: Finalizacja
    sendChunk({ stage: 'finalization', progress: 0, message: 'Finalizuję grafik...' });
    const finalSchedule = await ai.run('finalize-schedule', async () => {
      return await finalizeSchedule(optimizedSchedule, input);
    });
    sendChunk({ stage: 'finalization', progress: 100, message: 'Grafik gotowy!' });

    return {
      status: 'completed',
      schedule: finalSchedule,
      statistics: calculateStatistics(finalSchedule),
      qualityReport: generateQualityReport(finalSchedule),
    };
  }
);
```

### 2. AI Tools dla Mikro-optymalizacji

```typescript
// src/ai/tools/schedule-optimization-tools.ts

// Tool 1: Balansowanie godzin tygodniowych
const balanceWeeklyHoursTool = ai.defineTool(
  {
    name: 'balanceWeeklyHours',
    description: 'Wyrównuje liczbę godzin pracowników w danym tygodniu',
    inputSchema: z.object({
      weekSchedule: z.record(z.any()),
      targetHours: z.number(),
      employeeIds: z.array(z.string()),
    }),
    outputSchema: z.object({
      balancedSchedule: z.record(z.any()),
      improvements: z.array(z.string()),
    }),
  },
  async ({ weekSchedule, targetHours, employeeIds }) => {
    // Algorytm balansowania godzin
    const balancedSchedule = { ...weekSchedule };
    const improvements = [];
    
    // ... logika balansowania ...
    
    return { balancedSchedule, improvements };
  }
);

// Tool 2: Sprawdzanie limitów miesięcznych
const checkMonthlyLimitsTool = ai.defineTool(
  {
    name: 'checkMonthlyLimits',
    description: 'Sprawdza czy pracownicy nie przekraczają miesięcznych limitów godzin',
    inputSchema: z.object({
      schedule: z.record(z.any()),
      employees: z.array(z.any()),
    }),
    outputSchema: z.object({
      violations: z.array(z.object({
        employeeId: z.string(),
        currentHours: z.number(),
        limit: z.number(),
        excess: z.number(),
      })),
      isValid: z.boolean(),
    }),
  },
  async ({ schedule, employees }) => {
    const violations = [];
    
    // ... sprawdzanie limitów ...
    
    return {
      violations,
      isValid: violations.length === 0,
    };
  }
);

// Tool 3: Optymalizacja weekendów
const optimizeWeekendTool = ai.defineTool(
  {
    name: 'optimizeWeekend',
    description: 'Równomierne rozłożenie pracy w weekendy między pracowników',
    inputSchema: z.object({
      schedule: z.record(z.any()),
      employees: z.array(z.any()),
    }),
    outputSchema: z.object({
      optimizedSchedule: z.record(z.any()),
      weekendDistribution: z.record(z.number()),
    }),
  },
  async ({ schedule, employees }) => {
    // ... logika optymalizacji weekendów ...
    
    return {
      optimizedSchedule: schedule,
      weekendDistribution: {},
    };
  }
);
```

### 3. Streaming Progress Handler

```typescript
// src/ai/handlers/schedule-progress-handler.ts

export interface ScheduleProgress {
  stage: 'validation' | 'generation' | 'optimization' | 'review' | 'finalization';
  progress: number; // 0-100
  message: string;
  data?: any;
}

export async function* streamScheduleGeneration(input: MultiStageScheduleInput) {
  const response = multiStageScheduleFlow.stream(input);
  
  for await (const chunk of response.stream) {
    // Przekazuj postęp do UI
    yield chunk as ScheduleProgress;
  }
  
  const finalResult = await response.output;
  return finalResult;
}
```

### 4. Enhanced Error Handling & Retry Logic

```typescript
// src/ai/flows/schedule-generation-with-retry.ts

export async function generateScheduleWithRetry(
  input: MultiStageScheduleInput,
  maxRetries: number = 3
): Promise<CompleteScheduleOutput> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[AI] Próba generowania grafiku (${attempt}/${maxRetries})`);
      
      const result = await multiStageScheduleFlow(input);
      
      // Walidacja wyniku
      if (!validateScheduleOutput(result)) {
        throw new Error('Wygenerowany grafik nie spełnia wymagań');
      }
      
      console.log('[AI] Grafik wygenerowany pomyślnie');
      return result;
      
    } catch (error) {
      lastError = error as Error;
      console.error(`[AI] Błąd w próbie ${attempt}:`, error);
      
      // Jeśli to błąd parsowania, spróbuj z uproszczonym promptem
      if (error.message.includes('parsing') && attempt < maxRetries) {
        console.log('[AI] Próbuję z uproszczonym promptem...');
        input = simplifyPrompt(input);
      }
      
      // Czekaj przed kolejną próbą (exponential backoff)
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new Error(`Nie udało się wygenerować grafiku po ${maxRetries} próbach. Ostatni błąd: ${lastError?.message}`);
}
```

---

## 🚀 Zalety Proponowanego Rozwiązania

### 1. **Lepsza Diagnostyka Błędów**
- Każdy etap jest osobno logowany i monitorowany
- Łatwo zidentyfikować, gdzie wystąpił problem (walidacja, generowanie, optymalizacja)
- Streaming pozwala śledzić postęp w czasie rzeczywistym

### 2. **Większa Niezawodność**
- Walidacja danych wejściowych przed wysłaniem do AI
- Retry logic z exponential backoff
- Fallback do uproszczonego prompta w przypadku błędów parsowania

### 3. **Lepsze UX**
- Użytkownik widzi postęp generowania (0-100%)
- Możliwość przerwania i manualnej poprawki
- Natychmiastowa informacja zwrotna na każdym etapie

### 4. **Elastyczność**
- AI Tools pozwalają na mikro-optymalizacje
- Możliwość łatwego dodawania nowych narzędzi optymalizacyjnych
- Interrupt points umożliwiają interakcję z użytkownikiem

### 5. **Skalowalność**
- Możliwość przetwarzania dużych grafików (dzielenie na części)
- Streaming redukuje zużycie pamięci
- Parallel processing dla niezależnych etapów

---

## 📊 Porównanie z Obecnym Rozwiązaniem

| Aspekt | Obecne | Proponowane |
|--------|--------|-------------|
| **Obsługa błędów** | Jeden try-catch | Multi-stage z retry logic |
| **Feedback użytkownika** | Brak (lub końcowy) | Real-time streaming |
| **Optymalizacja** | Tylko AI | AI + dedicated tools |
| **Walidacja** | Po fakcie | Na każdym etapie |
| **Interakcja** | Brak | Interrupt points |
| **Debugowanie** | Trudne | Genkit Dev UI + traces |
| **Testowalność** | Średnia | Wysoka (każdy etap osobno) |

---

## 🔍 Integracja z Najnowszymi Narzędziami AI

### 1. **Gemini 2.5 Flash Thinking Mode** (Nowy - 2025)
- Gemini 2.5 Flash ma tryb "thinking" - AI pokazuje swój proces myślenia
- Można wykorzystać do debugowania decyzji AI
- Pomaga zrozumieć, dlaczego AI przypisał pracownika do danej zmiany

```typescript
const { output, thinking } = await ai.generate({
  model: googleAI.model('gemini-2.5-flash'),
  config: { thinkingConfig: { enabled: true } },
  prompt: 'Wygeneruj grafik...',
});

console.log('AI Thinking:', thinking); // Proces myślenia AI
```

### 2. **Google AI Studio Grounding** (Nowy)
- Możliwość "uziemienia" AI w konkretnych danych (np. aktualne przepisy pracy)
- AI może odwoływać się do zewnętrznych źródeł danych
- Zwiększa dokładność przy skomplikowanych przepisach

### 3. **Multi-Agent Approach** (Trend 2025)
- Agent 1: Specjalista od balansowania godzin
- Agent 2: Specjalista od przepisów prawnych
- Agent 3: Specjalista od preferencji pracowników
- Każdy agent daje swoją sugestię, a główny agent podejmuje ostateczną decyzję

---

## 🎬 Przykładowy Przepływ w Praktyce

```typescript
// W UI użytkownika:
const progressHandler = (progress: ScheduleProgress) => {
  // Aktualizuj progress bar
  updateProgressBar(progress.progress);
  
  // Pokaż komunikat
  showMessage(progress.message);
  
  // Jeśli są dane częściowe, wyświetl
  if (progress.data?.partialSchedule) {
    renderPartialSchedule(progress.data.partialSchedule);
  }
};

// Rozpocznij generowanie z streamingiem
const generator = streamScheduleGeneration(scheduleInput);

for await (const progress of generator) {
  progressHandler(progress);
}

// Jeśli status === 'awaiting_review', pokaż UI do przeglądu
if (result.status === 'awaiting_review') {
  showReviewUI(result.draftSchedule, result.suggestions);
  
  // Po przeglądzie użytkownik może:
  // 1. Zaakceptować
  // 2. Wprowadzić zmiany i kontynuować flow
  // 3. Odrzucić i wygenerować ponownie
}
```

---

## 📝 Następne Kroki Implementacji

### Faza 1: Podstawy (Tydzień 1-2)
- [ ] Implementacja struktury multi-stage flow
- [ ] Dodanie podstawowego streamingu postępu
- [ ] Walidacja danych wejściowych
- [ ] Enhanced error handling z retry logic

### Faza 2: Narzędzia Optymalizacji (Tydzień 3-4)
- [ ] Implementacja AI Tools (balanceWeeklyHours, checkMonthlyLimits, etc.)
- [ ] Integracja z obecnym systemem walidacji
- [ ] Testy jednostkowe dla każdego narzędzia

### Faza 3: UI & UX (Tydzień 5-6)
- [ ] Progress bar w czasie rzeczywistym
- [ ] UI do przeglądu wstępnego grafiku
- [ ] System sugestii i poprawek
- [ ] Wizualizacja statystyk

### Faza 4: Optymalizacja & Monitoring (Tydzień 7-8)
- [ ] Wykorzystanie Genkit Dev UI do debugowania
- [ ] Implementacja metryk jakości grafiku
- [ ] A/B testing różnych strategii
- [ ] Dokumentacja i testy E2E

---

## 🔗 Dodatkowe Zasoby

### Dokumentacja
- [Genkit Flows](https://genkit.dev/docs/flows)
- [Genkit Tool Calling](https://genkit.dev/docs/tool-calling)
- [Genkit Streaming](https://genkit.dev/docs/flows#streaming-flows)
- [Genkit Interrupts](https://genkit.dev/docs/interrupts)

### Inspiracje z Open Source
- [OptaPlanner](https://github.com/apache/incubator-kie-optaplanner) - constraint solver
- [Timefold Solver](https://github.com/TimefoldAI/timefold-solver) - planning optimization
- [Nurse Scheduling](https://github.com/j3soon/nurse-scheduling) - healthcare scheduling

### Narzędzia do Rozważenia
- **OR-Tools** (Google) - do constraint solving
- **PuLP** (Python) - do linear programming
- **Optuna** - do hyperparameter tuning promptów AI

---

## 💡 Podsumowanie

Proponowane rozwiązanie wykorzystuje **wszystkie mocne strony Genkit**:
1. **Flows** - strukturyzacja procesu generowania
2. **Streaming** - real-time feedback dla użytkownika
3. **Tool Calling** - dedykowane narzędzia optymalizacyjne
4. **Interrupts** - interakcja z użytkownikiem w kluczowych momentach
5. **Error Handling** - graceful degradation i retry logic

Podejście **multi-stage** dzieli złożony problem na mniejsze, łatwiej testowalne części. Każdy etap może być osobno debugowany, optymalizowany i monitorowany.

**Streaming** zapewnia lepsze UX - użytkownik widzi, co się dzieje i może przerwać proces, jeśli coś pójdzie nie tak.

**AI Tools** pozwalają na precyzyjną kontrolę nad optymalizacją - AI nie musi "zgadywać", jak zbalansować godziny, tylko wywołuje dedykowane narzędzie.

To rozwiązanie jest **skalowalne**, **testowalne** i **łatwe w utrzymaniu** - idealne dla produkcyjnego środowiska! 🎉
