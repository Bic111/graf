'use server';

/**
 * Stage 3 Optimizer - Local schedule repair
 * Analyzes violations and attempts local fixes before validation
 *
 * Strategies:
 * 1. Identify under-staffed shifts
 * 2. Find available employees
 * 3. Reassign to balance hours
 * 4. Respect constraints during reassignment
 */

import type { Schedule, Employee } from '@/lib/types';
import { logger } from '@/lib/logger';

// Type for EmploymentTypeLimit with optional fields
interface EmploymentLimit {
  dailyMax?: number;
  weeklyMax?: number;
  monthlyTarget?: number;
  monthlyMax?: number;
  quarterlyMax?: number;
}

interface OptimizeResult {
  optimizedSchedule: Schedule;
  changesCount: number;
  strategiesApplied: string[];
  remainingIssues: string[];
}

/**
 * Calculate total hours for employee in schedule
 * Obsługuje oba formaty: legacy (assignedEmployeeIds) i v2 (array assignments)
 *
 * @param schedule - Schedule object with assignments
 * @param employeeId - Employee ID to count hours for
 * @param shiftDurations - Optional map of shift names to their durations in hours
 *                         If not provided, defaults to 8h per shift
 */
function calculateEmployeeHours(
  schedule: Schedule,
  employeeId: string,
  shiftDurations?: Record<string, number>
): number {
  let totalHours = 0;

  Object.values(schedule).forEach((day) => {
    Object.entries(day).forEach(([shiftName, shift]: [string, any]) => {
      const shiftHours = shiftDurations?.[shiftName] || 8; // Default 8h if not specified

      // Format v2: shift is array of assignments
      if (Array.isArray(shift)) {
        const hasEmployee = shift.some((assignment: any) => assignment.assignedEmployeeId === employeeId);
        if (hasEmployee) {
          totalHours += shiftHours;
        }
      }
      // Legacy format: shift has assignedEmployeeIds
      else if (shift.assignedEmployeeIds?.includes(employeeId)) {
        totalHours += shiftHours;
      }
    });
  });

  return totalHours;
}

/**
 * Get all shifts where employee is assigned
 * Obsługuje oba formaty: legacy (assignedEmployeeIds) i v2 (array assignments)
 */
function getEmployeeShifts(
  schedule: Schedule,
  employeeId: string
): Array<{ day: string; shiftName: string }> {
  const shifts: Array<{ day: string; shiftName: string }> = [];

  Object.entries(schedule).forEach(([day, dayShifts]) => {
    Object.entries(dayShifts).forEach(([shiftName, shift]: [string, any]) => {
      let hasEmployee = false;

      // Format v2: shift is array of assignments
      if (Array.isArray(shift)) {
        hasEmployee = shift.some((assignment: any) => assignment.assignedEmployeeId === employeeId);
      }
      // Legacy format: shift has assignedEmployeeIds
      else if (shift.assignedEmployeeIds?.includes(employeeId)) {
        hasEmployee = true;
      }

      if (hasEmployee) {
        shifts.push({ day, shiftName });
      }
    });
  });

  return shifts;
}

/**
 * Check if employee has 11h rest before next shift
 *
 * NOTE: Stage 3 optimizer doesn't have access to shift times (start/end),
 * so we use a day-level heuristic instead of calculating actual hour deltas.
 *
 * Heuristic logic:
 * - If employee worked same day (dayNum === targetDayNum): NEVER allowed (0h rest)
 * - If employee worked previous day (dayNum === targetDayNum - 1): BLOCKED
 *   (assumes 8h shift + overnight rest is insufficient for 11h requirement)
 * - If employee worked 2+ days ago (dayNum < targetDayNum - 1): ALLOWED
 *   (assumes 24h+ gap provides sufficient 11h rest in most cases)
 */
function hasRestBefore(
  schedule: Schedule,
  employeeId: string,
  targetDay: string,
  targetShift: string
): boolean {
  const shifts = getEmployeeShifts(schedule, employeeId);
  const targetDayNum = parseInt(targetDay);

  // Find last shift before target day
  let lastShiftDay = -1;
  for (const { day } of shifts) {
    const dayNum = parseInt(day);
    if (dayNum < targetDayNum && dayNum > lastShiftDay) {
      lastShiftDay = dayNum;
    }
  }

  // If no previous shift found, employee can work
  if (lastShiftDay === -1) {
    return true;
  }

  // Calculate days gap between last shift and target day
  const daysGap = targetDayNum - lastShiftDay;

  // Block if less than 2 days gap (insufficient rest)
  // Allow if 2+ days gap (assume sufficient 11h rest)
  return daysGap >= 2;
}

/**
 * Strategy 1: Balance under-limited employees
 * If employee has too few hours, try to add shifts
 * Obsługuje oba formaty: legacy (assignedEmployeeIds) i v2 (array assignments)
 */
function strategyBalanceHours(
  schedule: Schedule,
  employees: Employee[],
  employmentLimits: Record<number, EmploymentLimit>
): { schedule: Schedule; applied: boolean } {
  const updatedSchedule = JSON.parse(JSON.stringify(schedule)) as Schedule;
  let applied = false;

  employees.forEach((emp) => {
    const limit = employmentLimits[emp.etat as unknown as number] || employmentLimits[1];
    const currentHours = calculateEmployeeHours(updatedSchedule, emp.id);
    const target = limit?.monthlyTarget || 160;

    // If significantly under target (>20h below)
    if (currentHours < target - 20) {
      logger.debug(`[Stage3] Employee ${emp.id} under target: ${currentHours}/${target}`);

      // Find available shifts (shifts with fewer than needed people)
      Object.entries(updatedSchedule).forEach(([day, dayShifts]) => {
        Object.entries(dayShifts as Record<string, any>).forEach(([shiftName, shift]: [string, any]) => {
          // Check constraints first
          if (!hasRestBefore(updatedSchedule, emp.id, day, shiftName)) {
            return;
          }

          // Format v2: shift is array of assignments
          if (Array.isArray(shift)) {
            const assignmentCount = shift.length;
            // Rough estimate: if shift has <2 assignments, might need more
            if (assignmentCount < 2) {
              // Check if employee already assigned
              const alreadyAssigned = shift.some((assignment: any) => assignment.assignedEmployeeId === emp.id);
              if (!alreadyAssigned) {
                // Create new assignment for v2 format
                const newAssignment = {
                  rowId: shift[0]?.rowId || 'r-default',
                  index: assignmentCount,
                  assignedEmployeeId: emp.id,
                  requiredRole: shift[0]?.requiredRole || null
                };
                shift.push(newAssignment);
                applied = true;
                logger.debug(`[Stage3] Added ${emp.id} to v2 shift ${day}/${shiftName}`);
              }
            }
          }
          // Legacy format: shift has assignedEmployeeIds
          else if (shift.assignedEmployeeIds) {
            // Rough estimate: if shift has <2 people, might need more
            if ((shift.assignedEmployeeIds?.length || 0) < 2) {
              // Try to add
              if (!shift.assignedEmployeeIds?.includes(emp.id)) {
                shift.assignedEmployeeIds?.push(emp.id);
                applied = true;
                logger.debug(`[Stage3] Added ${emp.id} to legacy shift ${day}/${shiftName}`);
              }
            }
          }
        });
      });
    }
  });

  return { schedule: updatedSchedule, applied };
}

/**
 * Strategy 2: Remove obviously conflicting assignments
 * (Follow-up to Stage 2 generation)
 * Obsługuje oba formaty: legacy (assignedEmployeeIds) i v2 (array assignments)
 */
function strategyRemoveConflicts(
  schedule: Schedule,
  employees: Employee[]
): { schedule: Schedule; applied: boolean } {
  const updatedSchedule = JSON.parse(JSON.stringify(schedule)) as Schedule;
  let applied = false;

  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  Object.entries(updatedSchedule).forEach(([day, dayShifts]) => {
    Object.entries(dayShifts as Record<string, any>).forEach(([shiftName, shift]: [string, any]) => {
      // Format v2: shift is array of assignments
      if (Array.isArray(shift)) {
        const filtered = shift.filter((assignment: any) => {
          const emp = employeeMap.get(assignment.assignedEmployeeId);
          if (!emp) {
            applied = true;
            logger.debug(`[Stage3] Removed ${assignment.assignedEmployeeId} from shift (employee not found)`);
            return false;
          }

          // Remove if on leave (status check is simplified)
          if (emp.status !== 'Aktywny') {
            applied = true;
            logger.debug(`[Stage3] Removed ${assignment.assignedEmployeeId} from shift (status=${emp.status})`);
            return false;
          }

          return true;
        });

        (updatedSchedule[day][shiftName] as any) = filtered;
      }
      // Legacy format: shift has assignedEmployeeIds
      else if (shift.assignedEmployeeIds) {
        const filtered = shift.assignedEmployeeIds.filter((empId: string) => {
          const emp = employeeMap.get(empId);
          if (!emp) return false;

          // Remove if on leave (status check is simplified)
          if (emp.status !== 'Aktywny') {
            applied = true;
            logger.debug(`[Stage3] Removed ${empId} from shift (status=${emp.status})`);
            return false;
          }

          return true;
        });

        shift.assignedEmployeeIds = filtered;
      }
    });
  });

  return { schedule: updatedSchedule, applied };
}

/**
 * Main optimizer function
 * Called from Stage 3 of multi-stage flow
 *
 * @param draftSchedule - Schedule to optimize
 * @param employees - Employee list for optimization
 * @param employmentLimits - Hour limits by FTE
 * @param shiftDurations - Optional map of shift names to durations (hours)
 *                         Defaults to 8h per shift if not provided
 */
export async function optimizeSchedule(
  draftSchedule: Schedule,
  employees: Employee[],
  employmentLimits: Record<number, EmploymentLimit>,
  shiftDurations?: Record<string, number>
): Promise<OptimizeResult> {
  logger.debug('[Stage3] Starting schedule optimization');

  let schedule = JSON.parse(JSON.stringify(draftSchedule));
  const strategiesApplied: string[] = [];
  let changesCount = 0;

  // Strategy 1: Remove obvious conflicts
  const result1 = strategyRemoveConflicts(schedule, employees);
  if (result1.applied) {
    schedule = result1.schedule;
    strategiesApplied.push('Remove Unavailable Employees');
    changesCount++;
  }

  // Strategy 2: Balance under-staffed shifts
  const result2 = strategyBalanceHours(schedule, employees, employmentLimits);
  if (result2.applied) {
    schedule = result2.schedule;
    strategiesApplied.push('Balance Hours for Under-Limited Employees');
    changesCount++;
  }

  // TODO: Strategy 3: Swap shifts between employees
  // TODO: Strategy 4: Reassign from over-limit to under-limit

  logger.debug(`[Stage3] Optimization complete. Changes: ${changesCount}, Strategies: ${strategiesApplied.length}`);

  return {
    optimizedSchedule: schedule,
    changesCount,
    strategiesApplied,
    remainingIssues: [] // Would be populated after validation
  };
}
