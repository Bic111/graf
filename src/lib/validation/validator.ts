import { logger } from '@/lib/logger'
import {
  Employee,
  EmploymentTypeLimit,
  LeaveRequest,
  Schedule,
  ScheduleParameters,
  ShiftSetting,
  SickLeave,
} from '../types';
import { ValidationConfig, ValidationResult, ValidationRule } from './types';
import { convertEtatToNumber } from '../utils';
import { isWithinInterval, parseISO, startOfDay, differenceInHours, getDay, addDays, getISOWeek, differenceInMinutes } from 'date-fns';

// Helper to convert various date formats to a Date object
function parseDate(date: any): Date | null {
  if (!date) return null;
  if (date instanceof Date) return date;
  if (typeof date === 'object' && date.seconds) {
    return new Date(date.seconds * 1000);
  }
  if (typeof date === 'string') {
    return parseISO(date);
  }
  return null;
}

// Helper to get the correct shift settings for a given day of the week
// Obsługuje zarówno nową strukturę z rows, jak i starą strukturę
export function getShiftSettingForDay(date: Date, shiftName: string, params: ScheduleParameters): ShiftSetting | undefined {
  const dayOfWeek = getDay(date); // Sunday = 0, Monday = 1, ...
  const dayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][dayOfWeek] as keyof ScheduleParameters;
  const daySettings = params[dayName];

  if (!daySettings || typeof daySettings !== 'object') return undefined;

  // Nowa struktura z rows
  if ((daySettings as any).rows && Array.isArray((daySettings as any).rows)) {
    const rows = (daySettings as any).rows;
    // Szukaj w wierszach - zwróć pierwszy znaleziony shift
    for (const row of rows) {
      if (row[shiftName]) {
        return row[shiftName];
      }
    }
    return undefined;
  }

  // Stara struktura - bezpośredni dostęp
  if (shiftName in daySettings) {
    return (daySettings as any)[shiftName];
  }

  return undefined;
}

// Helper: pobiera listę pracowników przypisanych do zmiany (obsługuje assignments i legacy assignedEmployeeIds)
export function getShiftEmployeeIds(shift: any): string[] {
  if (!shift) return [];
  if (Array.isArray(shift.assignedEmployeeIds)) return shift.assignedEmployeeIds;
  if (Array.isArray(shift.assignments)) {
    return (shift.assignments as any[])
      .map(a => a?.assignedEmployeeId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
  }
  return [];
}

/**
 * Główna funkcja walidacji grafiku.
 * 
 * Zmiany do zaimplementowania:
 * 1. Sygnatura funkcji została już zaktualizowana, aby przyjmować employmentLimits jako parametr
 * 2. Upewnij się, że wszystkie wywołania tej funkcji przekazują employmentLimits
 * 3. Sprawdź, czy wszystkie funkcje pomocnicze również otrzymują employmentLimits, jeśli tego potrzebują
 * 
 * @param schedule - Grafik do walidacji
 * @param employees - Lista pracowników
 * @param leaveRequests - Lista wniosków urlopowych
 * @param sickLeave - Lista zwolnień lekarskich
 * @param config - Konfiguracja walidacji (ValidationConfig)
 * @param scheduleParams - Parametry zmian
 * @param employmentLimits - Limity zatrudnienia (EmploymentTypeLimit[])
 * @param month - Miesiąc (1-12)
 * @param year - Rok
 * @returns ValidationResult - Wynik walidacji
 */
export function validateSchedule(
  schedule: Schedule,
  employees: Employee[],
  leaveRequests: LeaveRequest[],
  sickLeave: SickLeave[],
  config: ValidationConfig,
  scheduleParams: ScheduleParameters,
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number
): ValidationResult {
  const leaveConflictErrors = detectLeaveConflicts(schedule, leaveRequests, sickLeave, month, year);
  const restPeriodErrors = checkRestPeriods(schedule, employees, scheduleParams, config, month, year);
  const hourErrors = calculateHours(schedule, employees, scheduleParams, config, employmentLimits, month, year);
  const sundayErrors = checkSundayWork(schedule, config, month, year);
  const holidayErrors = checkHolidayWork(schedule, config, month, year);
  const nightShiftErrors = checkNightShiftRule(schedule, employees, scheduleParams, month, year);

  const allErrors = [...leaveConflictErrors, ...restPeriodErrors, ...hourErrors, ...sundayErrors, ...holidayErrors, ...nightShiftErrors];
  const criticalErrors = allErrors.filter(e => e.severity === 'critical');
  const warnings = allErrors.filter(e => e.severity === 'warning');

  const result: ValidationResult = {
    isValid: criticalErrors.length === 0,
    criticalErrors,
    warnings,
    compliantCount: 0, // TODO
    totalChecks: 0, // TODO
  };

  return result;
}

/**
 * Wykrywa konflikty między zaplanowanymi zmianami a urlopami/zwolnieniami lekarskimi.
 * 
 * Ta funkcja nie wymaga zmian dotyczących employmentLimits.
 */
function detectLeaveConflicts(
  schedule: Schedule,
  leaveRequests: LeaveRequest[],
  sickLeave: SickLeave[],
  month: number,
  year: number
): ValidationRule[] {
  const errors: ValidationRule[] = [];
  const absences = [...leaveRequests, ...sickLeave]
    .filter(a => a.status === 'approved')
    .map(a => ({
      ...a,
      startDate: parseDate(a.startDate),
      endDate: parseDate(a.endDate),
    }));

  for (const day in schedule) {
    const dayNum = parseInt(day, 10);
    if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
  logger.warn(`Invalid day in schedule: ${day}`);
      continue;
    }
    const daySchedule = schedule[day];
    const shiftDate = new Date(year, month - 1, dayNum);

    for (const shiftName in daySchedule) {
      const shift = daySchedule[shiftName];
      for (const employeeId of getShiftEmployeeIds(shift)) {
        const employeeAbsences = absences.filter(a => a.employeeId === employeeId);

        for (const absence of employeeAbsences) {
          if (absence.startDate && absence.endDate) {
            // Include the entire end day in the interval check
            const absenceEnd = new Date(absence.endDate);
            absenceEnd.setHours(23, 59, 59, 999);
            if (isWithinInterval(shiftDate, { start: startOfDay(absence.startDate), end: absenceEnd })) {
              errors.push({
                id: `leave-conflict-${employeeId}-${day}`,
                type: 'leave_conflict',
                severity: 'critical',
                employeeId,
                date: shiftDate,
                description: `Pracownik ma zaplanowaną zmianę w dniu, w którym ma zatwierdzony urlop lub zwolnienie.`,
              });
            }
          }
        }
      }
    }
  }
  return errors;
}

/**
 * Sprawdza przestrzeganie wymaganego odpoczynku między zmianami.
 * 
 * Ta funkcja nie wymaga zmian dotyczących employmentLimits.
 */
function checkRestPeriods(
  schedule: Schedule,
  employees: Employee[],
  scheduleParams: ScheduleParameters,
  config: ValidationConfig,
  month: number,
  year: number
): ValidationRule[] {
  const errors: ValidationRule[] = [];

  for (const employee of employees) {
    const employeeShifts: { start: Date; end: Date; date: Date }[] = [];

    // Collect all shifts for the employee
    for (const day in schedule) {
      const dayNum = parseInt(day, 10);
      if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
        continue;
      }
      const shiftDate = new Date(year, month - 1, dayNum);
      for (const shiftName in schedule[day]) {
        if (getShiftEmployeeIds(schedule[day][shiftName]).includes(employee.id)) {
          const setting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);
          if (setting) {
            const [startHour, startMinute] = setting.start.split(':').map(Number);
            const [endHour, endMinute] = setting.end.split(':').map(Number);
            
            const startDate = new Date(year, month - 1, parseInt(day), startHour, startMinute);
            let endDate = new Date(year, month - 1, parseInt(day), endHour, endMinute);

            if (endDate <= startDate) {
              endDate = addDays(endDate, 1);
            }

            employeeShifts.push({ start: startDate, end: endDate, date: shiftDate });
          }
        }
      }
    }

    // Sort shifts chronologically
    employeeShifts.sort((a, b) => a.start.getTime() - b.start.getTime());

    // Check rest period between consecutive shifts
    for (let i = 0; i < employeeShifts.length - 1; i++) {
      const shift1 = employeeShifts[i];
      const shift2 = employeeShifts[i + 1];
      const restHours = differenceInHours(shift2.start, shift1.end);

      if (restHours < config.restBetweenShifts) {
        errors.push({
          id: `rest-period-${employee.id}-${shift2.date.toISOString().split('T')[0]}`,
          type: 'rest_period',
          severity: 'critical',
          employeeId: employee.id,
          date: shift2.date,
          description: `Niewystarczający odpoczynek między zmianami. Wykryto ${restHours.toFixed(1)}h przerwy, wymagane jest ${config.restBetweenShifts}h.`,
          details: { required: config.restBetweenShifts, actual: restHours },
        });
      }
    }
  }

  return errors;
}

/**
 * Oblicza i sprawdza limity godzin pracy dla każdego pracownika.
 * 
 * Zmiany do zaimplementowania:
 * 1. Funkcja została już zaktualizowana, aby przyjmować employmentLimits jako parametr
 * 2. Upewnij się, że wywołania tej funkcji przekazują employmentLimits
 * 3. Sprawdź, czy logika pobierania limitów dla pracownika jest poprawna
 * 
 * @param schedule - Grafik do walidacji
 * @param employees - Lista pracowników
 * @param scheduleParams - Parametry zmian
 * @param config - Konfiguracja walidacji (ValidationConfig)
 * @param employmentLimits - Limity zatrudnienia (EmploymentTypeLimit[])
 * @param month - Miesiąc (1-12)
 * @param year - Rok
 * @returns ValidationRule[] - Lista błędów walidacji
 */
function calculateHours(
  schedule: Schedule,
  employees: Employee[],
  scheduleParams: ScheduleParameters,
  config: ValidationConfig,
  employmentLimits: EmploymentTypeLimit[], // NOWY PARAMETR
  month: number,
  year: number
): ValidationRule[] {
  const errors: ValidationRule[] = [];

  for (const employee of employees) {
    // Znajdź odpowiedni limit dla pracownika na podstawie etatu
    const employeeLimit = employmentLimits.find(l => l.etat === convertEtatToNumber(employee.etat));

    if (!employeeLimit) {
      logger.warn(`Brak limitów dla etatu ${employee.etat} dla pracownika ${employee.id}`);
      continue; // Pomiń walidację jeśli brak limitów
    }

    const dailyHours: { [day: string]: number } = {};
    const weeklyHours: { [week: number]: number } = {};
    let monthlyTotal = 0;

    for (const day in schedule) {
      const dayNum = parseInt(day, 10);
      if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
        continue;
      }
      const shiftDate = new Date(year, month - 1, dayNum);
      const week = getISOWeek(shiftDate);
      if (!weeklyHours[week]) weeklyHours[week] = 0;
      if (!dailyHours[day]) dailyHours[day] = 0;

      for (const shiftName in schedule[day]) {
        if (getShiftEmployeeIds(schedule[day][shiftName]).includes(employee.id)) {
          const setting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);
          if (setting) {
            let hours = setting.hours;
            if (hours === undefined) {
                const [startHour, startMinute] = setting.start.split(':').map(Number);
                const [endHour, endMinute] = setting.end.split(':').map(Number);
                const baseDate = new Date(2000, 0, 1); // Use a valid base date
                const startDate = new Date(baseDate.getTime());
                startDate.setHours(startHour, startMinute, 0, 0);
                const endDate = new Date(baseDate.getTime());
                endDate.setHours(endHour, endMinute, 0, 0);
                hours = differenceInMinutes(endDate, startDate) / 60;
                if (hours < 0) hours += 24;
            }
            dailyHours[day] += hours;
            weeklyHours[week] += hours;
            monthlyTotal += hours;
          }
        }
      }
      if (dailyHours[day] > employeeLimit.dailyMax) {
        errors.push({
          id: `daily-hours-${employee.id}-${day}`,
          type: 'hours_exceeded',
          severity: 'critical', // P0.2: Changed from 'warning' - hours limits are HARD caps!
          employeeId: employee.id,
          date: shiftDate,
          description: `Przekroczono dzienny limit godzin. Zarejestrowano ${dailyHours[day].toFixed(1)}h, limit to ${employeeLimit.dailyMax}h (etat ${employee.etat}).`,
        });
      }
    }

    for (const week in weeklyHours) {
      if (weeklyHours[week] > employeeLimit.weeklyMax) {
        const date = new Date(year, month - 1, 1);
        errors.push({
          id: `weekly-hours-${employee.id}-${week}`,
          type: 'hours_exceeded',
          severity: 'critical', // P0.2: Changed from 'warning' - hours limits are HARD caps!
          employeeId: employee.id,
          date,
          description: `Przekroczono tygodniowy limit godzin w tygodniu ${week}. Zarejestrowano ${weeklyHours[week].toFixed(1)}h, limit to ${employeeLimit.weeklyMax}h (etat ${employee.etat}).`,
        });
      }
    }

    if (monthlyTotal > employeeLimit.monthlyMax) {
      const date = new Date(year, month - 1, 1);
      errors.push({
        id: `monthly-hours-${employee.id}`,
        type: 'hours_exceeded',
        severity: 'critical', // P0.2: Changed from 'warning' - monthlyMax is ABSOLUTE HARD LIMIT!
        employeeId: employee.id,
        date,
        description: `Przekroczono miesięczny limit godzin. Zarejestrowano ${monthlyTotal.toFixed(1)}h, limit to ${employeeLimit.monthlyMax}h (etat ${employee.etat}).`,
      });
    }
  }

  return errors;
}

/**
 * Sprawdza przypisania w niedziele.
 * 
 * Ta funkcja nie wymaga zmian dotyczących employmentLimits.
 */
function checkSundayWork(
  schedule: Schedule,
  config: ValidationConfig,
  month: number,
  year: number
): ValidationRule[] {
  if (!config.enableSundayWorkChecks) {
    return [];
  }

  const errors: ValidationRule[] = [];

  for (const day in schedule) {
    const dayNum = parseInt(day, 10);
    if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
      continue;
    }
    const shiftDate = new Date(year, month - 1, dayNum);
    if (getDay(shiftDate) === 0) { // It's a Sunday
      for (const shiftName in schedule[day]) {
        const shift = schedule[day][shiftName];
        for (const employeeId of getShiftEmployeeIds(shift)) {
            errors.push({
              id: `sunday-work-${employeeId}-${day}`,
                type: 'sunday_work',
                severity: 'warning',
                employeeId,
                date: shiftDate,
                description: `Pracownik ma zaplanowaną zmianę w niedzielę.`,
            });
        }
      }
    }
  }

  return errors;
}

/**
 * Sprawdza przypisania w dni świąteczne.
 * 
 * Ta funkcja nie wymaga zmian dotyczących employmentLimits.
 */
function checkHolidayWork(
  schedule: Schedule,
  config: ValidationConfig,
  month: number,
  year: number
): ValidationRule[] {
  if (!config.enableHolidayWorkChecks || !config.holidays || config.holidays.length === 0) {
    return [];
  }

  const holidaySet = new Set<string>(config.holidays.map(h => h.date));
  const policyMap = new Map<string, string>();
  config.holidays.forEach(h => policyMap.set(h.date, h.workPolicy || 'closed'));

  const pad = (n: number) => n.toString().padStart(2, '0');
  const toIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

  const errors: ValidationRule[] = [];

  for (const day in schedule) {
    const dayNum = parseInt(day, 10);
    if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;
    const iso = toIso(year, month, dayNum);
    if (!holidaySet.has(iso)) continue;

    const policy = policyMap.get(iso) || 'closed';
    if (policy === 'open') continue; // dozwolone

    const shiftDate = new Date(year, month - 1, dayNum);
    for (const shiftName in schedule[day]) {
      const shift = schedule[day][shiftName];
        for (const employeeId of getShiftEmployeeIds(shift)) {
            errors.push({
              id: `holiday-work-${employeeId}-${iso}`,
              type: 'holiday_work',
          severity: policy === 'reduced' ? 'warning' : 'warning',
          employeeId,
          date: shiftDate,
          description: policy === 'reduced'
            ? `Praca w święto (${iso}) z polityką 'reduced' — sprawdź wymiar.`
            : `Praca w święto (${iso}) — rozważ oznaczenie dnia jako otwarty lub usuń przydział.`,
          details: { policy },
        });
      }
    }
  }

  return errors;
}

/**
 * Sprawdza zasadę nocnych zmian:
 * Jeśli zmiana kończy się między 00:00 a 06:00, następny dzień (X+1) musi być wolny.
 * Pracownik może wrócić do pracy dopiero dnia X+2.
 *
 * Przykład: Niedziela 23:00 – Poniedziałek 02:00
 * → Poniedziałek musi być wolny
 * → Najwcześniej można pracować we wtorek
 * 
 * Ta funkcja nie wymaga zmian dotyczących employmentLimits.
 */
function checkNightShiftRule(
  schedule: Schedule,
  employees: Employee[],
  scheduleParams: ScheduleParameters,
  month: number,
  year: number
): ValidationRule[] {
  const errors: ValidationRule[] = [];

  for (const employee of employees) {
    // Zbierz wszystkie zmiany pracownika
    const employeeShifts: { day: number; shiftName: string; start: Date; end: Date }[] = [];

    for (const day in schedule) {
      const dayNum = parseInt(day, 10);
      if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;

      const shiftDate = new Date(year, month - 1, dayNum);
      for (const shiftName in schedule[day]) {
        if (getShiftEmployeeIds(schedule[day][shiftName]).includes(employee.id)) {
          const setting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);
          if (setting) {
            const [startHour, startMinute] = setting.start.split(':').map(Number);
            const [endHour, endMinute] = setting.end.split(':').map(Number);

            const startDate = new Date(year, month - 1, dayNum, startHour, startMinute);
            let endDate = new Date(year, month - 1, dayNum, endHour, endMinute);

            // Jeśli koniec <= początek, to zmiana nocna (przechodzi na następny dzień)
            if (endDate <= startDate) {
              endDate = addDays(endDate, 1);
            }

            employeeShifts.push({ day: dayNum, shiftName, start: startDate, end: endDate });
          }
        }
      }
    }

    // Sprawdź każdą zmianę — jeśli kończy się 00:00–06:00, następny dzień musi być wolny
    for (const shift of employeeShifts) {
      const endHour = shift.end.getHours();
      const endDay = shift.end.getDate();

      logger.debug(`Employee ${employee.id}, Shift on day ${shift.day} (${shift.start.toISOString()} - ${shift.end.toISOString()}). End hour: ${endHour}, End day: ${endDay}`);
      // Sprawdzenie: czy zmiana kończy się między 00:00 a 06:00?
      // (czyli przesunęliśmy ją na +1 dzień, a kończy się przed godziną 06:00)
      if (shift.end > shift.start && endDay > shift.day && endHour < 6) {
        // To jest nocna zmiana! Sprawdź czy następny dzień (endDay) jest wolny
        const nextDay = endDay + 1;
        const daysInCurrentMonth = new Date(year, month, 0).getDate(); // Get actual days in current month
        // Fix: month is 1-based, so new Date(year, month, 0) is correct for last day of current month
        // Alternatively, for clarity:
        // const daysInCurrentMonth = new Date(year, month - 1 + 1, 0).getDate();

        // Jeśli następny dzień > liczba dni w miesiącu, możemy go pominąć
        // (bo dotyczy następnego miesiąca)
        if (nextDay <= daysInCurrentMonth) { // Use actual days in month
          const nextDayHasShift = schedule[nextDay.toString()] &&
            Object.values(schedule[nextDay.toString()]).some(s =>
              getShiftEmployeeIds(s).includes(employee.id)
            );

          if (nextDayHasShift) {
            const nextDayDate = new Date(year, month - 1, nextDay);
            errors.push({
              id: `night-shift-${employee.id}-${nextDay}`,
              type: 'night_shift_violation',
              severity: 'critical',
              employeeId: employee.id,
              date: nextDayDate,
              description: `Naruszenie zasady nocnych zmian: Zmiana kończy się o godzinie ${shift.end.getHours().toString().padStart(2, '0')}:${shift.end.getMinutes().toString().padStart(2, '0')} (między 00:00-06:00), ale pracownik ma przydzielony dzień ${nextDay}. Dzień musi być wolny.`,
              details: { endTime: `${shift.end.getHours()}:${shift.end.getMinutes().toString().padStart(2, '0')}`, expectedRestDay: nextDay },
            });
          }
        }
      }
    }
  }

  return errors;
}
