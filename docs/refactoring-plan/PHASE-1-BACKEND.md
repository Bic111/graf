# 🔧 FAZA 1: Backend - Multi-Stage Flow Integration

## 📋 Spis Treści

1. [Przegląd Fazy](#przegląd-fazy)
2. [Dzień 1: Setup i Feature Flag](#dzień-1-setup-i-feature-flag)
3. [Dzień 2: Integracja Flow](#dzień-2-integracja-flow)
4. [Dzień 3: Testing i Rollout](#dzień-3-testing-i-rollout)
5. [Checklisty](#checklisty)

---

## 🎯 Przegląd Fazy

### Co Robimy w Tej Fazie?

Integrujemy nowy `multi-stage-schedule-generation.ts` z aplikacją, **BEZ** zmieniania frontendu.

### Cele:

- ✅ Dodać feature flag do kontrolowania flow
- ✅ Zintegrować multi-stage flow z istniejącym API
- ✅ Przetestować nowy flow
- ✅ Zachować backward compatibility (stary flow działa)

### Czas: 3-5 dni

### Bezpieczeństwo:

- 🔒 Stary flow pozostaje niezmieniony
- 🔒 Możliwość natychmiastowego rollbacku
- 🔒 Testy na każdym etapie

---

## 📅 Dzień 1: Setup i Feature Flag

### ⏰ Czas: 2-3 godziny

### 🎯 Cel Dnia:

Przygotować infrastrukturę dla nowego flow bez zmieniania działającego kodu.

---

### Krok 1.1: Backup i Branch ⏱️ 10 min

**Co robisz:**
Tworzysz backup obecnego stanu i nowy branch do pracy.

**Instrukcje:**

```bash
# 1. Sprawdź czy masz niezatwierdzone zmiany
git status

# 2. Jeśli są zmiany, zatwierdź je:
git add .
git commit -m "Pre-refactor backup"

# 3. Utwórz backup branch
git checkout -b backup-before-multistage-$(date +%Y%m%d)

# 4. Wróć do main
git checkout main

# 5. Utwórz roboczy branch
git checkout -b feature/multi-stage-backend-integration

# 6. Sprawdź czy jesteś na poprawnym branchu
git branch
# Powinno pokazać: * feature/multi-stage-backend-integration
```

**✅ Sprawdzenie:**
```bash
# Powinieneś zobaczyć 2 nowe branche:
git branch --list | grep -E "(backup|feature)"
```

**🎉 Sukces jeśli:**
- Widzisz `backup-before-multistage-YYYYMMDD`
- Widzisz `feature/multi-stage-backend-integration`
- Jesteś na branchu `feature/multi-stage-backend-integration` (gwiazdka *)

---

### Krok 1.2: Sprawdź Obecne Pliki ⏱️ 10 min

**Co robisz:**
Weryfikujesz jakie pliki już istnieją w projekcie.

**Instrukcje:**

```bash
# 1. Sprawdź strukturę folderów AI
ls -la src/ai/flows/

# 2. Zobacz zawartość obecnego pliku generowania
code src/ai/flows/ai-schedule-generation.ts
```

**Co powinieneś zobaczyć:**

```
src/ai/flows/
├─ ai-schedule-generation.ts       ← STARY (mamy)
└─ multi-stage-schedule-generation.ts  ← NOWY (może już być!)
```

**Jeśli `multi-stage-schedule-generation.ts` JUŻ ISTNIEJE:**
- ✅ Super! Przejdź do kroku 1.3
- Plik został utworzony wcześniej

**Jeśli `multi-stage-schedule-generation.ts` NIE ISTNIEJE:**
- ⚠️ Musimy go utworzyć
- Zobacz sekcję "Tworzenie Multi-Stage Flow" poniżej

---

#### Opcjonalnie: Tworzenie Multi-Stage Flow

**⚠️ Rób to TYLKO jeśli plik nie istnieje!**

```bash
# 1. Utwórz nowy plik
touch src/ai/flows/multi-stage-schedule-generation.ts

# 2. Otwórz w VS Code
code src/ai/flows/multi-stage-schedule-generation.ts
```

**3. Skopiuj zawartość z dokumentacji:**

```typescript
// src/ai/flows/multi-stage-schedule-generation.ts

import { ai } from '../genkit';
import { z } from 'zod';

// Schema dla postępu
export const ScheduleProgressSchema = z.object({
  stage: z.enum(['validation', 'generation', 'optimization', 'review', 'finalization'] as const),
  progress: z.number().min(0).max(100),
  message: z.string(),
  details: z.record(z.any()).optional(),
});

export type ScheduleProgress = z.infer<typeof ScheduleProgressSchema>;

// Schema dla wejścia
export const MultiStageScheduleInputSchema = z.object({
  employees: z.array(z.any()),
  dates: z.object({
    start: z.string(),
    end: z.string(),
  }),
  constraints: z.record(z.any()),
  aiGuidelines: z.string().optional(),
});

// Schema dla wyjścia
export const CompleteScheduleOutputSchema = z.object({
  schedule: z.array(z.any()),
  summary: z.object({
    totalHours: z.number(),
    employeesScheduled: z.number(),
    warnings: z.array(z.string()),
  }),
  metadata: z.object({
    generatedAt: z.string(),
    stages: z.array(z.object({
      name: z.string(),
      duration: z.number(),
      success: z.boolean(),
    })),
  }),
});

// Główny flow
export const multiStageScheduleFlow = ai.defineStreamingFlow({
  name: 'multiStageScheduleFlow',
  inputSchema: MultiStageScheduleInputSchema,
  outputSchema: CompleteScheduleOutputSchema,
  streamSchema: ScheduleProgressSchema,
},
async (input, { sendChunk }) => {
  const startTime = Date.now();
  const stages: any[] = [];

  try {
    // STAGE 1: Validation
    sendChunk({
      stage: 'validation' as const,
      progress: 20,
      message: 'Walidacja danych wejściowych...',
    });

    const validationResult = await validateScheduleInput(input);
    stages.push({
      name: 'validation',
      duration: Date.now() - startTime,
      success: true,
    });

    // STAGE 2: Generation
    sendChunk({
      stage: 'generation' as const,
      progress: 40,
      message: 'Generowanie bazowego grafiku...',
    });

    const baseSchedule = await generateBaseSchedule(input);
    stages.push({
      name: 'generation',
      duration: Date.now() - startTime,
      success: true,
    });

    // STAGE 3: Optimization
    sendChunk({
      stage: 'optimization' as const,
      progress: 60,
      message: 'Optymalizacja rozkładu godzin...',
    });

    const optimizedSchedule = await optimizeSchedule(baseSchedule);
    stages.push({
      name: 'optimization',
      duration: Date.now() - startTime,
      success: true,
    });

    // STAGE 4: Review
    sendChunk({
      stage: 'review' as const,
      progress: 80,
      message: 'Sprawdzanie poprawności...',
    });

    const reviewResult = await reviewSchedule(optimizedSchedule);
    stages.push({
      name: 'review',
      duration: Date.now() - startTime,
      success: true,
    });

    // STAGE 5: Finalization
    sendChunk({
      stage: 'finalization' as const,
      progress: 100,
      message: 'Finalizacja grafiku...',
    });

    const finalSchedule = await finalizeSchedule(reviewResult);
    stages.push({
      name: 'finalization',
      duration: Date.now() - startTime,
      success: true,
    });

    // Return final result
    return {
      schedule: finalSchedule.schedule,
      summary: {
        totalHours: calculateTotalHours(finalSchedule.schedule),
        employeesScheduled: countEmployees(finalSchedule.schedule),
        warnings: finalSchedule.warnings || [],
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        stages,
      },
    };
  } catch (error) {
    console.error('Multi-stage flow error:', error);
    throw error;
  }
});

// Helper functions (implementacja uproszczona)
async function validateScheduleInput(input: any) {
  // TODO: Implement validation logic
  return { valid: true };
}

async function generateBaseSchedule(input: any) {
  // TODO: Implement generation logic
  return { schedule: [] };
}

async function optimizeSchedule(schedule: any) {
  // TODO: Implement optimization logic
  return schedule;
}

async function reviewSchedule(schedule: any) {
  // TODO: Implement review logic
  return schedule;
}

async function finalizeSchedule(schedule: any) {
  // TODO: Implement finalization logic
  return { schedule: schedule.schedule, warnings: [] };
}

function calculateTotalHours(schedule: any[]): number {
  // TODO: Implement calculation
  return 0;
}

function countEmployees(schedule: any[]): number {
  // TODO: Implement counting
  return 0;
}
```

**4. Zapisz plik (Ctrl+S)**

**5. Sprawdź czy kompiluje się bez błędów:**

```bash
# Uruchom TypeScript check
npx tsc --noEmit
```

**✅ Sprawdzenie:**
- Brak błędów kompilacji
- Plik istnieje w `src/ai/flows/multi-stage-schedule-generation.ts`

---

### Krok 1.3: Dodaj Feature Flag ⏱️ 15 min

**Co robisz:**
Dodajesz zmienną środowiskową do kontrolowania, który flow jest używany.

**Instrukcje:**

```bash
# 1. Otwórz (lub utwórz) plik .env.local
code .env.local
```

**2. Dodaj na końcu pliku:**

```bash
# Feature Flags
NEXT_PUBLIC_USE_MULTI_STAGE=false
```

**⚠️ Ważne:**
- `false` = stary flow (domyślnie)
- `true` = nowy multi-stage flow (po testach)

**3. Zapisz plik (Ctrl+S)**

**4. Dodaj do .gitignore (jeśli jeszcze nie ma):**

```bash
# Sprawdź czy .env.local jest ignorowany
cat .gitignore | grep ".env.local"

# Jeśli NIE ma, dodaj:
echo ".env.local" >> .gitignore
```

**✅ Sprawdzenie:**

```bash
# 1. Plik istnieje
ls -la | grep .env.local

# 2. Jest ignorowany przez git
git check-ignore .env.local
# Output: .env.local (jeśli działa)
```

---

### Krok 1.4: Utwórz Helper do Feature Flag ⏱️ 20 min

**Co robisz:**
Tworzysz pomocniczą funkcję do sprawdzania feature flaga.

**Instrukcje:**

```bash
# 1. Otwórz plik feature flags
code src/lib/feature-flags.ts
```

**2. Jeśli plik NIE ISTNIEJE, utwórz go:**

```typescript
// src/lib/feature-flags.ts

/**
 * Feature Flags Configuration
 * 
 * Umożliwia kontrolowanie funkcjonalności bez zmiany kodu.
 */

export const FeatureFlags = {
  /**
   * Czy używać multi-stage flow dla generowania grafiku
   * 
   * false = stary single-stage flow (domyślnie)
   * true = nowy multi-stage flow z streamingiem
   */
  useMultiStageFlow: () => {
    return process.env.NEXT_PUBLIC_USE_MULTI_STAGE === 'true';
  },

  /**
   * Helper do logowania stanu feature flaga
   */
  logStatus: () => {
    console.log('Feature Flags Status:', {
      useMultiStageFlow: FeatureFlags.useMultiStageFlow(),
    });
  },
} as const;

export default FeatureFlags;
```

**3. Zapisz plik (Ctrl+S)**

**4. Test - Otwórz konsolę Node.js:**

```bash
# Uruchom Node REPL
node

# W konsoli Node:
process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'false';
const useMulti = process.env.NEXT_PUBLIC_USE_MULTI_STAGE === 'true';
console.log('Use multi-stage:', useMulti); // false

process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'true';
const useMulti2 = process.env.NEXT_PUBLIC_USE_MULTI_STAGE === 'true';
console.log('Use multi-stage:', useMulti2); // true

# Wyjdź z konsoli
.exit
```

**✅ Sprawdzenie:**
- Plik `src/lib/feature-flags.ts` istnieje
- Funkcja zwraca `boolean`
- TypeScript się kompiluje bez błędów

---

### Krok 1.5: Test Feature Flag w Aplikacji ⏱️ 30 min

**Co robisz:**
Testujesz czy feature flag działa w działającej aplikacji.

**Instrukcje:**

```bash
# 1. Uruchom aplikację deweloperską
npm run dev
# LUB
pnpm dev
```

**2. Otwórz plik schedule page:**

```bash
code src/app/schedule/page.tsx
```

**3. Dodaj tymczasowy console.log na początku komponentu (testowo):**

```typescript
// Znajdź początek komponentu (около linii 20-30)
// Dodaj ZARAZ PO import statements, PRZED export default function:

import FeatureFlags from '@/lib/feature-flags';

// ... reszta importów ...

export default function SchedulePage() {
  // DODAJ TE LINIE (testowo):
  useEffect(() => {
    console.log('🚩 Feature Flag Test:', FeatureFlags.useMultiStageFlow());
    FeatureFlags.logStatus();
  }, []);

  // ... reszta kodu ...
```

**4. Zapisz plik (Ctrl+S)**

**5. Otwórz przeglądarkę:**
- Idź do: http://localhost:3000/schedule
- Otwórz DevTools (F12)
- Przejdź do zakładki "Console"

**6. Sprawdź output w konsoli:**

Powinieneś zobaczyć:
```
🚩 Feature Flag Test: false
Feature Flags Status: { useMultiStageFlow: false }
```

**7. Testuj zmianę flaga:**

```bash
# A. Zatrzymaj serwer (Ctrl+C w terminalu)

# B. Zmień .env.local:
# NEXT_PUBLIC_USE_MULTI_STAGE=true

# C. Uruchom ponownie:
npm run dev

# D. Odśwież przeglądarkę (Ctrl+R)

# E. Sprawdź konsolę - powinno być:
# 🚩 Feature Flag Test: true
# Feature Flags Status: { useMultiStageFlow: true }
```

**8. Przywróć domyślne ustawienie:**

```bash
# Zatrzymaj serwer

# Zmień .env.local na:
# NEXT_PUBLIC_USE_MULTI_STAGE=false

# Uruchom ponownie
```

**9. Usuń testowy console.log z page.tsx:**

```typescript
// USUŃ te linie:
useEffect(() => {
  console.log('🚩 Feature Flag Test:', FeatureFlags.useMultiStageFlow());
  FeatureFlags.logStatus();
}, []);
```

**✅ Sprawdzenie:**
- Console pokazuje poprawną wartość flaga
- Zmiana `.env.local` działa po restarcie serwera
- Testowy kod został usunięty

---

### Krok 1.6: Commit Postępu ⏱️ 10 min

**Co robisz:**
Zatwierdzasz progress dnia 1.

**Instrukcje:**

```bash
# 1. Sprawdź zmienione pliki
git status

# 2. Zobacz różnice
git diff

# 3. Dodaj pliki do commit
git add .env.local
git add src/lib/feature-flags.ts
git add src/ai/flows/multi-stage-schedule-generation.ts  # Jeśli utworzony

# 4. Commit
git commit -m "feat: Add feature flag for multi-stage flow

- Add NEXT_PUBLIC_USE_MULTI_STAGE flag to .env.local
- Create FeatureFlags helper in src/lib/feature-flags.ts
- Add multi-stage-schedule-generation.ts flow (if created)
- Tested flag switching functionality

Phase 1 Day 1 Complete ✓"

# 5. Sprawdź commit
git log -1
```

**✅ Sprawdzenie:**
- Commit się powiódł
- Wszystkie nowe pliki są w commicie
- Commit message jest jasny

---

### 🎉 Dzień 1 - Podsumowanie

**Co zostało zrobione:**

- ✅ Backup i roboczy branch utworzone
- ✅ Multi-stage flow file sprawdzony/utworzony
- ✅ Feature flag dodany do `.env.local`
- ✅ FeatureFlags helper utworzony
- ✅ Testy feature flaga przeprowadzone
- ✅ Commit postępu wykonany

**Pliki zmodyfikowane/utworzone:**

- `.env.local` - Feature flag
- `src/lib/feature-flags.ts` - Helper
- `src/ai/flows/multi-stage-schedule-generation.ts` - (jeśli tworzony)

**Następny krok:**

➡️ **Dzień 2: Integracja Flow** - Połączenie multi-stage z API

**Możesz zrobić przerwę!** ☕

---

## 📅 Dzień 2: Integracja Flow

### ⏰ Czas: 3-4 godziny

### 🎯 Cel Dnia:

Zintegrować multi-stage flow z istniejącym API, zachowując backward compatibility.

---

### Krok 2.1: Analiza Obecnego API ⏱️ 30 min

**Co robisz:**
Znajdziesz gdzie obecnie jest wywoływany stary flow.

**Instrukcje:**

```bash
# 1. Szukaj wywołań obecnego flow
grep -r "scheduleFlow" src/ --include="*.ts" --include="*.tsx"
```

**Prawdopodobnie znajdziesz w:**
- `src/app/schedule/page.tsx`
- `src/lib/actions.ts` (jeśli istnieje)
- Inny plik z logiką API

**2. Otwórz plik gdzie jest wywołanie:**

```bash
# Przykład:
code src/app/schedule/page.tsx
```

**3. Znajdź funkcję handleGenerateSchedule (lub podobną):**

Powinna wyglądać mniej więcej tak:

```typescript
const handleGenerateSchedule = async () => {
  try {
    setIsLoading(true);
    
    // Wywołanie starego flow
    const result = await scheduleFlow.runFlow({
      employees,
      dates,
      constraints,
      aiGuidelines,
    });
    
    // ... obsługa rezultatu ...
  } catch (error) {
    console.error(error);
  } finally {
    setIsLoading(false);
  }
};
```

**4. Zanotuj:**
- Nazwę pliku
- Nazwę funkcji
- Linię gdzie jest wywołanie

**✅ Sprawdzenie:**
- Znalazłeś miejsce wywołania starego flow
- Rozumiesz jak dane są przekazywane
- Rozumiesz jak rezultat jest obsługiwany

---

### Krok 2.2: Dodaj Import Nowego Flow ⏱️ 10 min

**Co robisz:**
Dodajesz import multi-stage flow do pliku.

**Instrukcje:**

**1. W pliku gdzie znalazłeś handleGenerateSchedule (np. page.tsx):**

Znajdź sekcję imports na górze i dodaj:

```typescript
// Znajdź istniejący import:
import { scheduleFlow } from '@/ai/flows/ai-schedule-generation';

// DODAJ OBOK:
import { multiStageScheduleFlow } from '@/ai/flows/multi-stage-schedule-generation';
import FeatureFlags from '@/lib/feature-flags';
```

**2. Zapisz plik (Ctrl+S)**

**3. Sprawdź błędy kompilacji:**

```bash
# W terminalu gdzie npm run dev:
# Powinieneś NIE widzieć błędów związanych z importem
```

**✅ Sprawdzenie:**
- Import się kompiluje
- Brak błędów TypeScript
- IDE (VS Code) podświetla import na zielono (lub normalnie, nie na czerwono)

---

### Krok 2.3: Refactor handleGenerateSchedule ⏱️ 45 min

**Co robisz:**
Modyfikujesz funkcję generowania aby używała feature flaga.

**Instrukcje:**

**1. Znajdź funkcję `handleGenerateSchedule`**

**2. Przepisz ją według tego schematu:**

```typescript
const handleGenerateSchedule = async () => {
  try {
    setIsLoading(true);
    setError(null);

    // Przygotuj dane wejściowe
    const inputData = {
      employees: employees,
      dates: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      constraints: constraints,
      aiGuidelines: aiGuidelines || '',
    };

    // NOWE: Sprawdź feature flag
    const useMultiStage = FeatureFlags.useMultiStageFlow();
    console.log('🚩 Using multi-stage flow:', useMultiStage);

    let result;

    if (useMultiStage) {
      // === NOWY FLOW ===
      console.log('🔵 Running MULTI-STAGE flow...');
      
      // TODO: Dodamy streaming w następnym kroku
      // Na razie tylko wywołanie:
      result = await multiStageScheduleFlow.runFlow(inputData);
      
      console.log('✅ Multi-stage flow completed:', result);
    } else {
      // === STARY FLOW (backup) ===
      console.log('🟡 Running OLD single-stage flow...');
      
      result = await scheduleFlow.runFlow(inputData);
      
      console.log('✅ Old flow completed:', result);
    }

    // Obsługa rezultatu (taka sama dla obu)
    if (result && result.schedule) {
      setSchedule(result.schedule);
      setSuccess(true);
      // ... inne akcje ...
    }

  } catch (error) {
    console.error('❌ Schedule generation error:', error);
    setError(error.message || 'Błąd generowania grafiku');
  } finally {
    setIsLoading(false);
  }
};
```

**3. Zapisz plik (Ctrl+S)**

**4. Sprawdź błędy TypeScript:**

```bash
npx tsc --noEmit
```

**Możliwe błędy i rozwiązania:**

**Błąd: "Property 'schedule' does not exist on type..."**

```typescript
// Dodaj type guard:
if (result && typeof result === 'object' && 'schedule' in result) {
  setSchedule(result.schedule);
}
```

**Błąd: "Cannot find name 'setError'"**

```typescript
// Dodaj state na początku komponentu:
const [error, setError] = useState<string | null>(null);
```

**Błąd: "Cannot find name 'setSuccess'"**

```typescript
// Dodaj state:
const [success, setSuccess] = useState(false);
```

**✅ Sprawdzenie:**
- Kod się kompiluje
- Funkcja ma obie ścieżki (if/else)
- Console.log pomaga w debugowaniu

---

### Krok 2.4: Test - Stary Flow ⏱️ 20 min

**Co robisz:**
Testujesz czy stary flow nadal działa.

**Instrukcje:**

```bash
# 1. Upewnij się że flag jest wyłączony
# .env.local:
NEXT_PUBLIC_USE_MULTI_STAGE=false

# 2. Restart serwera
# Ctrl+C
npm run dev

# 3. Otwórz aplikację
http://localhost:3000/schedule

# 4. Otwórz DevTools (F12) → Console

# 5. Kliknij "Generuj Grafik" (lub podobny przycisk)
```

**Co powinieneś zobaczyć w konsoli:**

```
🚩 Using multi-stage flow: false
🟡 Running OLD single-stage flow...
✅ Old flow completed: {...}
```

**Jeśli DZIAŁA:**
- ✅ Super! Stary flow nie został zepsuty
- Przejdź do kroku 2.5

**Jeśli NIE DZIAŁA:**
- ⚠️ Zobacz błędy w konsoli
- Sprawdź co poszło nie tak
- Zobacz sekcję Troubleshooting

---

### Krok 2.5: Test - Nowy Flow (Bez Streamingu) ⏱️ 20 min

**Co robisz:**
Testujesz czy nowy flow się wywołuje (jeszcze bez streamingu).

**Instrukcje:**

```bash
# 1. WŁĄCZ flag
# .env.local:
NEXT_PUBLIC_USE_MULTI_STAGE=true

# 2. Restart serwera
npm run dev

# 3. Otwórz aplikację i DevTools

# 4. Kliknij "Generuj Grafik"
```

**Co powinieneś zobaczyć:**

```
🚩 Using multi-stage flow: true
🔵 Running MULTI-STAGE flow...
✅ Multi-stage flow completed: {...}
```

**Jeśli DZIAŁA:**
- ✅ Świetnie! Nowy flow jest wywoływany
- Przejdź do kroku 2.6

**Jeśli NIE DZIAŁA:**
- Sprawdź błędy w konsoli
- Możliwe że helper functions w multi-stage-schedule-generation.ts zwracają błędne dane
- Dodaj więcej console.log do debugowania

---

### Krok 2.6: Dodaj Streaming Support (Opcjonalnie) ⏱️ 60 min

**⚠️ Ten krok jest OPCJONALNY w Dzień 2**

**Możesz go zrobić w Dzień 3 lub nawet Fazie 2**

**Co robisz:**
Dodajesz obsługę streamingu z multi-stage flow.

**Instrukcje:**

**1. Dodaj state dla progress:**

```typescript
// Na początku komponentu:
const [progress, setProgress] = useState<{
  stage: string;
  progress: number;
  message: string;
} | null>(null);
```

**2. Modyfikuj wywołanie multi-stage flow:**

```typescript
if (useMultiStage) {
  console.log('🔵 Running MULTI-STAGE flow with streaming...');
  
  // Streaming version
  const stream = await multiStageScheduleFlow.stream(inputData);
  
  for await (const chunk of stream) {
    if (chunk.type === 'chunk') {
      // Update progress
      setProgress({
        stage: chunk.value.stage,
        progress: chunk.value.progress,
        message: chunk.value.message,
      });
      console.log('📊 Progress:', chunk.value);
    } else if (chunk.type === 'output') {
      // Final result
      result = chunk.value;
      console.log('✅ Multi-stage flow completed:', result);
    }
  }
}
```

**3. Dodaj wyświetlanie progress (tymczasowo):**

```tsx
// W JSX, gdzieś widocznym miejscu:
{progress && (
  <div className="bg-blue-100 p-4 rounded">
    <p><strong>Etap:</strong> {progress.stage}</p>
    <p><strong>Postęp:</strong> {progress.progress}%</p>
    <p>{progress.message}</p>
  </div>
)}
```

**4. Test streaming:**

```bash
# 1. Flag WŁĄCZONY
# 2. Restart serwera
# 3. Kliknij "Generuj"
# 4. Powinieneś zobaczyć aktualizujący się progress
```

**✅ Sprawdzenie:**
- Progress się aktualizuje w real-time
- Widzisz kolejne etapy
- Final result się wyświetla

---

### Krok 2.7: Commit Postępu Dnia 2 ⏱️ 10 min

**Instrukcje:**

```bash
# 1. Sprawdź zmiany
git status
git diff

# 2. Dodaj zmiany
git add src/app/schedule/page.tsx  # lub inny plik

# 3. Commit
git commit -m "feat: Integrate multi-stage flow with feature flag

- Add multiStageScheduleFlow import
- Refactor handleGenerateSchedule to use feature flag
- Support both old and new flows based on flag
- Add streaming support (optional)
- Tested both flow paths

Phase 1 Day 2 Complete ✓"

# 4. Sprawdź
git log -1
```

---

### 🎉 Dzień 2 - Podsumowanie

**Co zostało zrobione:**

- ✅ Znaleziono miejsce wywołania starego flow
- ✅ Dodano import nowego flow
- ✅ Zrefactorowano handleGenerateSchedule z feature flagiem
- ✅ Przetestowano oba flow (stary i nowy)
- ✅ Opcjonalnie: Dodano streaming support
- ✅ Commit postępu wykonany

**Pliki zmodyfikowane:**

- `src/app/schedule/page.tsx` (lub podobny)

**Następny krok:**

➡️ **Dzień 3: Testing i Rollout**

---

## 📅 Dzień 3: Testing i Rollout

### ⏰ Czas: 2-3 godziny

### 🎯 Cel Dnia:

Dokładnie przetestować nowy flow i przygotować do rollout.

---

### Krok 3.1: Testy Jednostkowe ⏱️ 60 min

**Co robisz:**
Tworzysz podstawowe testy dla nowego flow.

**⚠️ Jeśli nie masz czasu:** Możesz pominąć i zrobić w przyszłości

**Instrukcje:**

```bash
# 1. Utwórz plik testowy
mkdir -p src/ai/flows/__tests__
touch src/ai/flows/__tests__/multi-stage-schedule-generation.test.ts
```

**2. Dodaj podstawowe testy:**

```typescript
// src/ai/flows/__tests__/multi-stage-schedule-generation.test.ts

import { multiStageScheduleFlow } from '../multi-stage-schedule-generation';

describe('Multi-Stage Schedule Flow', () => {
  it('should be defined', () => {
    expect(multiStageScheduleFlow).toBeDefined();
  });

  it('should have correct name', () => {
    expect(multiStageScheduleFlow.name).toBe('multiStageScheduleFlow');
  });

  // TODO: Add more tests
});
```

**3. Uruchom testy:**

```bash
npm test -- multi-stage-schedule-generation
# LUB
pnpm test multi-stage-schedule-generation
```

**✅ Sprawdzenie:**
- Testy przechodzą
- Brak błędów

---

### Krok 3.2: Testy E2E (End-to-End) ⏱️ 45 min

**Co robisz:**
Testujesz cały przepływ w aplikacji.

**Instrukcje - Test Checklist:**

#### Test 1: Stary Flow

```
[ ] 1. .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=false
[ ] 2. Restart serwera
[ ] 3. Otwórz /schedule
[ ] 4. Wybierz pracowników
[ ] 5. Wybierz zakres dat
[ ] 6. Kliknij "Generuj"
[ ] 7. Grafik się generuje poprawnie
[ ] 8. Brak błędów w konsoli
```

#### Test 2: Nowy Flow (Bez Streamingu)

```
[ ] 1. .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=true
[ ] 2. Restart serwera
[ ] 3. Otwórz /schedule
[ ] 4. Wybierz pracowników
[ ] 5. Wybierz zakres dat
[ ] 6. Kliknij "Generuj"
[ ] 7. Grafik się generuje poprawnie
[ ] 8. Console pokazuje multi-stage etapy
```

#### Test 3: Nowy Flow (Ze Streamingiem) - Jeśli zaimplementowane

```
[ ] 1. Powtórz Test 2
[ ] 2. Dodatkowo: progress się aktualizuje
[ ] 3. Widzisz kolejne etapy (20%, 40%, 60%, 80%, 100%)
[ ] 4. Final result się wyświetla
```

#### Test 4: Edge Cases

```
[ ] 1. Brak pracowników - czy błąd jest obsłużony?
[ ] 2. Niepoprawne daty - czy walidacja działa?
[ ] 3. Brak połączenia z AI - czy retry działa?
[ ] 4. Przerwanie podczas generowania - czy stan się czyści?
```

**Zanotuj wyniki testów:**

```
Test 1 (Old Flow): ✅ PASS / ❌ FAIL
Test 2 (New Flow): ✅ PASS / ❌ FAIL
Test 3 (Streaming): ✅ PASS / ❌ FAIL / ⏭️ SKIP
Test 4 (Edge Cases): ✅ PASS / ❌ FAIL
```

---

### Krok 3.3: Performance Comparison ⏱️ 30 min

**Co robisz:**
Porównujesz wydajność starego i nowego flow.

**Instrukcje:**

```bash
# Utwórz plik do notowania wyników
touch docs/refactoring-plan/performance-results.md
```

**Test Performance:**

#### Stary Flow:

```
1. .env.local: USE_MULTI_STAGE=false
2. Restart
3. Otwórz DevTools → Network → Slow 3G (symulacja)
4. Kliknij "Generuj"
5. Zmierz czas (używając Stopwatch lub DevTools Performance)
```

**Zanotuj:**
- Czas rozpoczęcia
- Czas zakończenia
- Czy był feedback dla użytkownika?

#### Nowy Flow:

```
1. .env.local: USE_MULTI_STAGE=true
2. Restart
3. Powtórz te same kroki
```

**Zanotuj:**
- Czas rozpoczęcia
- Czas zakończenia
- Ile razy widział user update?

**Porównaj wyniki:**

```markdown
# Performance Results

## Old Flow
- Duration: X seconds
- User Feedback: None (black box)
- Errors: N/A

## New Flow
- Duration: Y seconds
- User Feedback: 5 stages (20%, 40%, 60%, 80%, 100%)
- Errors: Better debugging

## Conclusion:
- [ ] New flow is faster
- [ ] New flow provides better UX
- [ ] New flow is easier to debug
```

---

### Krok 3.4: Documentation Update ⏱️ 15 min

**Co robisz:**
Aktualizujesz README z informacją o feature flagu.

**Instrukcje:**

```bash
# Otwórz README
code README.md
```

**Dodaj sekcję (lub zaktualizuj istniejącą):**

```markdown
## 🚀 Feature Flags

### Multi-Stage Schedule Generation

Nowy system generowania grafików z 5 etapami i real-time feedback.

**Enable:**
```env
NEXT_PUBLIC_USE_MULTI_STAGE=true
```

**Disable (fallback to old flow):**
```env
NEXT_PUBLIC_USE_MULTI_STAGE=false
```

**Default:** `false` (safe rollout)

**Stages:**
1. Validation (20%)
2. Generation (40%)
3. Optimization (60%)
4. Review (80%)
5. Finalization (100%)

---
```

**Zapisz i commit:**

```bash
git add README.md
git add docs/refactoring-plan/performance-results.md
git commit -m "docs: Add feature flag documentation and performance results"
```

---

### Krok 3.5: Rollout Plan ⏱️ 10 min

**Co robisz:**
Przygotowujesz plan wdrożenia na produkcję.

**Instrukcje:**

```bash
# Utwórz plik rollout plan
code docs/refactoring-plan/ROLLOUT-PLAN.md
```

**Zawartość:**

```markdown
# Rollout Plan - Multi-Stage Flow

## Phase 1: Internal Testing (1 day)
- [ ] Deploy to staging with flag=false
- [ ] Test old flow on staging
- [ ] Switch flag to true
- [ ] Test new flow on staging
- [ ] Verify no regressions

## Phase 2: Canary Rollout (2-3 days)
- [ ] Deploy to production with flag=false
- [ ] Enable for 10% of users (A/B test)
- [ ] Monitor error rates
- [ ] Monitor performance
- [ ] Gather user feedback

## Phase 3: Gradual Rollout (1 week)
- [ ] Increase to 25% of users
- [ ] Increase to 50% of users
- [ ] Increase to 75% of users
- [ ] 100% rollout if no issues

## Phase 4: Cleanup (After 1 week stable)
- [ ] Remove old flow code
- [ ] Remove feature flag
- [ ] Update documentation

## Rollback Plan
If issues occur:
1. Set flag to false in .env
2. Restart application
3. Old flow takes over immediately
4. Investigate issues
5. Fix and retry

## Success Criteria
- [ ] Error rate < 1%
- [ ] Generation time < X seconds
- [ ] User satisfaction scores maintain/improve
- [ ] No critical bugs reported

## Monitoring
- [ ] Setup error tracking (Sentry/etc)
- [ ] Setup performance monitoring
- [ ] Setup user analytics

---
*Created: [Date]*
*Status: Ready for Phase 1*
```

**Zapisz:**

```bash
git add docs/refactoring-plan/ROLLOUT-PLAN.md
git commit -m "docs: Add rollout plan for multi-stage flow"
```

---

### Krok 3.6: Final Commit i Merge Prep ⏱️ 15 min

**Co robisz:**
Przygotowujesz branch do merge.

**Instrukcje:**

```bash
# 1. Upewnij się że wszystko jest committed
git status
# Powinno pokazać: "nothing to commit, working tree clean"

# 2. Zobacz wszystkie commity
git log --oneline

# 3. Push branch do remote
git push -u origin feature/multi-stage-backend-integration

# 4. Przygotuj Pull Request description
```

**Pull Request Template:**

```markdown
## 🚀 Multi-Stage Flow Integration - Phase 1 Backend

### Changes
- Added feature flag `NEXT_PUBLIC_USE_MULTI_STAGE`
- Created `FeatureFlags` helper
- Integrated `multiStageScheduleFlow` with existing API
- Maintained backward compatibility with old flow
- Added comprehensive documentation

### Testing
- [x] Old flow still works (flag=false)
- [x] New flow works (flag=true)
- [x] Streaming support implemented
- [x] Edge cases handled
- [x] Performance tested

### Rollout Plan
- Start with flag=false (safe default)
- Gradual rollout using feature flag
- Easy rollback if needed

### Files Changed
- `.env.local` - Feature flag
- `src/lib/feature-flags.ts` - New helper
- `src/app/schedule/page.tsx` - Integration
- `src/ai/flows/multi-stage-schedule-generation.ts` - (if created)
- `docs/*` - Documentation

### Next Steps
- Phase 2: Frontend refactoring
- Phase 3: Code cleanup

### Checklist
- [x] Code compiles without errors
- [x] Tests pass
- [x] Documentation updated
- [x] Rollout plan created
- [x] Ready for review

---
*Phase 1 Day 3 Complete* ✅
```

---

### 🎉 Dzień 3 - Podsumowanie

**Co zostało zrobione:**

- ✅ Testy jednostkowe utworzone
- ✅ Testy E2E przeprowadzone
- ✅ Performance porównany
- ✅ Dokumentacja zaktualizowana
- ✅ Rollout plan stworzony
- ✅ Branch gotowy do merge

---

## 📋 Checklisty

### Checklist Całej Fazy 1

```
DZIEŃ 1: Setup
[ ] Backup branch utworzony
[ ] Roboczy branch utworzony
[ ] multi-stage-schedule-generation.ts istnieje/utworzony
[ ] Feature flag dodany do .env.local
[ ] FeatureFlags helper utworzony
[ ] Feature flag przetestowany
[ ] Commit dnia 1 wykonany

DZIEŃ 2: Integracja
[ ] Miejsce wywołania starego flow znalezione
[ ] Import nowego flow dodany
[ ] handleGenerateSchedule zrefactorowane
[ ] Stary flow przetestowany (działa)
[ ] Nowy flow przetestowany (działa)
[ ] Streaming support dodany (opcjonalnie)
[ ] Commit dnia 2 wykonany

DZIEŃ 3: Testing & Rollout
[ ] Testy jednostkowe utworzone
[ ] Testy E2E przeprowadzone
[ ] Performance porównany
[ ] README zaktualizowany
[ ] Rollout plan utworzony
[ ] Branch pushed to remote
[ ] Pull Request utworzony

FINAL:
[ ] Code review requested
[ ] CI/CD tests passing
[ ] Ready to merge
```

---

## ⚠️ Troubleshooting

### Problem: Feature flag nie działa

**Objawy:**
- Console pokazuje zawsze tę samą wartość

**Rozwiązanie:**
```bash
# 1. Sprawdź czy plik .env.local istnieje
ls -la | grep .env.local

# 2. Sprawdź zawartość
cat .env.local | grep MULTI_STAGE

# 3. Restart serwera (WAŻNE!)
# Ctrl+C
npm run dev

# 4. Sprawdź czy zmienne są załadowane
# W konsoli Node:
console.log(process.env.NEXT_PUBLIC_USE_MULTI_STAGE)
```

---

### Problem: Multi-stage flow zwraca błędne dane

**Objawy:**
- Schedule jest pusty lub niepoprawny

**Rozwiązanie:**
```bash
# 1. Sprawdź console.log w multi-stage-schedule-generation.ts
# 2. Dodaj więcej logowania w helper functions
# 3. Upewnij się że helper functions zwracają poprawne typy
```

---

### Problem: TypeScript errors

**Objawy:**
- Czerwone podkreślenia w VS Code

**Rozwiązanie:**
```bash
# 1. Restart TS Server
# Ctrl+Shift+P → "TypeScript: Restart TS Server"

# 2. Sprawdź błędy
npx tsc --noEmit

# 3. Napraw typy według błędów
```

---

## 🎯 Następne Kroki

**Faza 1 UKOŃCZONA!** 🎉

**Co dalej:**

➡️ **`PHASE-2-FRONTEND.md`** - Refactoring UI z hookami i komponentami

**Lub:**

➡️ **`PHASE-1-TESTS.md`** - Bardziej szczegółowe testy

---

*Faza 1 - Backend Integration*  
*Czas: 3-5 dni*  
*Status: Ready for Implementation* ✅

---

*Dokument utworzony: 29 października 2025*
