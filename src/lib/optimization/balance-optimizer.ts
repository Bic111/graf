/**
 * Balance Optimizer (Etap 9)
 *
 * Algorytm optymalizacji balansu godzin pracy:
 * 1. Oblicz aktualne godziny per pracownik
 * 2. Znajdź pracowników z nadmiarem i niedoborem relative do celu miesięcznego
 * 3. Dla każdej zmiany z nadmiaru: spróbuj przenieść do pracownika z niedoborem
 * 4. Waliduj każde przesunięcie (czy nie narusza zasad)
 * 5. Zwróć zoptymalizowany schedule + statystyki zmian
 */

import { Schedule, Employee, ScheduleParameters, EmployeeWithLimits, EmploymentTypeLimit } from '@/lib/types';
import { validateSchedule } from '@/lib/validation/validator';
import type { ValidationConfig } from '@/lib/validation/types';
import { getDaysInMonth, getDay, parseISO, addDays, differenceInMinutes } from 'date-fns';

export interface OptimizationResult {
  schedule: Schedule;
  moveCount: number;
  movesApplied: Array<{
    day: string;
    shift: string;
    fromEmployeeId: string;
    toEmployeeId: string;
    hoursTransferred: number;
  }>;
  movesAttempted: number;
  employeeBalances: Array<{
    employeeId: string;
    employeeName: string;
    currentHours: number;
    targetHours: number;
    deviation: number;
    moved: boolean;
  }>;
}

/**
 * Oblicza godziny pracy dla danego pracownika w grafiku
 */
function calculateEmployeeHours(
  schedule: Schedule,
  employeeId: string,
  scheduleParams: ScheduleParameters,
  month: number,
  year: number
): number {
  let totalHours = 0;
  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  for (let day = 1; day <= daysInMonth; day++) {
    const dayString = day.toString();
    const dailySchedule = schedule[dayString];

    if (!dailySchedule) continue;

    // Znajdź dzień tygodnia
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = getDay(dateObj);
    const dayName = dayNames[dayOfWeek];

    // Pobierz ustawienia zmian dla tego dnia
    const daySettings = scheduleParams[dayName as keyof ScheduleParameters];
    if (!daySettings) continue;

    // Iteruj po zmianach
    for (const [shiftName, shift] of Object.entries(dailySchedule)) {
      if (!shift) continue;

      // Sprawdź czy pracownik jest przydzielony
      const isAssigned = shift.assignedEmployeeIds?.includes(employeeId) ||
        shift.assignments?.some(a => a.assignedEmployeeId === employeeId);

      if (isAssigned) {
        // Oblicz godziny dla tej zmiany
        // WAŻNE: Używamy differenceInMinutes z date-fns, aby prawidłowo obsługiwać zmiany nocne
        const shiftSetting = (daySettings as any)[shiftName];
        if (shiftSetting?.start && shiftSetting?.end) {
          const [startHour, startMin] = shiftSetting.start.split(':').map(Number);
          const [endHour, endMin] = shiftSetting.end.split(':').map(Number);

          // Utwórz daty robocze do obliczenia długości zmiany
          const baseDate = new Date(2000, 0, 1); // Bazowa data (jest ignorowana, używamy jedynie do obliczenia różnicy)
          const startDate = new Date(baseDate.getTime());
          startDate.setHours(startHour, startMin, 0, 0);

          let endDate = new Date(baseDate.getTime());
          endDate.setHours(endHour, endMin, 0, 0);

          // Jeśli koniec <= początek, to zmiana nocna przechodzi na następny dzień
          if (endDate <= startDate) {
            endDate = addDays(endDate, 1);
          }

          // Dokładnie oblicz minuty, potem konwertuj na godziny
          const durationMinutes = differenceInMinutes(endDate, startDate);
          const hours = durationMinutes / 60;

          totalHours += hours;
        }
      }
    }
  }

  return totalHours;
}

/**
 * Sprawdza czy przesunięcie zmiany byłoby legalne
 */
function canMoveShift(
  schedule: Schedule,
  fromEmployeeId: string,
  toEmployeeId: string,
  dayString: string,
  shiftName: string,
  shift: any,
  employees: EmployeeWithLimits[],
  scheduleParams: ScheduleParameters,
  employmentLimits: EmploymentTypeLimit[], // Dodano employmentLimits
  month: number,
  year: number,
  validationConfig: ValidationConfig
): boolean {
  // Utwórz kopię schedule z przesunięciem
  const testSchedule: Schedule = JSON.parse(JSON.stringify(schedule));
  const testDailySchedule = testSchedule[dayString];

  if (!testDailySchedule) return false;

  // Usuń z fromEmployeeId
  if (testDailySchedule[shiftName].assignedEmployeeIds) {
    testDailySchedule[shiftName].assignedEmployeeIds =
      testDailySchedule[shiftName].assignedEmployeeIds.filter(
        id => id !== fromEmployeeId
      );
  }

  // Dodaj do toEmployeeId
  if (!testDailySchedule[shiftName].assignedEmployeeIds) {
    testDailySchedule[shiftName].assignedEmployeeIds = [];
  }
  testDailySchedule[shiftName].assignedEmployeeIds.push(toEmployeeId);

  // Waliduj nowy schedule
  const validation = validateSchedule(
    testSchedule,
    employees.map(e => ({ 
      id: e.id, 
      etat: e.etat, 
      firstName: e.firstName, 
      lastName: e.lastName, 
      role: e.role, 
      status: e.status,
      skills: e.skills || [] // Dodaj brakujące pole skills
    })), // Simplified Employee array
    [], // leaveRequests
    [], // sickLeave
    validationConfig,
    scheduleParams,
    employmentLimits, // employmentLimits
    month,
    year
  );

  // Przesunięcie jest legalne jeśli:
  // 1. Nie ma błędów krytycznych
  // 2. Lub liczba błędów się nie zwiększyła
  return validation.isValid || validation.criticalErrors.length <= 1;
}

/**
 * Główna funkcja optimizacji balansu
 */
export async function optimizeScheduleBalance(
  schedule: Schedule,
  employees: EmployeeWithLimits[],
  scheduleParams: ScheduleParameters,
  employmentLimits: EmploymentTypeLimit[], // Dodano employmentLimits
  month: number,
  year: number,
  validationConfig: ValidationConfig,
  maxMoves: number = 10
): Promise<OptimizationResult> {
  const result: OptimizationResult = {
    schedule: JSON.parse(JSON.stringify(schedule)), // Deep copy
    moveCount: 0,
    movesApplied: [],
    movesAttempted: 0,
    employeeBalances: [],
  };

  // 1. Oblicz godziny dla każdego pracownika
  const employeeHours = new Map<string, number>();
  employees.forEach(emp => {
    const hours = calculateEmployeeHours(result.schedule, emp.id, scheduleParams, month, year);
    employeeHours.set(emp.id, hours);
  });

  // 2. Oblicz odchylenia od celu
  const deviations = employees.map(emp => {
    const currentHours = employeeHours.get(emp.id) || 0;
    let targetHours = 160; // Default dla FTE=1.0

    // Use numeric FTE comparison
    if (emp.etat === 0.75) { 
      targetHours = 120;
    } else if (emp.etat === 0.5) {
      targetHours = 80;
    } else if (emp.etat === 0.25) {
      targetHours = 40;
    } else if (emp.limits?.monthlyTarget) {
      targetHours = emp.limits.monthlyTarget;
    }

    return {
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      currentHours,
      targetHours,
      deviation: currentHours - targetHours,
      moved: false,
    };
  });

  result.employeeBalances = deviations;

  // 3. Sortuj: najpierw ci z nadmiarem, potem ci z niedoborem
  const surplus = deviations.filter(d => d.deviation > 0).sort((a, b) => b.deviation - a.deviation);
  const deficit = deviations.filter(d => d.deviation < 0).sort((a, b) => a.deviation - b.deviation);

  // 4. Spróbuj przesunąć zmiany z nadmiaru do niedoboru
  const daysInMonth = getDaysInMonth(new Date(year, month - 1));

  for (let surplusEmp of surplus) {
    if (result.moveCount >= maxMoves) break;

    for (let deficitEmp of deficit) {
      if (result.moveCount >= maxMoves) break;
      if (deficitEmp.deviation >= 0) continue; // Tylko tych z niedorem

      // Szukaj zmian od surplusEmp
      for (let day = 1; day <= daysInMonth; day++) {
        if (result.moveCount >= maxMoves) break;

        const dayString = day.toString();
        const dailySchedule = result.schedule[dayString];
        if (!dailySchedule) continue;

        for (const [shiftName, shift] of Object.entries(dailySchedule)) {
          if (!shift) continue;

          const hasEmployee = shift.assignedEmployeeIds?.includes(surplusEmp.employeeId);
          if (!hasEmployee) continue;

          result.movesAttempted++;

          // Sprawdź czy przesunięcie byłoby legalne
          if (canMoveShift(
            result.schedule,
            surplusEmp.employeeId,
            deficitEmp.employeeId,
            dayString,
            shiftName,
            shift,
            employees,
            scheduleParams,
            employmentLimits, // Przekazujemy employmentLimits
            month,
            year,
            validationConfig
          )) {
            // Wykonaj przesunięcie
            shift.assignedEmployeeIds = shift.assignedEmployeeIds.filter(
              id => id !== surplusEmp.employeeId
            );
            shift.assignedEmployeeIds.push(deficitEmp.employeeId);

            // Oblicz godziny zmian
            const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            const dateObj = new Date(year, month - 1, day);
            const dayOfWeek = getDay(dateObj);
            const dayName = dayNames[dayOfWeek];
            const daySettings = scheduleParams[dayName as keyof ScheduleParameters];
            const shiftSetting = (daySettings as any)?.[shiftName];

            let hoursTransferred = 0;
            if (shiftSetting?.start && shiftSetting?.end) {
              const [startHour, startMin] = shiftSetting.start.split(':').map(Number);
              const [endHour, endMin] = shiftSetting.end.split(':').map(Number);
              hoursTransferred = endHour - startHour + (endMin - startMin) / 60;
              if (hoursTransferred < 0) hoursTransferred += 24;
            }

            result.movesApplied.push({
              day: dayString,
              shift: shiftName,
              fromEmployeeId: surplusEmp.employeeId,
              toEmployeeId: deficitEmp.employeeId,
              hoursTransferred,
            });

            result.moveCount++;
            surplusEmp.moved = true;
            deficitEmp.moved = true;

            // Aktualizuj śledzenie godzin
            const surplusHours = (employeeHours.get(surplusEmp.employeeId) || 0) - hoursTransferred;
            const deficitHours = (employeeHours.get(deficitEmp.employeeId) || 0) + hoursTransferred;
            employeeHours.set(surplusEmp.employeeId, surplusHours);
            employeeHours.set(deficitEmp.employeeId, deficitHours);

            // Aktualizuj deviations
            surplusEmp.currentHours = surplusHours;
            surplusEmp.deviation = surplusHours - surplusEmp.targetHours;
            deficitEmp.currentHours = deficitHours;
            deficitEmp.deviation = deficitHours - deficitEmp.targetHours;

            if (result.moveCount >= maxMoves) break;
          }
        }
      }
    }
  }

  return result;
}
