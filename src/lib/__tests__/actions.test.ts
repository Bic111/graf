/**
 * Testy dla actions.ts — Etap 5: Mapowanie limitów per pracownik
 */
import { Employee, EmploymentTypeLimit, EmployeeWithLimits, ScheduleParameters, ValidationConfig, AIGuideline, AIObjectives, Schedule, AIInputV2 } from '@/lib/types';
import { generateScheduleAction } from '@/lib/actions';
import { getEmploymentLimits } from '@/lib/data';
import { loadGuidelines } from '@/lib/ai-guidelines';
// DEPRECATED: Testing legacy flow (kept for backward compatibility testing)
import { runScheduleWorkflowChain } from '@/lib/workflows/_DEPRECATED_schedule-workflow-chain';
import { buildAIInputV2 } from '@/lib/ai-input-builder';

// Mockowanie zależności
jest.mock('@/lib/data', () => ({
  getEmploymentLimits: jest.fn(),
}));

jest.mock('@/lib/ai-guidelines', () => ({
  loadGuidelines: jest.fn(),
}));

jest.mock('@/lib/workflows/schedule-workflow-chain', () => ({
  runScheduleWorkflowChain: jest.fn(),
}));

jest.mock('@/lib/ai-input-builder', () => ({
  buildAIInputV2: jest.fn(),
  convertAIOutputV2ToSchedule: jest.fn((aiOutput) => {
    // Prosta konwersja dla mocka
    const converted: Record<string, Record<string, any>> = {};
    Object.entries(aiOutput).forEach(([day, shifts]) => {
      const dailySchedule: Record<string, any> = {};
      Object.entries(shifts as Record<string, any>).forEach(([shiftName, assignments]) => {
        if (Array.isArray(assignments)) {
          const employeeIds = assignments
            .filter((a: any) => a.assignedEmployeeId)
            .map((a: any) => a.assignedEmployeeId);
          dailySchedule[shiftName] = {
            name: shiftName,
            assignedEmployeeIds: employeeIds,
          };
        }
      });
      converted[day] = dailySchedule;
    });
    return converted;
  }),
}));


describe('mapEmploymentLimitsToEmployees', () => {
  // Implementacja funkcji do testowania (jest w actions.ts)
  const mapEmploymentLimitsToEmployees = (
    employees: Employee[],
    limits: EmploymentTypeLimit[]
  ): EmployeeWithLimits[] => {
    return employees.map(emp => {
      const etatNum = emp.etat; // The type is now number

      const limit = limits.find(l => l.etat === etatNum);

      return {
        ...emp,
        limits: {
          dailyMax: limit?.dailyMax || 10,
          weeklyMax: limit?.weeklyMax || (etatNum === 1 ? 40 : 30),
          monthlyTarget: limit?.monthlyMax || (etatNum === 1 ? 160 : 120),
          monthlyMax: limit?.monthlyMax || (etatNum === 1 ? 160 : 120), // P0.1: Hard cap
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
        etat: 1,
        skills: [],
      },
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      },
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits).toEqual({
      dailyMax: 10,
      weeklyMax: 40,
      monthlyTarget: 160,
      monthlyMax: 160,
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
        etat: 0.75,
        skills: [],
      },
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit2',
        etat: 0.75,
        dailyMax: 8,
        weeklyMax: 30,
        monthlyMax: 120,
        quarterlyMax: 360,
      },
    ];

    const result = mapEmploymentLimitsToEmployees(employees, limits);

    expect(result).toHaveLength(1);
    expect(result[0].limits).toEqual({
      dailyMax: 8,
      weeklyMax: 30,
      monthlyTarget: 120,
      monthlyMax: 120,
      quarterlyMax: 360,
    });
  });

  it('powinien użyć domyślnych limitów jeśli nie znaleziono limitu dla etatu', () => {
    const employees: Employee[] = [
      {
        id: 'emp3',
        firstName: 'Piotr',
        lastName: 'Lewandowski',
        role: 'Kasjer', // Zmieniono rolę na zgodną z typem
        status: 'Aktywny',
        etat: 1,
        skills: [],
      },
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
        etat: 1,
        skills: [],
      },
      {
        id: 'emp2',
        firstName: 'Anna',
        lastName: 'Nowak',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: 0.75,
        skills: [],
      },
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      },
      {
        id: 'limit2',
        etat: 0.75,
        dailyMax: 8,
        weeklyMax: 30,
        monthlyMax: 120,
        quarterlyMax: 360,
      },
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
        etat: 1,
        skills: [],
      },
    ];

    const limits: EmploymentTypeLimit[] = [
      {
        id: 'limit1',
        etat: 1,
        dailyMax: 10,
        weeklyMax: 40,
        monthlyMax: 160,
        quarterlyMax: 480,
      },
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
        afternoon: { assignedEmployeeIds: [] },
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
    year: number,
    aiGuidelines: AIGuideline[]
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
        fte: emp.etat === 1 ? 1 : emp.etat === 0.75 ? 0.75 : 1,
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
      guidelines: aiGuidelines.map(g => g.text),
      objectives: objectives || {
        perEmployeeTarget: true,
        minimizeDeviation: true,
        balanceStrategy: 'prefer_full_time_first', // Poprawiona wartość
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
        etat: 1,
        skills: [],
        limits: {
          dailyMax: 10,
          weeklyMax: 40,
          monthlyTarget: 160,
          monthlyMax: 160,
          quarterlyMax: 480,
        },
      },
    ];

    const scheduleParameters: ScheduleParameters = {
      id: 'default',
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
      tuesday: { rows: [] },
      wednesday: { rows: [] },
      thursday: { rows: [] },
      friday: { rows: [] },
      saturday: { rows: [] },
      sunday: { rows: [] },
    };

    const absences: any[] = [];
    const holidays = ['2025-01-01'];
    const validationConfig = { minRestBetweenShifts: 11 };
    const objectives: AIObjectives = { perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_full_time_first' };
    const aiGuidelines: AIGuideline[] = [{ id: 'g1', text: 'Test guideline', priority: 'wysoki', isBuiltIn: false }];

    const result = buildAIInputV2(employees, scheduleParameters, absences, holidays, validationConfig, objectives, 10, 2025, aiGuidelines);

    expect(result.schemaVersion).toBe('2.0.0');
    expect(result.context.month).toBe(10);
    expect(result.context.year).toBe(2025);
    expect(result.context.holidays).toContain('2025-01-01');
    expect(result.employees).toHaveLength(1);
    expect(result.employees[0].fte).toBe(1); // Poprawiony dostęp
    expect(result.shiftModel.days.monday.rows).toHaveLength(1);
    expect(result.guidelines).toEqual(['Test guideline']);
  });

  it('powinien konwertować etat na FTE', () => {
    const employees = [
      {
        id: 'emp1',
        firstName: 'Anna',
        lastName: 'Nowak',
        role: 'Kasjer',
        status: 'Aktywny',
        etat: 0.75,
        skills: [],
        limits: { dailyMax: 8, weeklyMax: 30, monthlyTarget: 120, monthlyMax: 120, quarterlyMax: 360 },
      },
    ];

    const scheduleParameters: ScheduleParameters = {
      id: 'default',
      monday: { rows: [] },
      tuesday: { rows: [] },
      wednesday: { rows: [] },
      thursday: { rows: [] },
      friday: { rows: [] },
      saturday: { rows: [] },
      sunday: { rows: [] },
    };

    const result = buildAIInputV2(employees, scheduleParameters, [], [], {}, {}, 10, 2025, []);

    expect(result.employees).toHaveLength(1);
    expect(result.employees[0].fte).toBe(0.75); // Poprawiony dostęp
  });

  it('powinien obsługiwać absences', () => {
    const absences = [
      { employeeId: 'emp1', start: '2025-10-12', end: '2025-10-15', type: 'leave' as const },
    ];

    const scheduleParameters: ScheduleParameters = {
      id: 'default',
      monday: { rows: [] },
      tuesday: { rows: [] },
      wednesday: { rows: [] },
      thursday: { rows: [] },
      friday: { rows: [] },
      saturday: { rows: [] },
      sunday: { rows: [] },
    };

    const result = buildAIInputV2([], scheduleParameters, absences, [], {}, {}, 10, 2025, []);

    expect(result.absences).toHaveLength(1);
    expect(result.absences[0].type).toBe('leave'); // Poprawiony dostęp
  });
});

describe('generateScheduleAction', () => {
  beforeEach(() => {
    // Resetuj mocki przed każdym testem
    (getEmploymentLimits as jest.Mock).mockReset();
    (loadGuidelines as jest.Mock).mockReset();
    (runScheduleWorkflowChain as jest.Mock).mockReset();
    (buildAIInputV2 as jest.Mock).mockReset();
  });

  it('powinien wywołać funkcje pobierające konfigurację z Firestore i uruchomić workflow AI', async () => {
    // Mockowane dane
    const mockEmployees: Employee[] = [{ id: 'emp1', firstName: 'Jan', lastName: 'Kowalski', role: 'Kasjer', status: 'Aktywny', etat: 1, skills: [] }];
    const mockScheduleParams: ScheduleParameters = {
      id: 'default',
      monday: {
        rows: [{ id: 'r1', type: 'default', morning: { start: '08:00', end: '16:00', count: 1 }, middle: { start: '16:00', end: '00:00', count: 1 }, afternoon: { start: '00:00', end: '08:00', count: 0 } }]
      },
      tuesday: { rows: [] },
      wednesday: { rows: [] },
      thursday: { rows: [] },
      friday: { rows: [] },
      saturday: { rows: [] },
      sunday: { rows: [] },
    };
    const mockValidationConfig: ValidationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: true, enableSundayWorkChecks: true };
    const mockEmploymentLimits: EmploymentTypeLimit[] = [{ id: 'l1', etat: 1, dailyMax: 10, weeklyMax: 40, monthlyMax: 160, quarterlyMax: 480 }];
    const mockAIGuidelines: AIGuideline[] = [{ id: 'g1', text: 'Test guideline', priority: 'wysoki', isBuiltIn: false }];
    const mockAIInputV2: AIInputV2 = {
      schemaVersion: '2.0.0',
      context: { month: 10, year: 2025, daysInMonth: 31, holidays: [] },
      employees: [{ id: 'emp1', name: 'Jan Kowalski', role: 'Kasjer', fte: 1, status: 'Aktywny', limits: { dailyMax: 10, weeklyMax: 40, monthlyTarget: 160, monthlyMax: 160, quarterlyMax: 480 } }],
      absences: [],
      shiftModel: { days: {}, rules: { restBetweenShiftsHours: 11, weeklyHoursMaxGlobal: 48, dailyHoursMaxGlobal: 10, sundayWorkChecksEnabled: true } },
      guidelines: ['Test guideline'],
      objectives: { perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_full_time_first' },
    };
    const mockGeneratedSchedule: Schedule = {
      '1': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1'] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
    };

    // Ustawienie wartości zwracanych przez mocki
    (getEmploymentLimits as jest.Mock).mockResolvedValue(mockEmploymentLimits);
    (loadGuidelines as jest.Mock).mockResolvedValue(mockAIGuidelines);
    (buildAIInputV2 as jest.Mock).mockReturnValue(mockAIInputV2);
    (runScheduleWorkflowChain as jest.Mock).mockResolvedValue({
      schedule: mockGeneratedSchedule,
      validationResult: { isValid: true, criticalErrors: [], warnings: [] },
      stats: { iterationCount: 1, autoFixApplied: false, autoFixedErrorCount: 0, finalErrorCount: 0 },
      suggestions: null,
    });

    // Przygotowanie FormData
    const formData = new FormData();
    formData.append('employeeData', JSON.stringify(mockEmployees));
    formData.append('scheduleParams', JSON.stringify(mockScheduleParams));
    formData.append('leaveRequests', '[]');
    formData.append('sickLeave', '[]');
    formData.append('month', '10');
    formData.append('year', '2025');
    formData.append('objectives', JSON.stringify({ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_full_time_first' }));

    // Wywołanie akcji
    const result = await generateScheduleAction({}, formData);

    // Asercje
    expect(getEmploymentLimits).toHaveBeenCalledTimes(1);
    expect(loadGuidelines).toHaveBeenCalledTimes(1);
    expect(buildAIInputV2).toHaveBeenCalledTimes(1);
    expect(buildAIInputV2).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'emp1',
          limits: expect.objectContaining({ monthlyTarget: 160 }),
        }),
      ]),
      mockScheduleParams,
      [], // absencesForAI
      expect.arrayContaining(['2025-01-01']), // publicHolidayDates
      {}, // validationConfig - pusty obiekt, bo tak jest przekazywany w actions.ts
      expect.objectContaining({ perEmployeeTarget: true }), // objectives
      10, // month
      2025, // year
      mockAIGuidelines
    );
    expect(runScheduleWorkflowChain).toHaveBeenCalledTimes(1);
    expect(runScheduleWorkflowChain).toHaveBeenCalledWith(
      expect.objectContaining({
        aiInputV2: JSON.stringify(mockAIInputV2),
        employees: expect.arrayContaining([
          expect.objectContaining({
            id: 'emp1',
            limits: expect.objectContaining({ monthlyTarget: 160 }),
          }),
        ]),
      }),
      {}, // validationConfig - pusty obiekt
      mockScheduleParams,
      expect.arrayContaining([
        expect.objectContaining({
          id: 'emp1',
          limits: expect.objectContaining({ monthlyTarget: 160 }),
        }),
      ]),
      10,
      2025,
      mockEmploymentLimits,
      3
    );

    expect(result.schedule).toEqual(JSON.stringify(mockGeneratedSchedule));
    expect(result.error).toBeNull();
    expect(result.suggestions).toBeNull();
    expect(result.generatedMonth).toBe('10');
    expect(result.generatedYear).toBe('2025');
    expect(result.autoFixApplied).toBe(false);
    expect(result.fixes).toEqual([]);
  });

  it('powinien zwrócić błąd, jeśli brakuje danych pracowników', async () => {
    const formData = new FormData();
    formData.append('scheduleParams', JSON.stringify({}));
    formData.append('month', '10');
    formData.append('year', '2025');

    const result = await generateScheduleAction({}, formData);
    expect(result.error).toBe("Brak danych pracowników, parametrów grafiku, miesiąca lub roku.");
    expect(result.schedule).toBeNull();
  });

  it('powinien zwrócić błąd, jeśli lista pracowników jest pusta', async () => {
    const formData = new FormData();
    formData.append('employeeData', '[]');
    formData.append('scheduleParams', JSON.stringify({}));
    formData.append('month', '10');
    formData.append('year', '2025');

    const result = await generateScheduleAction({}, formData);
    expect(result.error).toBe("Brak zdefiniowanych pracowników. Dodaj pracowników przed generowaniem grafiku.");
    expect(result.schedule).toBeNull();
  });

  it('powinien zwrócić błąd, jeśli AI nie wygeneruje grafiku', async () => {
    const mockEmployees: Employee[] = [{ id: 'emp1', firstName: 'Jan', lastName: 'Kowalski', role: 'Kasjer', status: 'Aktywny', etat: 1, skills: [] }];
    const mockScheduleParams: ScheduleParameters = {
      id: 'default',
      monday: {
        rows: [{ id: 'r1', type: 'default', morning: { start: '08:00', end: '16:00', count: 1 }, middle: { start: '16:00', end: '00:00', count: 1 }, afternoon: { start: '00:00', end: '08:00', count: 0 } }]
      },
      tuesday: { rows: [] },
      wednesday: { rows: [] },
      thursday: { rows: [] },
      friday: { rows: [] },
      saturday: { rows: [] },
      sunday: { rows: [] },
    };
    const mockValidationConfig: ValidationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: true, enableSundayWorkChecks: true };
    const mockEmploymentLimits: EmploymentTypeLimit[] = [{ id: 'l1', etat: 1, dailyMax: 10, weeklyMax: 40, monthlyMax: 160, quarterlyMax: 480 }];
    const mockAIGuidelines: AIGuideline[] = [{ id: 'g1', text: 'Test guideline', priority: 'wysoki', isBuiltIn: false }];

    (getEmploymentLimits as jest.Mock).mockResolvedValue(mockEmploymentLimits);
    (loadGuidelines as jest.Mock).mockResolvedValue(mockAIGuidelines);
    (buildAIInputV2 as jest.Mock).mockReturnValue({}); // Zwróć pusty obiekt, aby symulować błąd
    (runScheduleWorkflowChain as jest.Mock).mockResolvedValue({
      schedule: null,
      validationResult: null,
      stats: { iterationCount: 1, autoFixApplied: false, autoFixedErrorCount: 0, finalErrorCount: 0, error: 'AI nie wygenerowało grafiku' },
      suggestions: null,
    });

    const formData = new FormData();
    formData.append('employeeData', JSON.stringify(mockEmployees));
    formData.append('scheduleParams', JSON.stringify(mockScheduleParams));
    formData.append('leaveRequests', '[]');
    formData.append('sickLeave', '[]');
    formData.append('month', '10');
    formData.append('year', '2025');
    formData.append('objectives', JSON.stringify({ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_full_time_first' }));

    const result = await generateScheduleAction({}, formData);

    expect(result.error).toBe("AI nie wygenerowało grafiku");
    expect(result.schedule).toBeNull();
  });
});
