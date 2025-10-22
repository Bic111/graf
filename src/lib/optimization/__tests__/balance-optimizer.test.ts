import { optimizeScheduleBalance } from '../balance-optimizer';
import type { Schedule, EmployeeWithLimits, ScheduleParameters } from '@/lib/types';
import type { ValidationConfig } from '@/lib/validation/types';

describe('balance-optimizer', () => {
  const createMockEmployee = (
    id: string,
    firstName: string,
    lastName: string,
    etat: 'Pełen' | '0,75' = 'Pełen'
  ): EmployeeWithLimits => ({
    id,
    firstName,
    lastName,
    role: 'Kasjer',
    skills: [],
    status: 'Aktywny',
    etat,
    limits: {
      dailyMax: 10,
      weeklyMax: etat === 'Pełen' ? 40 : 30,
      monthlyTarget: etat === 'Pełen' ? 160 : 120,
      quarterlyMax: etat === 'Pełen' ? 480 : 360,
    },
  });

  const createMockScheduleParams = (): ScheduleParameters => ({
    monday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 1, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    tuesday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 1, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    wednesday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 1, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    thursday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 1, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    friday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 1, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    saturday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 1, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 0, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
    sunday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 1, hours: 8 },
          middle: { start: '10:00', end: '18:00', count: 0, hours: 8 },
          afternoon: { start: '12:00', end: '20:00', count: 0, hours: 8 },
        },
      ],
    },
  });

  const createMockValidationConfig = (): ValidationConfig => ({
    dailyHoursMax: 10,
    weeklyHoursMax: 40,
    monthlyHoursMax: 160,
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: false,
    enableSundayWorkChecks: false,
  });

  test('should return OptimizationResult with correct structure', async () => {
    const employee1 = createMockEmployee('e1', 'Jan', 'Kowalski', 'Pełen');
    const schedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
      },
    };

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig()
    );

    expect(result).toHaveProperty('schedule');
    expect(result).toHaveProperty('moveCount');
    expect(result).toHaveProperty('movesApplied');
    expect(result).toHaveProperty('movesAttempted');
    expect(result).toHaveProperty('employeeBalances');
  });

  test('should calculate deviations from monthly target', async () => {
    const employee1 = createMockEmployee('e1', 'Jan', 'Kowalski', 'Pełen');
    const schedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
      },
    };

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig()
    );

    const balance = result.employeeBalances.find(b => b.employeeId === 'e1');
    expect(balance?.targetHours).toBe(160);
    expect(typeof balance?.deviation).toBe('number');
  });

  test('should handle 0.75 FTE employees correctly', async () => {
    const employee1 = createMockEmployee('e1', 'Anna', 'Nowak', '0,75');
    const schedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
      },
    };

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig()
    );

    const balance = result.employeeBalances.find(b => b.employeeId === 'e1');
    expect(balance?.targetHours).toBe(120);
  });

  test('should preserve schedule structure after optimization', async () => {
    const employee1 = createMockEmployee('e1', 'Jan', 'Kowalski', 'Pełen');
    const schedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
        middle: {
          name: 'middle',
          assignedEmployeeIds: [],
        },
      },
      '2': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
      },
    };

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig()
    );

    expect(result.schedule['1']).toBeDefined();
    expect(result.schedule['1'].morning).toBeDefined();
    expect(result.schedule['2']).toBeDefined();
  });

  test('should respect maxMoves limit', async () => {
    const employee1 = createMockEmployee('e1', 'Jan', 'Kowalski', 'Pełen');
    const employee2 = createMockEmployee('e2', 'Maria', 'Lewandowska', 'Pełen');

    const schedule: Schedule = {};
    for (let day = 1; day <= 31; day++) {
      schedule[day.toString()] = {
        morning: {
          name: 'morning',
          assignedEmployeeIds: [day % 2 === 0 ? 'e2' : 'e1'],
        },
      };
    }

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1, employee2],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig(),
      5
    );

    expect(result.moveCount).toBeLessThanOrEqual(5);
  });

  test('should return move details in movesApplied', async () => {
    const employee1 = createMockEmployee('e1', 'Jan', 'Kowalski', 'Pełen');
    const employee2 = createMockEmployee('e2', 'Maria', 'Lewandowska', 'Pełen');

    const schedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['e1'],
        },
      },
    };

    const result = await optimizeScheduleBalance(
      schedule,
      [employee1, employee2],
      createMockScheduleParams(),
      10,
      2025,
      createMockValidationConfig()
    );

    result.movesApplied.forEach(move => {
      expect(move).toHaveProperty('day');
      expect(move).toHaveProperty('shift');
      expect(move).toHaveProperty('fromEmployeeId');
      expect(move).toHaveProperty('toEmployeeId');
      expect(move).toHaveProperty('hoursTransferred');
    });
  });
});
