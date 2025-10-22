/**
 * Testy dla auto-fix functions (Etap 8)
 */

import { autoFixSchedule, fixLeaveConflict, fixNightShiftViolation } from '../auto-fix';
import type { Schedule, Shift } from '../../types';
import type { ValidationRule } from '../types';

describe('autoFixSchedule', () => {
  it('powinien naprawić leave_conflict - usuń assignment pracownika w dniu urlopu', () => {
    const schedule: Schedule = {
      '5': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1', 'emp2'] },
        middle: { name: 'middle', assignedEmployeeIds: ['emp1'] },
      },
    };

    const errors: ValidationRule[] = [
      {
        id: 'error1',
        type: 'leave_conflict',
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 5), // October 5, 2025
        description: 'Pracownik ma urlop',
      },
    ];

    const { schedule: fixedSchedule, fixedCount } = autoFixSchedule(schedule, errors);

    expect(fixedCount).toBe(1);
    expect(fixedSchedule['5'].morning.assignedEmployeeIds).toEqual(['emp2']);
    expect(fixedSchedule['5'].middle.assignedEmployeeIds).toEqual([]);
  });

  it('powinien naprawić night_shift_violation - usuń assignment z dnia następnego', () => {
    const schedule: Schedule = {
      '6': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1', 'emp2'] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: ['emp1'] },
      },
    };

    const errors: ValidationRule[] = [
      {
        id: 'error1',
        type: 'night_shift_violation',
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 6), // next day after night shift
        description: 'Naruszenie zasady nocnych zmian',
      },
    ];

    const { schedule: fixedSchedule, fixedCount } = autoFixSchedule(schedule, errors);

    expect(fixedCount).toBe(1);
    expect(fixedSchedule['6'].morning.assignedEmployeeIds).toEqual(['emp2']);
    expect(fixedSchedule['6'].afternoon.assignedEmployeeIds).toEqual([]);
  });

  it('powinien obsługiwać wiele błędów', () => {
    const schedule: Schedule = {
      '5': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1', 'emp2'] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: ['emp1'] },
      },
      '6': {
        middle: { name: 'middle', assignedEmployeeIds: ['emp1'] },
      },
    };

    const errors: ValidationRule[] = [
      {
        id: 'error1',
        type: 'leave_conflict',
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 5),
        description: 'Urlop',
      },
      {
        id: 'error2',
        type: 'night_shift_violation',
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 6),
        description: 'Night shift',
      },
    ];

    const { schedule: fixedSchedule, fixedCount } = autoFixSchedule(schedule, errors);

    expect(fixedCount).toBe(2);
    expect(fixedSchedule['5'].morning.assignedEmployeeIds).toEqual(['emp2']);
    expect(fixedSchedule['5'].afternoon.assignedEmployeeIds).toEqual([]);
    expect(fixedSchedule['6'].middle.assignedEmployeeIds).toEqual([]);
  });

  it('powinien zwrócić unfixableErrors dla błędów które nie potrafi naprawić', () => {
    const schedule: Schedule = {
      '5': {
        morning: { name: 'morning', assignedEmployeeIds: ['emp1'] },
      },
    };

    const errors: ValidationRule[] = [
      {
        id: 'error1',
        type: 'hours_exceeded' as any,
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 5),
        description: 'Zbyt wiele godzin',
      },
    ];

    const { fixedCount, unfixableErrors } = autoFixSchedule(schedule, errors);

    expect(fixedCount).toBe(0);
    expect(unfixableErrors).toHaveLength(1);
    expect(unfixableErrors[0].type).toBe('hours_exceeded');
  });

  it('powinien obsługiwać nowy format (per-row assignments)', () => {
    const schedule: Schedule = {
      '5': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: [],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp2' },
          ],
        },
      },
    };

    const errors: ValidationRule[] = [
      {
        id: 'error1',
        type: 'leave_conflict',
        severity: 'critical',
        employeeId: 'emp1',
        date: new Date(2025, 9, 5),
        description: 'Urlop',
      },
    ];

    const { schedule: fixedSchedule, fixedCount } = autoFixSchedule(schedule, errors);

    expect(fixedCount).toBe(1);
    const morning = fixedSchedule['5'].morning as any;
    expect(morning.assignments).toHaveLength(1);
    expect(morning.assignments[0].assignedEmployeeId).toBe('emp2');
  });
});
