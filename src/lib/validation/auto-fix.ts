import { logger } from '@/lib/logger'
/**
 * Auto-fix functions dla błędów walidacji (Etap 8)
 *
 * Obsługuje naprawianie prostych błędów walidacji automatycznie.
 * Obecnie wspiera:
 * - leave_conflict: usunięcie assignments pracownika w dniu urlopu
 * - night_shift_violation: usunięcie assignment z dnia następnego po nocnej zmianie
 *
 * Pozostałe błędy (hours_exceeded, rest_period) wymagają bardziej złożonych zmian
 * i są zostawiane do ręcznej korekcji lub retry AI.
 */

import type { Schedule, DailySchedule, Shift, ShiftAssignment } from '../types';
import type { ValidationRule } from './types';

/**
 * Naprawia conflict with leave - usuwa assignment pracownika jeśli ma urlop
 */
export function fixLeaveConflict(
  schedule: Schedule,
  error: ValidationRule,
  _validationRules?: any // unused, but available for context
): Schedule {
  const fixedSchedule = JSON.parse(JSON.stringify(schedule));

  const dayStr = error.date ? String(new Date(error.date).getDate()) : '';
  if (!dayStr || !fixedSchedule[dayStr]) return fixedSchedule;

  const daySchedule = fixedSchedule[dayStr];

  // Szukaj i usuń assignment dla tego pracownika ze wszystkich zmian tego dnia
  Object.keys(daySchedule).forEach(shiftKey => {
    const shift = daySchedule[shiftKey];
    if (!shift) return;

    // Nowy format (per-row assignments)
    if (shift.assignments && Array.isArray(shift.assignments)) {
      shift.assignments = shift.assignments.filter(
        (a: ShiftAssignment) => a.assignedEmployeeId !== error.employeeId
      );
    }

    // Stary format (backward compatibility)
    if (shift.assignedEmployeeIds && Array.isArray(shift.assignedEmployeeIds)) {
      shift.assignedEmployeeIds = shift.assignedEmployeeIds.filter(
        (id: string) => id !== error.employeeId
      );
    }
  });

  return fixedSchedule;
}

/**
 * Naprawia night shift violation - usuwa assignment pracownika z dnia następnego
 * jeśli poprzedni dzień miał nocną zmianę
 */
export function fixNightShiftViolation(
  schedule: Schedule,
  error: ValidationRule,
  _validationRules?: any
): Schedule {
  const fixedSchedule = JSON.parse(JSON.stringify(schedule));

  // Night shift violation dotyczy dnia NASTĘPNEGO po zmianie nocnej
  // error.date to dzień naruszenia (gdy nie powinno być pracy)
  const violationDayStr = error.date ? String(new Date(error.date).getDate()) : '';

  if (!violationDayStr || !fixedSchedule[violationDayStr]) return fixedSchedule;

  const daySchedule = fixedSchedule[violationDayStr];

  // Usuń assignment dla tego pracownika ze wszystkich zmian tego dnia
  Object.keys(daySchedule).forEach(shiftKey => {
    const shift = daySchedule[shiftKey];
    if (!shift) return;

    if (shift.assignments && Array.isArray(shift.assignments)) {
      shift.assignments = shift.assignments.filter(
        (a: ShiftAssignment) => a.assignedEmployeeId !== error.employeeId
      );
    }

    if (shift.assignedEmployeeIds && Array.isArray(shift.assignedEmployeeIds)) {
      shift.assignedEmployeeIds = shift.assignedEmployeeIds.filter(
        (id: string) => id !== error.employeeId
      );
    }
  });

  return fixedSchedule;
}

/**
 * Główna funkcja auto-fix - stosuje poprawki dla naprawialnych błędów
 *
 * @param schedule - obecny schedule
 * @param errors - lista błędów walidacji
 * @param maxAttempts - maksymalna liczba errorów do naprawienia
 * @returns { schedule: Schedule; fixedCount: number; unfixableErrors: ValidationRule[] }
 */
export function autoFixSchedule(
  schedule: Schedule,
  errors: ValidationRule[],
  maxAttempts: number = 50
): {
  schedule: Schedule;
  fixedCount: number;
  unfixableErrors: ValidationRule[];
  fixes?: Array<{
    type: string;
    description: string;
    before: string;
    after: string;
  }>;
} {
  let fixedSchedule = schedule;
  let fixedCount = 0;
  const unfixableErrors: ValidationRule[] = [];
  const fixes: Array<{ type: string; description: string; before: string; after: string }> = [];

  // Sortuj błędy by severity i type - najpierw krytyczne, potem leave_conflict i night_shift
  const sortedErrors = [...errors].sort((a, b) => {
    const severityScore = (severity: string) => severity === 'critical' ? 0 : 1;
    const typeScore = (type: string) => {
      if (type === 'leave_conflict') return 0;
      if (type === 'night_shift_violation') return 1;
      return 10; // nie naprawiamy
    };

    const aScore = severityScore(a.severity) * 100 + typeScore(a.type);
    const bScore = severityScore(b.severity) * 100 + typeScore(b.type);
    return aScore - bScore;
  });

  // Naprawia błędy (do maxAttempts)
  for (const error of sortedErrors) {
    if (fixedCount >= maxAttempts) break;

    try {
      if (error.type === 'leave_conflict') {
        const before = JSON.stringify(fixedSchedule);
        const afterSchedule = fixLeaveConflict(fixedSchedule, error);
        fixedSchedule = afterSchedule;
        fixedCount++;
        fixes.push({ type: error.type, description: 'Usunięto przydział pracownika w dniu urlopu', before, after: JSON.stringify(afterSchedule) });
      } else if (error.type === 'night_shift_violation') {
        const before = JSON.stringify(fixedSchedule);
        const afterSchedule = fixNightShiftViolation(fixedSchedule, error);
        fixedSchedule = afterSchedule;
        fixedCount++;
        fixes.push({ type: error.type, description: 'Usunięto przydział z dnia naruszającego regułę nocnej zmiany', before, after: JSON.stringify(afterSchedule) });
      } else {
        // Nie potrafimy naprawić tego błędu automatycznie
        unfixableErrors.push(error);
      }
    } catch (e) {
      logger.warn(`Failed to fix error ${error.id}:`, e);
      unfixableErrors.push(error);
    }
  }

  const result: any = {
    schedule: fixedSchedule,
    fixedCount,
    unfixableErrors,
  };
  if (fixes.length > 0) result.fixes = fixes;
  return result;
}
