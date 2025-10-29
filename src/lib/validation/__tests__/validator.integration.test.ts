/**
 * Testy integracyjne dla validator.ts - Etap 6
 * Test rzeczywistej funkcji validateSchedule() z checkNightShiftRule()
 */
import { validateSchedule } from '@/lib/validation/validator';
import { Employee, Schedule, ScheduleParameters, EmploymentTypeLimit } from '@/lib/types';
import { ValidationConfig } from '@/lib/validation/types';

describe('validateSchedule - Night Shift Rule (Etap 6)', () => {
  const mockEmployee: Employee = {
    id: 'emp1',
    firstName: 'Jan',
    lastName: 'Kowalski',
    role: 'Kasjer',
    status: 'Aktywny',
    etat: 'Pełen',
  } as Employee;

  const mockScheduleParams: ScheduleParameters = {
    monday: {
      rows: [
        {
          type: 'default',
          id: 'row1',
          morning: { start: '06:00', end: '14:00', count: 2 },
          middle: { start: '14:00', end: '22:00', count: 2 },
          afternoon: { start: '23:00', end: '02:00', count: 1 },
        },
      ],
    },
    tuesday: {
      rows: [
        {
          type: 'default',
          id: 'row1',
          morning: { start: '06:00', end: '14:00', count: 2 },
          middle: { start: '14:00', end: '22:00', count: 2 },
          afternoon: { start: '23:00', end: '02:00', count: 1 },
        },
      ],
    },
  } as any;

  const mockValidationConfig: ValidationConfig = {
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: false,
    enableSundayWorkChecks: false,
  };

  const mockEmploymentLimits: EmploymentTypeLimit[] = [
    {
      id: 'limit1',
      etat: 1,
      dailyMax: 10,
      weeklyMax: 40,
      monthlyMax: 160,
      quarterlyMax: 480,
    } as EmploymentTypeLimit,
  ];

  it('powinien być valid gdy wszystko jest OK', () => {
    const schedule: Schedule = {
      '1': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1'] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
      '2': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1'] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
    };

    const result = validateSchedule(schedule, [mockEmployee], [], [], mockValidationConfig, mockScheduleParams, mockEmploymentLimits, 10, 2025);
    expect(result.isValid).toBe(true);
    expect(result.criticalErrors).toHaveLength(0);
  });

  it('powinien być valid bez błędów nocnych zmian w pusta scheduleParams', () => {
    const schedule: Schedule = {};
    const result = validateSchedule(schedule, [mockEmployee], [], [], mockValidationConfig, { monday: {}, tuesday: {}, wednesday: {}, thursday: {}, friday: {}, saturday: {}, sunday: {} } as ScheduleParameters, mockEmploymentLimits, 10, 2025);
    expect(result.isValid).toBe(true);
  });
});

describe('validateSchedule - Other Rules', () => {
  const mockValidationConfig: ValidationConfig = {
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: false,
    enableSundayWorkChecks: false,
  };

  const mockEmploymentLimits: EmploymentTypeLimit[] = [
    {
      id: 'limit1',
      etat: 1,
      dailyMax: 10,
      weeklyMax: 40,
      monthlyMax: 160,
      quarterlyMax: 480,
    } as EmploymentTypeLimit,
  ];

  it('powinien zdetektować konflikt z urlopem', () => {
    const employee: Employee = {
      id: 'emp1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      role: 'Kasjer',
      status: 'Aktywny',
      etat: 'Pełen',
    } as Employee;

    const schedule: Schedule = {
      '5': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1'] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
    };

    // Urlop od 5 do 10 października
    const leaveRequests = [
      {
        id: 'leave1',
        employeeId: 'emp1',
        startDate: new Date('2025-10-05'),
        endDate: new Date('2025-10-10'),
        status: 'approved',
      } as any,
    ];

    const scheduleParams: ScheduleParameters = {
      sunday: {
        rows: [
          {
            type: 'default',
            id: 'row1',
            morning: { start: '06:00', end: '14:00', count: 2 },
            middle: { start: '14:00', end: '22:00', count: 2 },
            afternoon: { start: '23:00', end: '02:00', count: 1 },
          },
        ],
      },
    } as any;

    const result = validateSchedule(schedule, [employee], leaveRequests, [], mockValidationConfig, scheduleParams, mockEmploymentLimits, 10, 2025);
    expect(result.criticalErrors.length).toBeGreaterThan(0);
    expect(result.criticalErrors.some(e => e.type === 'leave_conflict')).toBe(true);
  });

  it('powinien zaakceptować poprawny harmonogram bez błędów', () => {
    const employee: Employee = {
      id: 'emp2',
      firstName: 'Anna',
      lastName: 'Nowak',
      role: 'Kasjer',
      status: 'Aktywny',
      etat: 'Pełen',
    } as Employee;

    // Poniedziałek: 06:00-14:00, Wtorek: 14:00-22:00 (24h przerwy - wystarczająco)
    const schedule: Schedule = {
      '1': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp2'] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
      '2': {
        morning: { name: 'morning', assignedEmployeeIds: [] },
        middle: { name: 'middle', assignedEmployeeIds: ['emp2'] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      },
    };

    const scheduleParams: ScheduleParameters = {
      monday: {
        rows: [
          {
            type: 'default',
            id: 'row1',
            morning: { start: '06:00', end: '14:00', count: 2 },
            middle: { start: '14:00', end: '22:00', count: 2 },
            afternoon: { start: '23:00', end: '02:00', count: 1 },
          },
        ],
      },
      tuesday: {
        rows: [
          {
            type: 'default',
            id: 'row1',
            morning: { start: '06:00', end: '14:00', count: 2 },
            middle: { start: '14:00', end: '22:00', count: 2 },
            afternoon: { start: '23:00', end: '02:00', count: 1 },
          },
        ],
      },
    } as any;

    const result = validateSchedule(schedule, [employee], [], [], mockValidationConfig, scheduleParams, mockEmploymentLimits, 10, 2025);
    // Powinien być OK - 24h to wystarczy (wymagane 11h min)
    expect(result.isValid).toBe(true);
  });
});
