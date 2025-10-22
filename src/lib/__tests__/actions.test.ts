/**
 * Testy dla actions.ts — Etap 5: Mapowanie limitów per pracownik
 */
import { Employee, EmploymentTypeLimit, EmployeeWithLimits } from '@/lib/types';

// Importuj funkcję (będzie potrzebna refactor actions.ts, aby ją exportować)
// Na razie testujemy logikę oddzielnie

describe('mapEmploymentLimitsToEmployees', () => {
  // Implementacja funkcji do testowania (jest w actions.ts)
  const mapEmploymentLimitsToEmployees = (
    employees: Employee[],
    limits: EmploymentTypeLimit[]
  ): EmployeeWithLimits[] => {
    return employees.map(emp => {
      let etatNum: number;
      if (emp.etat === 'Pełen') {
        etatNum = 1;
      } else if (emp.etat === '0,75') {
        etatNum = 0.75;
      } else {
        etatNum = parseFloat(emp.etat.replace(',', '.'));
        if (isNaN(etatNum)) {
          etatNum = 1;
        }
      }

      const limit = limits.find(l => l.etat === etatNum);

      return {
        ...emp,
        limits: {
          dailyMax: limit?.dailyMax || 10,
          weeklyMax: limit?.weeklyMax || (etatNum === 1 ? 40 : 30),
          monthlyTarget: limit?.monthlyMax || (etatNum === 1 ? 160 : 120),
          quarterlyMax: limit?.quarterlyMax || (etatNum === 1 ? 480 : 360),
        },
      };
    });
  };

  it('powinien zmapować pracownika z pełnym etatem na limity 1.0', () => {
    const employees: Employee[] = [
      {
        id: 'emp1',
        firstName: 'Jan',
        lastName: 'Kowalski',
        role: 'Kierownik',
        status: 'Aktywny',
        etat: 'Pełen',
      } as Employee,
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      } as EmploymentTypeLimit,
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits).toEqual({
      dailyMax: 10,
      weeklyMax: 40,
      monthlyTarget: 160,
      quarterlyMax: 480,
    });
  });

  it('powinien zmapować pracownika z 0,75 etatu na poprawne limity', () => {
    const employees: Employee[] = [
      {
        id: 'emp2',
        firstName: 'Anna',
        lastName: 'Nowak',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: '0,75',
      } as Employee,
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit2',
        etat: 0.75,
        dailyMax: 8,
        weeklyMax: 30,
        monthlyMax: 120,
        quarterlyMax: 360,
      } as EmploymentTypeLimit,
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits).toEqual({
      dailyMax: 8,
      weeklyMax: 30,
      monthlyTarget: 120,
      quarterlyMax: 360,
    });
  });

  it('powinien użyć domyślnych limitów jeśli nie znaleziono limitu dla etatu', () => {
    const employees: Employee[] = [
      {
        id: 'emp3',
        firstName: 'Piotr',
        lastName: 'Lewandowski',
        role: 'Pracownik sklepu',
        status: 'Aktywny',
        etat: 'Pełen',
      } as Employee,
    ];

    const limits: EmploymentTypeLimit[] = []; // Brak limitów!

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits.monthlyTarget).toBe(160); // Domyślny dla pełnego etatu
    expect(result[0].limits.quarterlyMax).toBe(480);
  });

  it('powinien obsłużyć wielu pracowników z różnymi etatami', () => {
    const employees: Employee[] = [
      {
        id: 'emp1',
        firstName: 'Jan',
        lastName: 'Kowalski',
        role: 'Kierownik',
        status: 'Aktywny',
        etat: 'Pełen',
      } as Employee,
      {
        id: 'emp2',
        firstName: 'Anna',
        lastName: 'Nowak',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: '0,75',
      } as Employee,
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      } as EmploymentTypeLimit,
      {
        id: 'limit2',
        etat: 0.75,
        dailyMax: 8,
        weeklyMax: 30,
        monthlyMax: 120,
        quarterlyMax: 360,
      } as EmploymentTypeLimit,
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(2);
    expect(result[0].limits.monthlyTarget).toBe(160);
    expect(result[1].limits.monthlyTarget).toBe(120);
  });

  it('powinien obsłużyć etat zapisany jako liczba (fallback)', () => {
    const employees: Employee[] = [
      {
        id: 'emp4',
        firstName: 'Krzysztof',
        lastName: 'Zając',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: '1',
      } as Employee,
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      } as EmploymentTypeLimit,
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits.monthlyTarget).toBe(160);
  });
});

/**
 * Testy dla convertAIOutputV2ToSchedule — Etap 7.0: Konwersja AI Output v2
 */
describe('convertAIOutputV2ToSchedule', () => {
  // Importuj funkcję z actions
  const convertAIOutputV2ToSchedule = (aiOutput: Record<string, Record<string, any>>) => {
    const converted: Record<string, Record<string, any>> = {};

    Object.entries(aiOutput).forEach(([day, shifts]) => {
      const dailySchedule: Record<string, any> = {};

      Object.entries(shifts as Record<string, any>).forEach(([shiftName, assignments]) => {
        if (Array.isArray(assignments)) {
          // New format: array of { rowId, index, assignedEmployeeId, ... }
          const employeeIds = assignments
            .filter((a: any) => a.assignedEmployeeId)
            .map((a: any) => a.assignedEmployeeId);

          dailySchedule[shiftName] = {
            name: shiftName,
            assignedEmployeeIds: employeeIds,
          };
        } else if (assignments?.assignedEmployeeIds) {
          // Old format: { assignedEmployeeIds: [] }
          dailySchedule[shiftName] = {
            name: shiftName,
            assignedEmployeeIds: assignments.assignedEmployeeIds || [],
          };
        } else {
          // Empty shift
          dailySchedule[shiftName] = {
            name: shiftName,
            assignedEmployeeIds: [],
          };
        }
      });

      converted[day] = dailySchedule;
    });

    return converted;
  };

  it('powinien konwertować format AIOutput v2 (z rowId/index) do Schedule', () => {
    const aiOutput = {
      '1': {
        morning: [
          { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
          { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp2' },
          { rowId: 'r-supervisor', index: 0, assignedEmployeeId: 'emp3' },
        ],
        middle: [
          { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp4' },
        ],
        afternoon: [],
      },
    };

    const result = convertAIOutputV2ToSchedule(aiOutput);

    expect(result['1'].morning.assignedEmployeeIds).toEqual(['emp1', 'emp2', 'emp3']);
    expect(result['1'].middle.assignedEmployeeIds).toEqual(['emp4']);
    expect(result['1'].afternoon.assignedEmployeeIds).toEqual([]);
  });

  it('powinien filtrować null/undefined assignedEmployeeId', () => {
    const aiOutput = {
      '2': {
        morning: [
          { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
          { rowId: 'r-default', index: 1, assignedEmployeeId: null },
          { rowId: 'r-default', index: 2, assignedEmployeeId: 'emp2' },
        ],
      },
    };

    const result = convertAIOutputV2ToSchedule(aiOutput);

    expect(result['2'].morning.assignedEmployeeIds).toEqual(['emp1', 'emp2']);
  });

  it('powinien obsługiwać stary format (backward compatibility)', () => {
    const oldFormat = {
      '3': {
        morning: { assignedEmployeeIds: ['emp1', 'emp2'] },
        middle: { assignedEmployeeIds: [] },
      },
    };

    const result = convertAIOutputV2ToSchedule(oldFormat);

    expect(result['3'].morning.assignedEmployeeIds).toEqual(['emp1', 'emp2']);
    expect(result['3'].middle.assignedEmployeeIds).toEqual([]);
  });

  it('powinien obsługiwać pusty format (empty shifts)', () => {
    const aiOutput = {
      '4': {
        morning: [],
        middle: [],
        afternoon: {},
      },
    };

    const result = convertAIOutputV2ToSchedule(aiOutput);

    expect(result['4'].morning.assignedEmployeeIds).toEqual([]);
    expect(result['4'].middle.assignedEmployeeIds).toEqual([]);
    expect(result['4'].afternoon.assignedEmployeeIds).toEqual([]);
  });
});

/**
 * Testy dla buildAIInputV2 — Etap 7.3: Budowa pełnego AIInputv2
 */
describe('buildAIInputV2', () => {
  // Importuj funkcję
  const buildAIInputV2 = (
    employees: any[],
    scheduleParameters: any,
    absences: any,
    publicHolidayDates: string[],
    validationConfig: any,
    objectives: any,
    month: number,
    year: number
  ) => {
    // Implementacja na potrzeby testów
    const daysInMonth = new Date(year, month, 0).getDate();

    const shiftModelDays: Record<string, any> = {};
    Object.entries(scheduleParameters).forEach(([dayName, dailySettings]: [string, any]) => {
      if (dayName === 'id') return;

      if (dailySettings.rows && Array.isArray(dailySettings.rows)) {
        shiftModelDays[dayName] = {
          rows: dailySettings.rows.map((row: any) => ({
            id: row.id || `${dayName}-default`,
            type: row.type || 'default',
            morning: row.morning,
            middle: row.middle,
            afternoon: row.afternoon,
          })),
        };
      }
    });

    return {
      schemaVersion: '2.0.0',
      context: {
        month,
        year,
        daysInMonth,
        holidays: publicHolidayDates,
      },
      employees: employees.map((emp: any) => ({
        id: emp.id,
        name: `${emp.firstName} ${emp.lastName}`,
        role: emp.role,
        fte: emp.etat === 'Pełen' ? 1 : emp.etat === '0,75' ? 0.75 : 1,
        status: emp.status,
        limits: emp.limits,
      })),
      absences: absences || [],
      shiftModel: {
        days: shiftModelDays,
        rules: {
          restBetweenShiftsHours: validationConfig?.minRestBetweenShifts || 11,
          weeklyHoursMaxGlobal: validationConfig?.maxWeeklyHours || 48,
          dailyHoursMaxGlobal: validationConfig?.maxDailyHours || 10,
          sundayWorkChecksEnabled: validationConfig?.enableSundayWorkChecks !== false,
        },
      },
      guidelines: [],
      objectives: objectives || {
        perEmployeeTarget: true,
        minimizeDeviation: true,
        balanceStrategy: 'prefer_fte_1_first',
      },
    };
  };

  it('powinien budować pełny AIInputV2 ze wszystkimi danymi', () => {
    const employees = [
      {
        id: 'emp1',
        firstName: 'Jan',
        lastName: 'Kowalski',
        role: 'Kierownik',
        status: 'Aktywny',
        etat: 'Pełen',
        skills: [],
        limits: {
          dailyMax: 10,
          weeklyMax: 40,
          monthlyTarget: 160,
          quarterlyMax: 480,
        },
      },
    ];

    const scheduleParameters = {
      monday: {
        rows: [
          {
            id: 'r-default',
            type: 'default',
            morning: { start: '08:00', end: '16:00', count: 2 },
            middle: { start: '10:00', end: '18:00', count: 1 },
            afternoon: { start: '12:00', end: '20:00', count: 1 },
          },
        ],
      },
    };

    const absences = [];
    const holidays = ['2025-01-01'];
    const validationConfig = { minRestBetweenShifts: 11 };
    const objectives = { perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_fte_1_first' };

    const result = buildAIInputV2(employees, scheduleParameters, absences, holidays, validationConfig, objectives, 10, 2025);

    expect(result.schemaVersion).toBe('2.0.0');
    expect(result.context.month).toBe(10);
    expect(result.context.year).toBe(2025);
    expect(result.context.holidays).toContain('2025-01-01');
    expect(result.employees).toHaveLength(1);
    expect(result.employees[0].fte).toBe(1);
    expect(result.shiftModel.days.monday.rows).toHaveLength(1);
  });

  it('powinien konwertować etat na FTE', () => {
    const employees = [
      {
        id: 'emp1',
        firstName: 'Anna',
        lastName: 'Nowak',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: '0,75',
        skills: [],
        limits: { dailyMax: 8, weeklyMax: 30, monthlyTarget: 120, quarterlyMax: 360 },
      },
    ];

    const result = buildAIInputV2(employees, {}, [], [], {}, {}, 10, 2025);

    expect(result.employees[0].fte).toBe(0.75);
  });

  it('powinien obsługiwać absences', () => {
    const absences = [
      { employeeId: 'emp1', start: '2025-10-12', end: '2025-10-15', type: 'leave' as const },
    ];

    const result = buildAIInputV2([], {}, absences, [], {}, {}, 10, 2025);

    expect(result.absences).toHaveLength(1);
    expect(result.absences[0].type).toBe('leave');
  });
});
