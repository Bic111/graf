/**
 * Full-Time Equivalent - centralized type for employment fractions
 * Supported values: 1.0 (full-time), 0.75 (3/4), 0.5 (half), 0.25 (1/4)
 */
export type FTE = 1 | 0.75 | 0.5 | 0.25;

export type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  role: 'Kierownik' | 'Z-ca kierownika' | 'Kasjer' | 'SSK';
  skills: string[];
  status: 'Aktywny' | 'Na urlopie' | 'Chorobowe';
  etat: FTE; // Full-Time Equivalent (1, 0.75, 0.5, 0.25)
  weeklyHours?: number; // Expected hours per week
  monthlyHours?: number; // Expected hours per month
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
  // Dynamic shifts can be added as additional properties
  [key: string]: any;
};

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
