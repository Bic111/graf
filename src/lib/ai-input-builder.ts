// Utility functions for building AI inputs and schedule conversions
// This file is NOT a server action, so exports don't need to be async

import { getDaysInMonth } from "date-fns";
import type { ScheduleParameters, EmployeeWithLimits, AIObjectives, Schedule, DailySchedule, DailyShiftSettings, ShiftRow, AIInputV2 } from "./types";

/**
 * Migruje stare ustawienia zmian (flat structure) do nowego formatu z wierszami
 * Stary format: { morning: {...}, middle: {...}, afternoon: {...} }
 * Nowy format: { rows: [{ type: 'default', morning: {...}, ... }, { type: 'supervisor', ... }] }
 */
function migrateDailyShiftSettings(settings: DailyShiftSettings): DailyShiftSettings {
  // Jeśli już ma rows, to nowy format - zwróć bez zmian
  if (settings.rows && Array.isArray(settings.rows)) {
    return settings;
  }

  // Jeśli to stary format (ma morning, middle, afternoon), konwertuj
  if (settings.morning && settings.middle && settings.afternoon) {
    const defaultRow: ShiftRow = {
      id: `default-${Date.now()}`,
      type: 'default',
      morning: settings.morning,
      middle: settings.middle,
      afternoon: settings.afternoon,
    };

    const supervisorRow: ShiftRow = {
      id: `supervisor-${Date.now()}`,
      type: 'supervisor',
      morning: { start: settings.morning.start, end: settings.morning.end, count: 1 },
      middle: { start: settings.middle.start, end: settings.middle.end, count: 1 },
      afternoon: { start: settings.afternoon.start, end: settings.afternoon.end, count: 1 },
    };

    return {
      rows: [defaultRow, supervisorRow],
    };
  }

  // Fallback - jeśli ani rows ani old format, zwróć z domyślnymi wartościami
  return {
    rows: [
      {
        id: `default-${Date.now()}`,
        type: 'default',
        morning: { start: '00:00', end: '00:00', count: 0 },
        middle: { start: '00:00', end: '00:00', count: 0 },
        afternoon: { start: '00:00', end: '00:00', count: 0 },
      },
    ],
  };
}

/**
 * Konwertuje AI Output v2 format (z rowId/index/assignedEmployeeId)
 * na typ Schedule (kompatybilny z istniejącym kodem).
 *
 * AIOutput v2: schedule[day][shift] = [{ rowId, index, assignedEmployeeId }]
 * Schedule (old): schedule[day][shift] = { assignedEmployeeIds: [] }
 */
export function convertAIOutputV2ToSchedule(aiOutput: Record<string, Record<string, any>>): Schedule {
  const converted: Schedule = {};

  Object.entries(aiOutput).forEach(([day, shifts]) => {
    const dailySchedule: DailySchedule = {};

    Object.entries(shifts as Record<string, any>).forEach(([shiftName, assignments]) => {
      if (Array.isArray(assignments)) {
        // New format: array of { rowId, index, assignedEmployeeId, ... }
        const validAssignments = assignments.filter((a: any) => a && typeof a === 'object');
        const employeeIds = validAssignments
          .filter((a: any) => a.assignedEmployeeId)
          .map((a: any) => a.assignedEmployeeId);

        dailySchedule[shiftName] = {
          name: shiftName,
          assignedEmployeeIds: employeeIds,
          // Preserve full assignments for multi-row aware UI/validation
          assignments: validAssignments.map((a: any) => ({
            rowId: a.rowId,
            index: typeof a.index === 'number' ? a.index : 0,
            assignedEmployeeId: a.assignedEmployeeId ?? null,
            requiredRole: a.requiredRole,
          })),
        } as any;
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
}

/**
 * Buduje pełny AIInput v2 ze wszystkimi danymi dla AI (Etap 7.3)
 * Zastępuje convertNewToOldParams() - zwraca pełną strukturę zamiast fragmentów
 */
export function buildAIInputV2(
  employees: EmployeeWithLimits[],
  scheduleParameters: ScheduleParameters,
  absences: Array<{ employeeId: string; start: string; end: string; type: "leave" | "sick" }>,
  publicHolidayDates: string[],
  validationConfig: any,
  objectives: AIObjectives,
  month: number,
  year: number
): AIInputV2 {
  // Przygotuj employees dla AI
  const aiEmployees = employees.map(emp => {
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

    return {
      id: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      role: emp.role,
      fte: etatNum,
      status: emp.status,
      limits: emp.limits,
    };
  });

  // Przygotuj shift model z pełną strukturą wierszy
  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  const shiftModelDays: Record<string, { rows: ShiftRow[] }> = {};
  Object.entries(scheduleParameters).forEach(([dayName, dailySettings]) => {
    if (dayName === 'id' || !dailySettings || typeof dailySettings !== 'object') return;

    // Migruj stare ustawienia do nowego formatu jeśli potrzeba
    const migratedSettings = migrateDailyShiftSettings(dailySettings as DailyShiftSettings);

    if (migratedSettings.rows && Array.isArray(migratedSettings.rows)) {
      shiftModelDays[dayName] = {
        rows: migratedSettings.rows.map(row => ({
          id: row.id || `${dayName}-default`,
          type: row.type || 'default',
          morning: row.morning,
          middle: row.middle,
          afternoon: row.afternoon,
        })),
      };
    }
  });

  // Przygotuj validation rules
  const validationRules = validationConfig || {};

  // Buduj pełny AIInput v2
  const aiInput: AIInputV2 = {
    schemaVersion: '2.0.0',
    context: {
      month,
      year,
      daysInMonth,
      holidays: publicHolidayDates,
    },
    employees: aiEmployees,
    absences: absences || [],
    shiftModel: {
      days: shiftModelDays,
      rules: {
        restBetweenShiftsHours: validationRules.minRestBetweenShifts || 11,
        weeklyHoursMaxGlobal: validationRules.maxWeeklyHours || 48,
        dailyHoursMaxGlobal: validationRules.maxDailyHours || 10,
        sundayWorkChecksEnabled: validationRules.enableSundayWorkChecks !== false,
      },
    },
    guidelines: [], // TODO: Dodać wytyczne z ustawień
    objectives: objectives || {
      perEmployeeTarget: true,
      minimizeDeviation: true,
      balanceStrategy: 'prefer_fte_1_first',
    },
  };

  return aiInput;
}
