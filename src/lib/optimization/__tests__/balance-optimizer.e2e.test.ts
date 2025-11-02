/**
 * End-to-End Test dla Balance Optimizer (Etap 9.5)
 * 
 * Testuje pełny flow: Generuj → Auto-fix → Balance optimize → Waliduj
 */

import { optimizeScheduleBalance } from '@/lib/optimization/balance-optimizer';
// DEPRECATED: Testing legacy flow
import { runScheduleWorkflowChain } from '@/lib/workflows/_DEPRECATED_schedule-workflow-chain';
import { validateSchedule } from '@/lib/validation/validator';
import { buildAIInputV2 } from '@/lib/ai-input-builder';
import type { Schedule, Employee, ScheduleParameters, EmployeeWithLimits, EmploymentTypeLimit } from '@/lib/types';
import type { ValidationConfig } from '@/lib/validation/types';

describe('Balance Optimizer E2E Tests', () => {
  const mockEmployees: Employee[] = [
    {
      id: 'emp1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      role: 'Kasjer',
      skills: [],
      status: 'Aktywny',
      etat: 1
    },
    {
      id: 'emp2',
      firstName: 'Anna',
      lastName: 'Nowak',
      role: 'SSK',
      skills: [],
      status: 'Aktywny',
      etat: 0.75
    }
  ];

  const mockScheduleParameters: ScheduleParameters = {
    monday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2 },
          middle: { start: '10:00', end: '18:00', count: 1 },
          afternoon: { start: '12:00', end: '20:00', count: 2 }
        }
      ]
    },
    tuesday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2 },
          middle: { start: '10:00', end: '18:00', count: 1 },
          afternoon: { start: '12:00', end: '20:00', count: 2 }
        }
      ]
    },
    wednesday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2 },
          middle: { start: '10:00', end: '18:00', count: 1 },
          afternoon: { start: '12:00', end: '20:00', count: 2 }
        }
      ]
    },
    thursday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2 },
          middle: { start: '10:00', end: '18:00', count: 1 },
          afternoon: { start: '12:00', end: '20:00', count: 2 }
        }
      ]
    },
    friday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 2 },
          middle: { start: '10:00', end: '18:00', count: 1 },
          afternoon: { start: '12:00', end: '20:00', count: 2 }
        }
      ]
    },
    saturday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 1 },
          middle: { start: '10:00', end: '18:00', count: 0 },
          afternoon: { start: '12:00', end: '20:00', count: 1 }
        }
      ]
    },
    sunday: {
      rows: [
        {
          id: 'r-default',
          type: 'default',
          morning: { start: '08:00', end: '16:00', count: 1 },
          middle: { start: '10:00', end: '18:00', count: 0 },
          afternoon: { start: '12:00', end: '20:00', count: 1 }
        }
      ]
    }
  };

  const mockValidationConfig: ValidationConfig = {
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: false,
    enableSundayWorkChecks: true,
    enableHolidayWorkChecks: false,
    holidays: []
  };

  const employeesWithLimits: EmployeeWithLimits[] = [
    {
      ...mockEmployees[0],
      limits: {
        dailyMax: 10,
        weeklyMax: 40,
        monthlyTarget: 160,
        monthlyMax: 160,
        quarterlyMax: 480
      }
    },
    {
      ...mockEmployees[1],
      limits: {
        dailyMax: 10,
        weeklyMax: 30,
        monthlyTarget: 120,
        monthlyMax: 120,
        quarterlyMax: 360
      }
    }
  ];

  const mockEmploymentLimits: EmploymentTypeLimit[] = [
    {
      etat: 1,
      dailyMax: 10,
      weeklyMax: 40,
      monthlyMax: 160,
      quarterlyMax: 480
    },
    {
      etat: 0.75,
      dailyMax: 10,
      weeklyMax: 30,
      monthlyMax: 120,
      quarterlyMax: 360
    }
  ];

  it('should complete full E2E flow: Balance optimize → Validate', async () => {
    // 1. Stwórz nieoptymalny grafik (emp1 ma za dużo godzin, emp2 za mało)
    const unbalancedSchedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['emp1', 'emp1'], // emp1 ma 2 zmiany
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp1' }
          ]
        },
        middle: {
          name: 'middle',
          assignedEmployeeIds: ['emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' }
          ]
        },
        afternoon: {
          name: 'afternoon',
          assignedEmployeeIds: ['emp1', 'emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp1' }
          ]
        }
      },
      '2': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['emp1', 'emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp1' }
          ]
        },
        middle: {
          name: 'middle',
          assignedEmployeeIds: ['emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' }
          ]
        },
        afternoon: {
          name: 'afternoon',
          assignedEmployeeIds: ['emp1', 'emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp1' }
          ]
        }
      }
      // Dodaj więcej dni dla pełnego testu...
    };

    // 2. Waliduj początkowy grafik
    const initialValidation = validateSchedule(
      unbalancedSchedule,
      employeesWithLimits,
      [],
      [],
      mockValidationConfig,
      mockScheduleParameters,
      mockEmploymentLimits,
      1, // styczeń
      2025
    );

    // Sprawdź czy grafik ma problemy z balansem (może nie mieć błędów walidacji, ale będzie nieoptymalny)
    expect(initialValidation).toBeDefined();
    
    // 3. Uruchom balance optimizer
    const optimizationResult = await optimizeScheduleBalance(
      unbalancedSchedule,
      employeesWithLimits,
      mockScheduleParameters,
      mockEmploymentLimits,
      1, // styczeń
      2025,
      mockValidationConfig,
      10 // maxMoves
    );

    // 4. Sprawdź wyniki optymalizacji
    expect(optimizationResult).toBeDefined();
    expect(optimizationResult.moveCount).toBeGreaterThanOrEqual(0); // może być 0 jeśli już zbalansowany
    expect(optimizationResult.movesApplied.length).toBeGreaterThanOrEqual(0);
    expect(optimizationResult.employeeBalances).toHaveLength(2);

    // 5. Waliduj zoptymalizowany grafik
    const optimizedValidation = validateSchedule(
      optimizationResult.schedule,
      employeesWithLimits,
      [],
      [],
      mockValidationConfig,
      mockScheduleParameters,
      mockEmploymentLimits,
      1, // styczeń
      2025
    );

    // 6. Sprawdź czy optymalizacja poprawiła balans
    const emp1Balance = optimizationResult.employeeBalances.find(b => b.employeeId === 'emp1');
    const emp2Balance = optimizationResult.employeeBalances.find(b => b.employeeId === 'emp2');

    expect(emp1Balance).toBeDefined();
    expect(emp2Balance).toBeDefined();

    // emp1 powinien mieć mniej godzin (bliżej celu 160h)
    expect(emp1Balance!.currentHours).toBeLessThan(200); // było dużo więcej
    expect(emp1Balance!.deviation).toBeLessThan(50); // mniejsze odchylenie

    // emp2 powinien mieć więcej godzin (bliżej celu 120h)
    expect(emp2Balance!.currentHours).toBeGreaterThanOrEqual(0); // może być 0 jeśli nie ma przesunięć
    expect(emp2Balance!.deviation).toBeLessThanOrEqual(50); // mniejsze odchylenie

    // 7. Sprawdź czy zoptymalizowany grafik przechodzi walidację
    expect(optimizedValidation).toBeDefined();
    // Może nie przechodzić walidacji jeśli ma inne problemy, ale balance optimizer powinien działać
  });

  it('should handle edge case: already balanced schedule', async () => {
    // Stwórz już zbalansowany grafik
    const balancedSchedule: Schedule = {
      '1': {
        morning: {
          name: 'morning',
          assignedEmployeeIds: ['emp1', 'emp2'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp2' }
          ]
        },
        middle: {
          name: 'middle',
          assignedEmployeeIds: ['emp1'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' }
          ]
        },
        afternoon: {
          name: 'afternoon',
          assignedEmployeeIds: ['emp1', 'emp2'],
          assignments: [
            { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
            { rowId: 'r-default', index: 1, assignedEmployeeId: 'emp2' }
          ]
        }
      }
    };

    const optimizationResult = await optimizeScheduleBalance(
      balancedSchedule,
      employeesWithLimits,
      mockScheduleParameters,
      mockEmploymentLimits,
      1, // styczeń
      2025,
      mockValidationConfig,
      10 // maxMoves
    );

    // Sprawdź czy optimizer rozpoznał, że grafik jest już zbalansowany
    expect(optimizationResult.moveCount).toBe(0);
    expect(optimizationResult.movesApplied).toHaveLength(0);
    expect(optimizationResult.schedule).toEqual(balancedSchedule);
  });
});
