/**
 * Full-Time Equivalent - centralized type for employment fractions
 * Supported values: 1.0 (full-time), 0.75 (3/4), 0.5 (half), 0.25 (1/4)
 */
export type FTE = 1 | 0.75 | 0.5 | 0.25;

// Const array of valid FTE values - use for validation
export const VALID_FTE_VALUES: readonly FTE[] = [1, 0.75, 0.5, 0.25] as const;

/**
 * Type guard do sprawdzenia czy wartość jest válida FTE
 * Przydatne do runtime walidacji i type narrowing
 *
 * @param value - Wartość do sprawdzenia
 * @returns true jeśli value jest poprawnym FTE
 *
 * @example
 * ```typescript
 * const etat = getUserInput();
 * if (isFTE(etat)) {
 *   // TypeScript wie że etat jest teraz type FTE
 *   const employee: Employee = { ..., etat };
 * }
 * ```
 */
export function isFTE(value: unknown): value is FTE {
  return VALID_FTE_VALUES.includes(value as FTE);
}

/**
 * Konwertuje wartość na FTE z runtime walidacją
 * Rzuca błąd jeśli wartość nie jest poprawnym FTE
 *
 * @param value - Wartość do konwersji
 * @param context - Opcjonalny kontekst dla komunikatu błędu
 * @returns Validated FTE
 * @throws Error jeśli value nie jest poprawnym FTE
 *
 * @example
 * ```typescript
 * try {
 *   const etat = validateFTE(userInput, 'EmployeeForm');
 *   // Teraz etat jest type FTE
 * } catch (e) {
 *   console.error('Invalid FTE:', e.message);
 * }
 * ```
 */
export function validateFTE(value: unknown, context?: string): FTE {
  if (isFTE(value)) {
    return value;
  }

  const ctx = context ? `[FTE:validate:${context}]` : '[FTE:validate]';
  const validValues = VALID_FTE_VALUES.join(', ');
  throw new Error(
    `${ctx} Zła wartość FTE: ${JSON.stringify(value)}. ` +
    `Poprawne wartości: ${validValues}`
  );
}

/**
 * Sprawdza czy wartość jest poprawnym FTE - vraca wartość lub fallback
 * Bezpieczniejsza wersja validateFTE() która nie rzuca błędu
 *
 * @param value - Wartość do sprawdzenia
 * @param fallback - Fallback FTE jeśli walidacja nie powiedzie się
 * @param logger - Opcjonalna funkcja do logowania błędów
 * @returns Valid FTE lub fallback
 */
export function parseFTE(
  value: unknown,
  fallback: FTE = 1,
  logger?: { warn: (msg: string) => void }
): FTE {
  if (isFTE(value)) {
    return value;
  }

  logger?.warn(
    `[FTE:parse] Zła wartość FTE: ${JSON.stringify(value)}, ` +
    `używam fallback: ${fallback}`
  );

  return fallback;
}

/**
 * Konwertuje FTE do godzin tygodniowych (standard polski)
 * 1.0 FTE = 40h/tydzień
 *
 * @param fte - Full-Time Equivalent
 * @returns Godziny tygodniowe
 */
export function fteToWeeklyHours(fte: FTE): number {
  const baseHours = 40; // Standard 40h/tydzień dla 1.0 FTE
  return baseHours * fte;
}

/**
 * Konwertuje FTE do godzin miesięcznych (przybliżenie 4.33 tygodni)
 * 1.0 FTE = 173.2h/miesiąc (40 * 4.33)
 *
 * @param fte - Full-Time Equivalent
 * @returns Godziny miesięczne (przybliżone)
 */
export function fteToMonthlyHours(fte: FTE): number {
  const baseHours = 40; // Standard 40h/tydzień
  const weeksPerMonth = 4.33; // Przybliżenie
  return Math.round(baseHours * fte * weeksPerMonth);
}

/**
 * Konwertuje godziny tygodniowe na FTE
 * Zwraca najblizsze poprawne FTE
 *
 * @param hours - Godziny tygodniowe
 * @returns Najbliższe poprawne FTE
 */
export function hoursToFTE(hours: number): FTE {
  const baseHours = 40;
  const ratio = hours / baseHours;

  // Znajdź najbliższe poprawne FTE
  const distances = VALID_FTE_VALUES.map(fte => ({
    fte,
    distance: Math.abs(fte - ratio),
  }));

  distances.sort((a, b) => a.distance - b.distance);
  return distances[0].fte;
}

export type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  role: 'Kierownik' | 'Z-ca kierownika' | 'Kasjer' | 'SSK';
  skills: string[];
  status: 'Aktywny' | 'Na urlopie' | 'Chorobowe';
  etat: FTE; // Full-Time Equivalent (1, 0.75, 0.5, 0.25)
  weeklyHours?: number; // Expected hours per week
  monthlyHours?: number; // Expected hours per month (soft target)
  monthlyMax?: number; // HARD CAP - nie przekracza, nigdy! (P0.1 fix)
  quarterlyHours?: number; // Expected hours per quarter
};

export type LeaveRequest = {
    id: string;
    employeeId: string;
    startDate: any;
    endDate: any;
    status: 'pending' | 'approved' | 'rejected';
    reason?: string;
}

/**
 * Jedno assignment w danym wierszu/zmianie (AIOutput v2 format)
 * Przykład: Dan 1 rano, wiersz "r-default", slot 0 → emp1
 */
export type ShiftAssignment = {
  rowId: string;                    // ID wiersza z settings (r-default, r-supervisor, etc.)
  index: number;                    // Index w ramach tego row/shift (0, 1, 2, ...)
  assignedEmployeeId: string | null; // null jeśli slot nie mógł być wypełniony
  requiredRole?: string;             // Wymagana rola dla tego wiersza (np. "Kierownik")
};

export type Shift = {
  name: string; // 'morning', 'middle', 'afternoon'
  assignedEmployeeIds: string[]; // Deprecated - dla backward compatibility
  assignments?: ShiftAssignment[]; // Nowa struktura multi-row (AIOutput v2)
};

export type DailySchedule = {
  [shiftName: string]: Shift;
};

export type Schedule = {
  [dayOfMonth: string]: DailySchedule;
};

export type SavedSchedule = {
  id?: string;
  month: number; // 1-12
  year: number;
  schedule: Schedule;
  suggestions?: string; // AI optimization suggestions
  createdAt?: any;
  updatedAt?: any;
};


export type ShiftSetting = {
  start: string;
  end: string;
  count: number;
  hours?: number; // Duration of the shift in hours (e.g., 8)
};

export type ShiftRow = {
  id?: string; // Unikalny identyfikator wiersza
  type?: 'default' | 'supervisor' | 'custom'; // Typ wiersza
  morning: ShiftSetting;
  middle: ShiftSetting;
  afternoon: ShiftSetting;
};

export type DailyShiftSettings = {
  rows?: ShiftRow[]; // Tablica wierszy (nowa struktura)
  // Poniżej - stara struktura dla backward compatibility
  morning?: ShiftSetting;
  middle?: ShiftSetting;
  afternoon?: ShiftSetting;
};

// Type guard helper do sprawdzenia czy settings ma rows format
export function hasRowsFormat(settings: DailyShiftSettings): settings is { rows: ShiftRow[] } {
  return !!settings.rows && Array.isArray(settings.rows);
}

// Type guard helper do sprawdzenia czy settings ma old format
export function hasLegacyFormat(settings: DailyShiftSettings): settings is {
  morning: ShiftSetting;
  middle: ShiftSetting;
  afternoon: ShiftSetting;
} {
  return !!(settings.morning && settings.middle && settings.afternoon);
}

export type ScheduleParameters = {
  id?: string;
  monday: DailyShiftSettings;
  tuesday: DailyShiftSettings;
  wednesday: DailyShiftSettings;
  thursday: DailyShiftSettings;
  friday: DailyShiftSettings;
  saturday: DailyShiftSettings;
  sunday: DailyShiftSettings;
};

export type ScheduleTemplate = {
  id: string;
  name: string;
  parameters: ScheduleParameters;
};

export interface SickLeave {
  id: string;
  employeeId: string;
  startDate: Date;
  endDate: Date;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  createdAt: Date;
}

export type EmploymentTypeLimit = {
  id?: string;
  etat: FTE; // Full-Time Equivalent (1, 0.75, 0.5, 0.25)
  dailyMax: number;
  weeklyMax: number;
  monthlyMax: number;
  quarterlyMax?: number;
};

export type AIGuideline = {
  id: string;
  text: string;
  priority: 'wysoki' | 'sredni' | 'niski';
  isBuiltIn: boolean;
};

export type PublicHoliday = {
  id?: string;
  date: string; // ISO YYYY-MM-DD
  name: string;
  type: 'fixed' | 'movable' | 'import';
  source: 'system' | 'import' | 'manual';
  workPolicy: 'closed' | 'open' | 'reduced';
  scope?: 'national' | 'regional';
  active?: boolean;
  createdAt?: any;
  updatedAt?: any;
};

export type ValidationConfig = {
  restBetweenShifts: number;
  weeklyRestPeriod: number;
  enableOvertimeWarnings: boolean;
  enableSundayWorkChecks: boolean;
  holidays?: Array<{ date: string; workPolicy?: 'closed' | 'open' | 'reduced' }>;
  enableHolidayWorkChecks?: boolean;
};

export type EmployeeWithLimits = Employee & {
  limits: {
    dailyMax: number;
    weeklyMax: number;
    monthlyTarget: number;
    monthlyMax: number; // HARD CAP - nie przekracza! (P0.1 fix)
    quarterlyMax?: number;
  };
};

export type AIObjectives = {
  perEmployeeTarget: boolean;
  minimizeDeviation: boolean;
  balanceStrategy: 'prefer_full_time_first' | 'uniform' | 'prefer_part_time_first';
};

/**
 * AIInput v2 - pełna struktura dla AI (Etap 7.0+)
 * Zawiera wszystkie dane potrzebne AI do generacji grafiku
 */
export type AIInputV2 = {
  schemaVersion: string; // e.g., "2.0.0"
  context: {
    month: number; // 1-12
    year: number; // YYYY
    daysInMonth: number;
    holidays: string[]; // ISO dates (YYYY-MM-DD)
  };
  employees: Array<{
    id: string;
    name: string;
    role: string;
    fte: number; // 1, 0.75, 0.5, etc.
    status: string; // "Aktywny" | "Na urlopie" | "Chorobowe"
    limits: {
      dailyMax: number;
      weeklyMax: number;
      monthlyTarget: number;
      monthlyMax: number; // HARD CAP - NIGDY nie przekraczać! (P0.1 fix)
      quarterlyMax?: number;
    };
  }>;
  absences: Array<{
    employeeId: string;
    start: string; // YYYY-MM-DD
    end: string; // YYYY-MM-DD
    type: "leave" | "sick";
  }>;
  shiftModel: {
    days: Record<string, { rows: ShiftRow[] }>;
    rules: {
      restBetweenShiftsHours: number;
      weeklyHoursMaxGlobal: number;
      dailyHoursMaxGlobal: number;
      sundayWorkChecksEnabled: boolean;
    };
  };
  guidelines: string[];
  objectives: AIObjectives;
};

/**
 * AIOutput v2 - format zwracany z AI (Etap 7.0+)
 * Zawiera schedule z assignments (rowId/index/assignedEmployeeId)
 */
export type AIOutputV2 = {
  schemaVersion: string; // e.g., "2.0.0"
  schedule: Record<string, Record<string, ShiftAssignment[]>>;
  stats?: {
    employees: Array<{
      employeeId: string;
      totalHours: number;
      utilizationPercent: number;
      overtimeHours: number;
    }>;
  };
  suggestions?: string[];
  warnings?: string[];
  errors?: string[];
};
