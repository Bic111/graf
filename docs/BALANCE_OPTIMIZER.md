# Balance Optimizer Specification (Etap 9)

## Cel
Optymalizacja balansu godzin pracy pracowników poprzez automatyczne przesuwanie zmian między pracownikami, aby zbliżyć się do celów godzinowych per etat (160h dla pełnego, 120h dla 0.75).

## Flow

```
Schedule wygenerowany przez AI
    ↓
Oblicz godziny per pracownik
    ↓
Analiza odchyleń od celu (deviation = current - target)
    ↓
Sortuj: pracownicy z nadmiarem, potem z niedoborem
    ↓
Dla każdego z nadmiarem:
  Szukaj zmian do przeniesienia do pracownika z niedoborem
    ↓
Przed przesunięciem: walidacja (czy nie narusza zasad)
    ↓
Jeśli legalne: wykonaj przesunięcie
    ↓
Zwróć zoptymalizowany schedule + statystyki
```

## Główne funkcje

### `optimizeScheduleBalance(schedule, employees, scheduleParams, month, year, validationConfig, maxMoves=10)`

Główna funkcja optymalizacji balansu godzin.

**Parametry:**
- `schedule: Schedule` — bieżący grafik do optymalizacji
- `employees: EmployeeWithLimits[]` — lista pracowników z limitami
- `scheduleParams: ScheduleParameters` — parametry zmian (godziny, liczby)
- `month: number` — miesiąc (1-12)
- `year: number` — rok
- `validationConfig: ValidationConfig` — konfiguracja walidacji
- `maxMoves: number` — maksymalnie ile przesunięć wykonać (default 10)

**Zwrót: `OptimizationResult`**
```typescript
export interface OptimizationResult {
  schedule: Schedule;                    // Zoptymalizowany schedule
  moveCount: number;                     // Liczba wykonanych przesunięć
  movesApplied: Array<{
    day: string;                         // Numer dnia (1-31)
    shift: string;                       // Nazwa zmiany (morning/middle/afternoon)
    fromEmployeeId: string;              // Pracownik usunięty
    toEmployeeId: string;                // Pracownik dodany
    hoursTransferred: number;            // Liczba przesunętych godzin
  }>;
  movesAttempted: number;                // Liczba prób przesunięcia
  employeeBalances: Array<{
    employeeId: string;
    employeeName: string;
    currentHours: number;                // Aktualne godziny
    targetHours: number;                 // Cel godzin (160 lub 120)
    deviation: number;                   // Odchylenie (current - target)
    moved: boolean;                      // Czy pracownik był zaangażowany w przesunięcie
  }>;
}
```

### Algorytm szczegółowo

#### 1. Obliczanie godzin `calculateEmployeeHours()`
- Iteruje po wszystkich dniach miesiąca
- Dla każdego pracownika i zmiany w grafiku:
  - Sprawdza czy pracownik jest przydzielony
  - Oblicza godziny na podstawie czasu trwania zmiany (end - start)
  - Obsługuje zmiany nocne (godziny < 0 → dodaj 24)
- Zwraca sumę godzin pracownika w miesiącu

#### 2. Analiza odchyleń
- Dla każdego pracownika: `deviation = currentHours - targetHours`
- Target godzin zależy od etatu:
  - FTE = 1.0 → 160h
  - FTE = 0.75 → 120h
  - Albo z `employee.limits.monthlyTarget`

#### 3. Sortowanie
- **Nadmiar (surplus):** `deviation > 0` — pracownicy z więcej godzin niż cel
- **Niedbór (deficit):** `deviation < 0` — pracownicy z mniej godzin niż cel
- Sortuj malejąco i rosnąco odpowiednio

#### 4. Przesuwanie zmian
```
for each surplusEmp with nadmiarem:
  for each deficitEmp z niedoborem:
    for each day 1..daysInMonth:
      for each shift (morning/middle/afternoon):
        if surplusEmp ma tę zmianę:
          if canMoveShift(from=surplusEmp, to=deficitEmp):
            - wykonaj przesunięcie
            - aktualizuj godziny
            - dodaj do movesApplied
            - moveCount++
            if moveCount >= maxMoves: break
```

#### 5. Walidacja przesunięcia `canMoveShift()`
- Utworz kopię schedule
- Usuń pracownika z surplusEmp
- Dodaj pracownika do deficitEmp
- Waliduj nowy schedule
- Przesunięcie jest legalne jeśli:
  - Brak błędów krytycznych, ALBO
  - Liczba błędów nie zwiększyła się

## Integracja w workflow chain

Plik: `src/lib/workflows/schedule-workflow-chain.ts` (linie 109-123)

```typescript
if (enableBalanceOptimization && schedule && validationResult.isValid === false) {
  try {
    const balanceResult = await optimizeScheduleBalance(
      schedule as any,
      employees as any,
      scheduleParams,
      month,
      year,
      validationConfig,
      10  // maxMoves
    );
    if (balanceResult.moveCount > 0) {
      schedule = balanceResult.schedule;
      validationResult = validateSchedule(...);
      if (validationResult.isValid) {
        return success;
      }
    }
  } catch (e) {
    console.warn('Balance optimization failed:', e);
  }
}
```

## UI - BalanceOptimizerPanel

Plik: `src/components/app/BalanceOptimizerPanel.tsx`

**Props:**
```typescript
interface BalanceOptimizerPanelProps {
  optimizationResult: OptimizationResult | null;
  onAccept: () => void;      // Zaakceptuj zmiany
  onReject: () => void;      // Anuluj optymalizację
  isLoading?: boolean;
}
```

**Wyświetla:**
1. **Podsumowanie zmian** — tabela przesunięć z dniem, zmianą, pracownikami i godzinami
2. **Balans pracowników** — dla każdego pracownika:
   - Imię i nazwisko
   - Obecne godziny / cel godzin
   - Odchylenie (deviation)
   - Oznaczenie "Zmieniony" jeśli zaangażowany w przesunięcie
3. **Akcje** — przyciski "Odrzuć" i "Zaakceptuj zmiany"

## Integracja w schedule/page.tsx

```typescript
// State do optymalizacji
const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
const [isOptimizing, setIsOptimizing] = useState(false);
const [optimizeError, setOptimizeError] = useState<string | null>(null);

// Przycisk "Optymalizuj balans"
<Button onClick={handleOptimizeClick}>
  <TrendingUp className="mr-2 h-4 w-4" />
  Optymalizuj balans
</Button>

// Handler
const handleOptimizeClick = async () => {
  setIsOptimizing(true);
  try {
    const result = await optimizeScheduleBalance(
      schedule,
      employees,
      scheduleParameters,
      currentMonth,
      currentYear,
      validationConfig,
      10
    );
    setOptimizationResult(result);
  } catch (e) {
    setOptimizeError(error message);
  } finally {
    setIsOptimizing(false);
  }
};

// Handler akceptacji
const handleOptimizeAccept = () => {
  setLocalSchedule(optimizationResult.schedule);
  setOptimizationResult(null);
};

// Renderowanie panelu
<BalanceOptimizerPanel
  optimizationResult={optimizationResult}
  onAccept={handleOptimizeAccept}
  onReject={() => setOptimizationResult(null)}
  isLoading={isOptimizing}
/>
```

## Ograniczenia i założenia

- **maxMoves**: Domyślnie 10 przesunięć na sesję (można dostosować)
- **Strategia**: Zawsze pierwszy pracownik z nadmiarem → pierwszy pracownik z niedoborem
- **Walidacja**: Po każdym przesunięciu pełna walidacja schedule
- **Niezamierzone błędy**: Jeśli optymalizacja wprowadzi błędy krytyczne, przesunięcie jest odrzucane
- **Ostrzeżenia**: Przesunięcia są akceptowane nawet jeśli wytworzy ostrzeżenia

## Testy

### Unit tests: `src/lib/optimization/__tests__/balance-optimizer.test.ts`
- Test 1: Obliczanie godzin pracownika
- Test 2: Analiza odchyleń
- Test 3: Algorytm zmniejsza odchylenia
- Test 4: Walidacja przesunięcia
- Test 5: Result structure

### E2E tests: `src/lib/optimization/__tests__/balance-optimizer.e2e.test.ts`
- Pełny flow z rzeczywistym schedule
- Weryfikacja że optymalizacja nie łamie walidacji

## Komendy

```bash
# Testy optymalizacji
npm test src/lib/optimization/__tests__/balance-optimizer.test.ts

# Testy e2e
npm test src/lib/optimization/__tests__/balance-optimizer.e2e.test.ts

# Wszystkie testy
npm test
```

## Przyszłe ulepszenia

- [ ] Strategia inteligentne przesunięcia (nie zawsze pierwszy-pierwszy)
- [ ] Minimalizacja liczby przesunięć (prefer pracownicy bliscy celu)
- [ ] Wsparcie dla przesunięć między miesiącami (jeśli możliwe)
- [ ] Telemetria — śledzenie efektywności optymalizacji
- [ ] AI-guided optimization — użycie AI do sugestii przesunięć
