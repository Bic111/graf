# Plan Migracji: Usunięcie Globalnych Limitów Godzin Pracy

## Kontekst

Użytkownik zidentyfikował duplikację w zakładce **Ustawienia > Walidacja**:
- Sekcja "Limity godzin pracy" (globalne limity dla wszystkich)
- Sekcja "Limity godzin według etatu" (limity specyficzne dla etatów)

**Decyzja:** Usunąć globalne limity i używać wyłącznie limitów według etatu.

---

## Analiza Wpływu

### Pliki Wymagające Zmian

1. **[`src/lib/validation/types.ts`](src/lib/validation/types.ts:11)** - Interfejs `ValidationConfig`
2. **[`src/lib/validation/validator.ts`](src/lib/validation/validator.ts:67)** - Funkcja `validateSchedule()` i `calculateHours()`
3. **[`src/lib/types.ts`](src/lib/types.ts:140)** - Typ `ValidationConfig` (duplikat)
4. **[`src/app/settings/page.tsx`](src/app/settings/page.tsx:1086)** - UI formularza ustawień
5. **[`src/app/schedule/page.tsx`](src/app/schedule/page.tsx:231)** - 2 wywołania `validateSchedule()`
6. **[`src/lib/workflows/schedule-workflow-chain.ts`](src/lib/workflows/schedule-workflow-chain.ts:88)** - 3 wywołania `validateSchedule()`
7. **[`src/lib/optimization/balance-optimizer.ts`](src/lib/optimization/balance-optimizer.ts:131)** - 1 wywołanie `validateSchedule()`
8. **Testy:**
   - [`src/lib/validation/__tests__/validator.integration.test.ts`](src/lib/validation/__tests__/validator.integration.test.ts:67)
   - [`src/lib/optimization/__tests__/balance-optimizer.e2e.test.ts`](src/lib/optimization/__tests__/balance-optimizer.e2e.test.ts:205)
   - [`src/lib/optimization/__tests__/balance-optimizer.test.ts`](src/lib/optimization/__tests__/balance-optimizer.test.ts:107)
   - [`src/lib/workflows/__tests__/schedule-workflow-chain.test.ts`](src/lib/workflows/__tests__/schedule-workflow-chain.test.ts)

---

## Plan Implementacji (Krok po Kroku)

### Etap 1: Modyfikacja Interfejsów i Typów

#### 1.1. [`src/lib/validation/types.ts`](src/lib/validation/types.ts:11)
**PRZED:**
```typescript
export interface ValidationConfig {
  dailyHoursMax: number;
  weeklyHoursMax: number;
  monthlyHoursMax: number;
  restBetweenShifts: number;
  weeklyRestPeriod: number;
  enableOvertimeWarnings: boolean;
  enableSundayWorkChecks: boolean;
  holidays?: Array<{ date: string; workPolicy?: 'closed' | 'open' | 'reduced' }>;
  enableHolidayWorkChecks?: boolean;
}
```

**PO:**
```typescript
export interface ValidationConfig {
  restBetweenShifts: number;
  weeklyRestPeriod: number;
  enableOvertimeWarnings: boolean;
  enableSundayWorkChecks: boolean;
  holidays?: Array<{ date: string; workPolicy?: 'closed' | 'open' | 'reduced' }>;
  enableHolidayWorkChecks?: boolean;
}
```

**Zmiana:** Usunąć pola `dailyHoursMax`, `weeklyHoursMax`, `monthlyHoursMax`.

---

### Etap 2: Modyfikacja Systemu Walidacji

#### 2.1. [`src/lib/validation/validator.ts`](src/lib/validation/validator.ts:67)

**Zmiana sygnatury funkcji `validateSchedule()`:**

**PRZED:**
```typescript
export function validateSchedule(
  schedule: Schedule,
  employees: Employee[],
  leaveRequests: LeaveRequest[],
  sickLeave: SickLeave[],
  config: ValidationConfig,
  scheduleParams: ScheduleParameters,
  month: number,
  year: number
): ValidationResult
```

**PO:**
```typescript
export function validateSchedule(
  schedule: Schedule,
  employees: Employee[],
  leaveRequests: LeaveRequest[],
  sickLeave: SickLeave[],
  config: ValidationConfig,
  scheduleParams: ScheduleParameters,
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number
): ValidationResult
```

#### 2.2. Modyfikacja funkcji [`calculateHours()`](src/lib/validation/validator.ts:220)

**PRZED (linie 220-307):**
```typescript
function calculateHours(
  schedule: Schedule,
  employees: Employee[],
  scheduleParams: ScheduleParameters,
  config: ValidationConfig,
  month: number,
  year: number
): ValidationRule[] {
  // ... kod ...
  
  if (dailyHours[day] > config.dailyHoursMax) {
    errors.push({
      id: `daily-hours-${employee.id}-${day}`,
      type: 'hours_exceeded',
      severity: 'warning',
      employeeId: employee.id,
      date: shiftDate,
      description: `Przekroczono dzienny limit godzin. Zarejestrowano ${dailyHours[day].toFixed(1)}h, limit to ${config.dailyHoursMax}h.`,
    });
  }
  
  // podobnie dla weeklyHoursMax i monthlyHoursMax
}
```

**PO:**
```typescript
function calculateHours(
  schedule: Schedule,
  employees: Employee[],
  scheduleParams: ScheduleParameters,
  config: ValidationConfig,
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number
): ValidationRule[] {
  const errors: ValidationRule[] = [];

  for (const employee of employees) {
    // Znajdź odpowiedni limit dla pracownika na podstawie etatu
    const etatValue = employee.etat === 'Pełen' ? 1.0 : 0.75;
    const employeeLimit = employmentLimits.find(l => l.etat === etatValue);
    
    if (!employeeLimit) {
      console.warn(`Brak limitów dla etatu ${etatValue} dla pracownika ${employee.id}`);
      continue; // Pomiń walidację jeśli brak limitów
    }

    const dailyHours: { [day: string]: number } = {};
    const weeklyHours: { [week: number]: number } = {};
    let monthlyTotal = 0;

    // ... kod liczenia godzin bez zmian ...

    // ZMIANA: Użyj employeeLimit zamiast config
    if (dailyHours[day] > employeeLimit.dailyMax) {
      errors.push({
        id: `daily-hours-${employee.id}-${day}`,
        type: 'hours_exceeded',
        severity: 'warning',
        employeeId: employee.id,
        date: shiftDate,
        description: `Przekroczono dzienny limit godzin. Zarejestrowano ${dailyHours[day].toFixed(1)}h, limit to ${employeeLimit.dailyMax}h (etat ${etatValue}).`,
      });
    }

    // ZMIANA: weeklyMax
    for (const week in weeklyHours) {
      if (weeklyHours[week] > employeeLimit.weeklyMax) {
        const date = new Date(year, month - 1, 1);
        errors.push({
          id: `weekly-hours-${employee.id}-${week}`,
          type: 'hours_exceeded',
          severity: 'warning',
          employeeId: employee.id,
          date,
          description: `Przekroczono tygodniowy limit godzin w tygodniu ${week}. Zarejestrowano ${weeklyHours[week].toFixed(1)}h, limit to ${employeeLimit.weeklyMax}h (etat ${etatValue}).`,
        });
      }
    }

    // ZMIANA: monthlyMax
    if (monthlyTotal > employeeLimit.monthlyMax) {
      const date = new Date(year, month - 1, 1);
      errors.push({
        id: `monthly-hours-${employee.id}`,
        type: 'hours_exceeded',
        severity: 'warning',
        employeeId: employee.id,
        date,
        description: `Przekroczono miesięczny limit godzin. Zarejestrowano ${monthlyTotal.toFixed(1)}h, limit to ${employeeLimit.monthlyMax}h (etat ${etatValue}).`,
      });
    }
  }

  return errors;
}
```

#### 2.3. Aktualizacja wywołania w [`validateSchedule()`](src/lib/validation/validator.ts:81)

**PRZED (linia 81):**
```typescript
const hourErrors = calculateHours(schedule, employees, scheduleParams, config, month, year);
```

**PO:**
```typescript
const hourErrors = calculateHours(schedule, employees, scheduleParams, config, employmentLimits, month, year);
```

---

### Etap 3: Aktualizacja Wywołań `validateSchedule()`

#### 3.1. [`src/app/schedule/page.tsx`](src/app/schedule/page.tsx:231)

**Wywołanie 1 (linia 231):**
```typescript
// DODAJ PRZED WYWOŁANIEM:
const { data: employmentLimits } = useCollection<EmploymentTypeLimit>(
  useMemoFirebase(() => firestore ? collection(firestore, 'employmentTypeLimits') : null, [firestore])
);

// ZMIEŃ:
const result = validateSchedule(
  memoSchedule,
  employees,
  leaveRequests || [],
  sickLeave || [],
  { ...(config as ValidationConfig), holidays, enableHolidayWorkChecks: true } as ValidationConfig,
  scheduleParameters,
  employmentLimits || [], // NOWY PARAMETR
  getMonth(currentDate) + 1,
  getYear(currentDate)
);
```

**Wywołanie 2 (linia 387):**
```typescript
const revalidation = validateSchedule(
  optimizationResult.schedule,
  employees,
  leaveRequests || [],
  sickLeave || [],
  { ...(config as ValidationConfig), holidays, enableHolidayWorkChecks: true } as ValidationConfig,
  scheduleParameters,
  employmentLimits || [], // NOWY PARAMETR
  getMonth(currentDate) + 1,
  getYear(currentDate)
);
```

#### 3.2. [`src/lib/workflows/schedule-workflow-chain.ts`](src/lib/workflows/schedule-workflow-chain.ts:37)

**Zmiana sygnatury funkcji `runScheduleWorkflowChain()`:**

**PRZED:**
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
)
```

**PO:**
```typescript
export async function runScheduleWorkflowChain(
  aiInput: GenerateScheduleInput,
  validationConfig: ValidationConfig,
  scheduleParams: any,
  employees: EmployeeWithLimits[],
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number,
  maxRetries: number = 3,
  enableBalanceOptimization: boolean = false
)
```

**Aktualizuj 3 wywołania `validateSchedule()` (linie 88, 103, 115):**
```typescript
validationResult = validateSchedule(
  schedule as any, 
  employees as any, 
  [], 
  [], 
  validationConfig, 
  scheduleParams,
  employmentLimits, // NOWY PARAMETR
  month, 
  year
);
```

#### 3.3. [`src/lib/optimization/balance-optimizer.ts`](src/lib/optimization/balance-optimizer.ts:131)

**Zmiana sygnatury funkcji `optimizeScheduleBalance()`:**

**PRZED:**
```typescript
export async function optimizeScheduleBalance(
  schedule: Schedule,
  employees: EmployeeWithLimits[],
  scheduleParams: ScheduleParameters,
  month: number,
  year: number,
  validationConfig: ValidationConfig,
  maxMoves: number = 10
)
```

**PO:**
```typescript
export async function optimizeScheduleBalance(
  schedule: Schedule,
  employees: EmployeeWithLimits[],
  scheduleParams: ScheduleParameters,
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number,
  validationConfig: ValidationConfig,
  maxMoves: number = 10
)
```

**Aktualizuj wywołanie `validateSchedule()` (linia 131):**
```typescript
const validation = validateSchedule(
  testSchedule,
  employees as any,
  [],
  [],
  validationConfig,
  scheduleParams,
  employmentLimits, // NOWY PARAMETR
  month,
  year
);
```

#### 3.4. [`src/lib/actions.ts`](src/lib/actions.ts:320)

**Zaktualizuj wywołanie `runScheduleWorkflowChain()`:**
```typescript
// DODAJ PRZED WYWOŁANIEM (jeśli brak):
const { data: employmentLimitsData } = await getDoc(
  doc(firestore, 'employmentTypeLimits')
);

const workflowResult = await runScheduleWorkflowChain(
  aiInput as any,
  validationCfg,
  scheduleParamsParsed,
  employeesWithLimits,
  employmentLimitsData || [], // NOWY PARAMETR
  parseInt(month),
  parseInt(year),
  3
);
```

---

### Etap 4: Usunięcie UI w Ustawieniach

#### 4.1. [`src/app/settings/page.tsx`](src/app/settings/page.tsx)

**Usuń sekcję "Limity godzin pracy" (linie 1086-1129):**
```typescript
// USUŃ CAŁĄ SEKCJĘ:
<div className="rounded-lg border p-4 space-y-3">
  <h4 className="font-semibold text-sm">Limity godzin pracy</h4>
  <div className="grid gap-4 sm:grid-cols-3">
    <FormField
      control={validationForm.control}
      name="dailyHoursMax"
      // ... cała reszta ...
    />
  </div>
</div>
```

**Zaktualizuj schemat walidacji (linia 105):**

**PRZED:**
```typescript
const validationConfigSchema = z.object({
  dailyHoursMax: z.coerce.number().min(1).max(24),
  weeklyHoursMax: z.coerce.number().min(1).max(168),
  monthlyHoursMax: z.coerce.number().min(1),
  restBetweenShifts: z.coerce.number().min(0),
  weeklyRestPeriod: z.coerce.number().min(0),
  enableOvertimeWarnings: z.boolean().default(true),
  enableSundayWorkChecks: z.boolean().default(true),
});
```

**PO:**
```typescript
const validationConfigSchema = z.object({
  restBetweenShifts: z.coerce.number().min(0),
  weeklyRestPeriod: z.coerce.number().min(0),
  enableOvertimeWarnings: z.boolean().default(true),
  enableSundayWorkChecks: z.boolean().default(true),
});
```

**Zaktualizuj wartości domyślne (linia 404):**

**PRZED:**
```typescript
const defaultValidationValues = React.useMemo(
  () => validationConfigSchema.parse({
    dailyHoursMax: 12,
    weeklyHoursMax: 48,
    monthlyHoursMax: 208,
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: true,
    enableSundayWorkChecks: true,
  }),
  []
);
```

**PO:**
```typescript
const defaultValidationValues = React.useMemo(
  () => validationConfigSchema.parse({
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: true,
    enableSundayWorkChecks: true,
  }),
  []
);
```

---

### Etap 5: Aktualizacja Testów

#### 5.1. [`src/lib/validation/__tests__/validator.integration.test.ts`](src/lib/validation/__tests__/validator.integration.test.ts)

**Aktualizuj mock config (linie 43-51, 80-88):**

**PRZED:**
```typescript
const mockValidationConfig: ValidationConfig = {
  dailyHoursMax: 10,
  weeklyHoursMax: 40,
  monthlyHoursMax: 160,
  restBetweenShifts: 11,
  weeklyRestPeriod: 35,
  enableOvertimeWarnings: false,
  enableSundayWorkChecks: false,
};
```

**PO:**
```typescript
const mockValidationConfig: ValidationConfig = {
  restBetweenShifts: 11,
  weeklyRestPeriod: 35,
  enableOvertimeWarnings: false,
  enableSundayWorkChecks: false,
};

const mockEmploymentLimits: EmploymentTypeLimit[] = [
  { etat: 1.0, dailyMax: 10, weeklyMax: 40, monthlyMax: 160 },
  { etat: 0.75, dailyMax: 8, weeklyMax: 30, monthlyMax: 120 },
];
```

**Aktualizuj wywołania `validateSchedule()` (linie 67, 74, 133, 187):**
```typescript
const result = validateSchedule(
  schedule, 
  [mockEmployee], 
  [], 
  [], 
  mockValidationConfig, 
  mockScheduleParams,
  mockEmploymentLimits, // NOWY PARAMETR
  10, 
  2025
);
```

#### 5.2. Podobnie zaktualizuj pozostałe testy:
- [`balance-optimizer.e2e.test.ts`](src/lib/optimization/__tests__/balance-optimizer.e2e.test.ts:116)
- [`balance-optimizer.test.ts`](src/lib/optimization/__tests__/balance-optimizer.test.ts:107)
- [`schedule-workflow-chain.test.ts`](src/lib/workflows/__tests__/schedule-workflow-chain.test.ts)

---

### Etap 6: Migracja Danych Firestore

**OPCJONALNE:** Jeśli istnieją zapisane dokumenty `validationRules/default` z globalnymi limitami:

```typescript
// Skrypt migracji (wykonać ręcznie lub przez Cloud Functions):
const docRef = doc(firestore, 'validationRules', 'default');
await updateDoc(docRef, {
  dailyHoursMax: deleteField(),
  weeklyHoursMax: deleteField(),
  monthlyHoursMax: deleteField(),
});
```

---

## Kolejność Implementacji

1. ✅ **Etap 1:** Modyfikacja interfejsów ([`types.ts`](src/lib/validation/types.ts))
2. ✅ **Etap 2:** Modyfikacja [`validator.ts`](src/lib/validation/validator.ts) - sygnatura i calculateHours()
3. ✅ **Etap 3:** Aktualizacja wywołań w:
   - [`schedule/page.tsx`](src/app/schedule/page.tsx)
   - [`schedule-workflow-chain.ts`](src/lib/workflows/schedule-workflow-chain.ts)
   - [`balance-optimizer.ts`](src/lib/optimization/balance-optimizer.ts)
   - [`actions.ts`](src/lib/actions.ts)
4. ✅ **Etap 4:** Usunięcie UI w [`settings/page.tsx`](src/app/settings/page.tsx)
5. ✅ **Etap 5:** Aktualizacja testów
6. ⚠️ **Etap 6:** Migracja danych Firestore (opcjonalnie)

---

## Potencjalne Problemy i Rozwiązania

### Problem 1: Brak limitów dla pracownika
**Rozwiązanie:** W [`calculateHours()`](src/lib/validation/validator.ts:220) dodać fallback:
```typescript
if (!employeeLimit) {
  console.warn(`Brak limitów dla etatu ${etatValue} dla pracownika ${employee.id}`);
  continue; // Pomiń walidację
}
```

### Problem 2: Pracownik bez etatu w danych
**Rozwiązanie:** Ustaw domyślny etat 1.0:
```typescript
const etatValue = employee.etat === 'Pełen' ? 1.0 : 
                   employee.etat === '0,75' ? 0.75 : 1.0; // fallback
```

### Problem 3: Brak `employmentLimits` w Firestore
**Rozwiązanie:** Dodać domyślne limity w seed data:
```typescript
// emulator-data lub skrypt inicjalizacyjny
await setDoc(doc(firestore, 'employmentTypeLimits', 'limit-1-0'), {
  etat: 1.0,
  dailyMax: 10,
  weeklyMax: 40,
  monthlyMax: 160,
});
```

---

## Checklist Przed Zatwierdzeniem

- [ ] Wszystkie wywołania `validateSchedule()` zaktualizowane
- [ ] Testy jednostkowe przechodzą
- [ ] UI w ustawieniach zaktualizowany
- [ ] Sprawdzono backward compatibility
- [ ] Dokumentacja zaktualizowana
- [ ] Dodano komunikaty o błędach w języku polskim
- [ ] Przetestowano manualnie w dev environment

---

## Następne Kroki

Po zatwierdzeniu planu przełącz się do trybu **Code** aby wykonać implementację krok po kroku.