---
type: "always_apply"
---

# Konwencje Nazewnictwa - LadybirdGraf

## Język i Case Conventions

### Język
- **UI/komunikaty**: Polski | **Kod**: Angielski | **Dokumentacja**: Polski (MD), angielski (JSDoc)

### Case
- **camelCase**: zmienne, funkcje, parametry
- **PascalCase**: typy, interfejsy, komponenty React
- **kebab-case**: pliki, katalogi
- **UPPER_SNAKE_CASE**: stałe globalne, env variables

---

## Zmienne, Funkcje i Typy

### Zmienne
```typescript
// ✅ CORRECT
const employeeData = [];
const isLoading = false;
const currentDate = new Date();

// ❌ WRONG
const empData = []; // Skróty
const flag = false; // Niejasne
```

### Funkcje - Prefiksy
```typescript
// get/set/handle/is/calculate/validate/render/build
getEmployeeName(id: string)
handleSaveSchedule()
isWeekend()
calculateHoursForShift(key: string)
```

### Typy i Interfaces
```typescript
// ✅ CORRECT - PascalCase, bez prefiksów
type Employee = { ... };
interface EmployeeListProps { ... }
type Role = 'Kierownik' | 'Kasjer'; // Union types dla PL wartości

// ❌ WRONG
type IEmployee = { ... }; // Prefix "I"
type employee = { ... }; // Lowercase
```

---

## React Komponenty

```typescript
// ✅ CORRECT
export function EmployeeList({ employees, isLoading }: EmployeeListProps) { }

interface EmployeeListProps {
  employees?: Employee[];
  isLoading: boolean;
  onSave: (data: any) => void; // Event handlers z "on"
}

// ❌ WRONG
export function employeeList() { } // Lowercase
interface Props { save: () => void; } // Brak "on"
```

---

## Pliki i Struktura

### Nazwy Plików
```
✅ edit-day-dialog.tsx, employee-list.tsx
❌ EditDayDialog.tsx, employeeList.tsx
```

### Katalogi
```
src/
├── app/schedule/          # Routes: kebab-case
├── components/app/        # App components: kebab-case
├── components/ui/         # shadcn/ui: kebab-case
├── lib/validation/        # Biblioteki: kebab-case
└── firebase/firestore/
```

---

## Firebase/Firestore

```typescript
// ✅ CORRECT - camelCase plural, ZAWSZE z useMemoFirebase
const employeesCollection = useMemoFirebase(() => 
  firestore ? collection(firestore, 'employees') : null, 
  [firestore]
);

const scheduleDocId = `${month}-${year}`; // "10-2025"
doc(firestore, 'scheduleParameters', 'default')

// ❌ WRONG
collection(firestore, 'Employees') // PascalCase
const employees = collection(firestore, 'employees'); // Nie memoizowane!
```

---

## State i Actions

### React State
```typescript
// ✅ CORRECT - Prefix "is" dla boolean
const [isLoading, setIsLoading] = useState(false);
const [currentDate, setCurrentDate] = useState(new Date());

// ❌ WRONG
const [loading, setLoading] = useState(false); // Brak "is"
```

### useActionState
```typescript
const [state, formAction, isPending] = useActionState(
  generateScheduleAction, 
  initialState
);
```

### Server Actions
```typescript
// ✅ CORRECT - Suffix "Action"
export async function generateScheduleAction(prevState: any, formData: FormData) { }

// ❌ WRONG
export async function generate(...) { } // Brak suffiksu
```

---

## Stałe i Konfiguracja

```typescript
// ✅ CORRECT
const PUBLIC_HOLIDAYS = ["2025-01-01", "2025-01-06"]; // UPPER_SNAKE_CASE

const shiftMappings = {
  morning: "Rano",
  middle: "Środek",
}; // camelCase dla obiektów

// Environment
NEXT_PUBLIC_USE_EMULATORS=true
```

---

## AI i Genkit

```typescript
// ✅ CORRECT - kebab-case dla flow names
defineFlow({
  name: 'ai-schedule-generation',
  inputSchema: AIInputV2Schema,
}, async (input) => { });

// ❌ WRONG
defineFlow({ name: 'aiScheduleGeneration' }, ...); // camelCase
```

---

## Testy

```
✅ actions.test.ts, validator.integration.test.ts
❌ actions.spec.ts, test-actions.ts

describe('validateSchedule', () => {
  it('powinien wykryć brak 11h odpoczynku', () => { }); // PL dla biznesowych
});
```

---

## Import Paths

```typescript
// ✅ CORRECT - External first, potem @/
import React, { useState } from 'react';
import { format } from 'date-fns';

import { Button } from '@/components/ui/button';
import type { Employee } from '@/lib/types';

// ❌ WRONG
import { Button } from '../../components/ui/button'; // Relative
```

---

## Specjalne Przypadki

### Date Handling
```typescript
const currentMonth = getMonth(currentDate) + 1; // For Firestore (1-based)
const dateForDisplay = new Date(year, month - 1, day); // For date-fns (0-based)

const scheduleDocId = `${month}-${year}`; // "10-2025"
const dateISO = format(date, 'yyyy-MM-dd'); // "2025-10-27"
```

### Multi-Row Shifts
```typescript
type ShiftAssignment = {
  rowId: string;
  index: number;
  assignedEmployeeId: string | null;
};
```

---

## Anti-Patterns ❌

```typescript
// Skróty
const emp = employee; // ❌
const params = parameters; // ❌

// Niejasne nazwy
const data = ...; // ❌
const temp = ...; // ❌

// Prefiksy węgierskie
const strName = "John"; // ❌
const arrEmployees = []; // ❌

// Redundantne suffiksy
const employeeObject = { }; // ❌
```

---

## Checklist Code Review

- [ ] Zmienne/funkcje: camelCase
- [ ] Typy/komponenty: PascalCase
- [ ] Pliki/katalogi: kebab-case
- [ ] UI/komunikaty: Polski
- [ ] Firestore: useMemoFirebase
- [ ] Event handlers: prefix "on"
- [ ] Boolean state: prefix "is"/"has"
- [ ] Server actions: suffix "Action"
- [ ] Imports: @ alias
- [ ] Bez skrótów (emp, sched, params)