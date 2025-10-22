# Auto-Fix Specification (Etap 8)

## Cel
Automatyczne naprawianie prostych błędów walidacji w wygenerowanym grafiku bez interwencji użytkownika.

## Flow
```
AI generuje grafik
    ↓
Walidacja (validateSchedule)
    ↓
Błędy? ──NO──> Koniec (schedule zwrócony)
    ↓ YES
Auto-fix (autoFixSchedule)
    ↓
Rewalidacja (validateSchedule)
    ↓
Błędy? ──NO──> Koniec (schedule zwrócony)
    ↓ YES
Retry AI (max 3 iteracje)
```

## Naprawialne błędy

### 1. leave_conflict
**Typ:** `leave_conflict`  
**Opis:** Pracownik jest przydzielony w dniu urlop/zwolnienia lekarskiego.

**Akcja:**
- Usuń assignment tego pracownika ze wszystkich zmian tego dnia.

**Lokalizacja kodu:**
```typescript
// src/lib/validation/auto-fix.ts:19-52
export function fixLeaveConflict(schedule, error) {
  // Usuwa pracownika z dnia urlopu/chorobowego
}
```

### 2. night_shift_violation
**Typ:** `night_shift_violation`  
**Opis:** Pracownik ma przydzielenie dzień po zmianie nocnej (zmiana kończąca się 00:00-06:00).

**Akcja:**
- Usuń assignment tego pracownika ze wszystkich zmian dnia następnego (dnia naruszenia).

**Lokalizacja kodu:**
```typescript
// src/lib/validation/auto-fix.ts:58-92
export function fixNightShiftViolation(schedule, error) {
  // Usuwa pracownika z dnia po zmianie nocnej
}
```

## Nie-naprawialne błędy

- `hours_exceeded` - wymaga przesunięcia zmian między pracownikami
- `rest_period_violation` - wymaga reorganizacji grafiku
- Inne błędy - mogą wymagać ingerencji użytkownika lub retry AI

Te błędy są zwracane w `unfixableErrors` i raportowane użytkownikowi.

## Główna funkcja auto-fix

```typescript
export function autoFixSchedule(
  schedule: Schedule,
  errors: ValidationRule[],
  maxAttempts: number = 50
): {
  schedule: Schedule;
  fixedCount: number;
  unfixableErrors: ValidationRule[];
  fixes?: Array<{ type: string; description: string; before: string; after: string }>;
}
```

### Parametry
- **schedule:** Bieżący grafik do naprawy
- **errors:** Lista błędów walidacji
- **maxAttempts:** Maksymalnie ile błędów naprawić (default 50)

### Zwrot
- **schedule:** Naprawiony grafik
- **fixedCount:** Liczba naprawionych błędów
- **unfixableErrors:** Błędy które nie mogły być naprawione
- **fixes:** (Opcjonalnie) Lista zmian z before/after JSON

### Algorytm
1. Sortuj błędy by severity (krytyczne) i type (leave_conflict, night_shift_violation)
2. Dla każdego błędu (do maxAttempts):
   - Jeśli `leave_conflict` → `fixLeaveConflict()`
   - Jeśli `night_shift_violation` → `fixNightShiftViolation()`
   - Inaczej → dodaj do `unfixableErrors`
3. Zwróć naprawiony schedule i statystyki

## Workflow chain - iteracyjna naprawa

Plik: `src/lib/workflows/schedule-workflow-chain.ts`

```typescript
export async function runScheduleWorkflowChain(
  aiInput: GenerateScheduleInput,
  validationConfig: ValidationConfig,
  scheduleParams: any,
  employees: EmployeeWithLimits[],
  month: number,
  year: number,
  maxRetries: number = 3,
  enableBalanceOptimization: boolean = false
): Promise<WorkflowChainResult>
```

### Flow
1. **Generacja AI:** Wywołaj `generateSchedule(aiInput)`
2. **Konwersja:** Konwertuj AIOutput v2 → Schedule
3. **Walidacja:** `validateSchedule(schedule)`
4. Jeśli `isValid` → zwróć
5. **Auto-fix:** `autoFixSchedule(schedule, allErrors)`
6. Jeśli `fixedCount > 0`:
   - Rewaliduj
   - Jeśli `isValid` → zwróć
7. Jeśli krytyczne błędy i iteracja < maxRetries:
   - Dołącz error summary do `aiGuidelines`
   - Powtórz od kroku 1
8. Zwróć wynik z `stats` (iterationCount, autoFixApplied, finalErrorCount)

### WorkflowChainResult

```typescript
export interface WorkflowChainResult {
  schedule: Schedule | null;
  validationResult: ValidationResult | null;
  stats: {
    iterationCount: number;
    autoFixApplied: boolean;
    autoFixedErrorCount: number;
    finalErrorCount: number;
    error?: string;
  };
  suggestions?: string;
  fixes?: Array<{ type: string; description: string; before: string; after: string }>;
  autoFixApplied?: boolean;
}
```

## UI - Wskaźnik auto-fix (Etap 8.4)

Plik: `src/app/schedule/page.tsx`

### Alert
```tsx
{state.autoFixApplied && (
  <AutoFixAlert onShowDetails={() => setShowAutoFixDetails(true)} />
)}
```

Komponenty:
- `src/components/app/AutoFixAlert.tsx` - informacyjny alert
- `src/components/app/AutoFixDetailsDialog.tsx` - szczegóły zmian

### Szczegóły
Dialog pokazuje tabelę zmian z kolumnami:
- **Typ błędu:** leave_conflict, night_shift_violation
- **Opis:** "Usunięto przydział pracownika w dniu urlopu"
- **Przed:** JSON schedule przed naprawą
- **Po:** JSON schedule po naprawie

## Testy (Etap 8.5)

### Unit tests auto-fix
Plik: `src/lib/validation/__tests__/auto-fix.test.ts`
- 5 testów, wszystkie przechodzą ✅

### Workflow chain tests
Plik: `src/lib/workflows/__tests__/schedule-workflow-chain.test.ts`
- 6 testów, wszystkie przechodzą ✅

### Komendy
```bash
# Testy auto-fix
npm test src/lib/validation/__tests__/auto-fix.test.ts

# Testy workflow chain
npm test src/lib/workflows/__tests__/schedule-workflow-chain.test.ts

# Wszystkie testy
npm test
```

## Integracja w generateScheduleAction

Plik: `src/lib/actions.ts:318-328`

```typescript
const workflowResult = await runScheduleWorkflowChain(
  aiInput as any,
  validationCfg,
  scheduleParamsParsed,
  employeesWithLimits,
  parseInt(month),
  parseInt(year),
  3  // maxRetries
);
```

Zwrót zawiera:
- `autoFixApplied: boolean` - czy auto-fix był stosowany
- `fixes: Array<...>` - szczegóły zmian

## Limity
- Maksymalnie 3 iteracje (retry AI)
- Maksymalnie 50 naprawianych błędów na iterację
- Timeout na pojedyncze iteracje: bezzasadowy (bieżące ustawienia Next.js)

## Przyszłe ulepszenia
- [ ] Wspierać więcej naprawialnych błędów (rest_period, hours_exceeded)
- [ ] Smart scheduling - przesuwanie zmian zamiast usuwania
- [ ] Retry strategy - różne podejścia w zależności od typu błędu
- [ ] Telemetria - śledzenie które błędy się powtarzają
- [ ] Predictive fixes - uczyć się ze starych błędów
