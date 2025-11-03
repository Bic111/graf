

/**
 * @fileOverview Genkit Tools dla walidacji grafiku podczas generowania przez AI
 * 
 * Te narzędzia pozwalają AI na dynamiczne sprawdzanie poprawności grafiku
 * podczas jego generowania, co prowadzi do lepszej jakości wyników.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { Schedule, Employee, ScheduleParameters, EmploymentTypeLimit } from '@/lib/types';
import { validateSchedule } from '@/lib/validation/validator';
import { getShiftSettingForDay, getShiftEmployeeIds } from '@/lib/validation/validator';
import { logger } from '@/lib/logger';
import { convertEtatToNumber } from '@/lib/utils';
import { differenceInHours, getISOWeek, parseISO } from 'date-fns';

// ============================================================================
// TOOL 1: validateEmployeeLimits
// ============================================================================

/**
 * Sprawdza czy pracownik nie przekracza limitów godzinowych (daily, weekly, monthly)
 */
export const validateEmployeeLimitsTool = ai.defineTool(
  {
    name: 'validateEmployeeLimits',
    description: 'Sprawdza czy pracownik nie przekracza limitów godzinowych (daily, weekly, monthly)',
    inputSchema: z.object({
      employeeId: z.string().describe('ID pracownika do sprawdzenia'),
      schedule: z.any().describe('Aktualny (częściowy) grafik do sprawdzenia'),
      month: z.number().min(1).max(12).describe('Miesiąc (1-12)'),
      year: z.number().describe('Rok (YYYY)'),
      employees: z.array(z.any()).describe('Lista wszystkich pracowników'),
      scheduleParams: z.any().describe('Parametry zmian (ScheduleParameters)'),
      employmentLimits: z.array(z.any()).describe('Limity zatrudnienia (EmploymentTypeLimit[])'),
    }),
    outputSchema: z.object({
      isValid: z.boolean().describe('Czy wszystkie limity są przestrzegane'),
      violations: z.array(z.string()).describe('Lista naruszeń (jeśli są)'),
      currentHours: z.object({
        daily: z.record(z.number()).describe('Godziny dzienne { "1": 8, "2": 16, ... }'),
        weekly: z.record(z.number()).describe('Godziny tygodniowe { "45": 40, "46": 38, ... }'),
        monthly: z.number().describe('Łączne godziny miesięczne'),
      }),
      limits: z.object({
        dailyMax: z.number(),
        weeklyMax: z.number(),
        monthlyMax: z.number(),
      }),
    }),
  },
  async (input) => {
    try {
      const schedule = input.schedule as Schedule;
      const employee = (input.employees as Employee[]).find(e => e.id === input.employeeId);
      
      if (!employee) {
        return {
          isValid: false,
          violations: [`Pracownik ${input.employeeId} nie został znaleziony`],
          currentHours: { daily: {}, weekly: {}, monthly: 0 },
          limits: { dailyMax: 0, weeklyMax: 0, monthlyMax: 0 },
        };
      }

      const employmentLimits = input.employmentLimits as EmploymentTypeLimit[];
      const employeeLimit = employmentLimits.find(l => l.etat === convertEtatToNumber(employee.etat));

      if (!employeeLimit) {
        return {
          isValid: false,
          violations: [`Brak limitów dla etatu ${employee.etat}`],
          currentHours: { daily: {}, weekly: {}, monthly: 0 },
          limits: { dailyMax: 0, weeklyMax: 0, monthlyMax: 0 },
        };
      }

      const scheduleParams = input.scheduleParams as ScheduleParameters;
      const dailyHours: Record<string, number> = {};
      const weeklyHours: Record<string, number> = {};
      let monthlyTotal = 0;
      const violations: string[] = [];

      // Oblicz godziny dla pracownika
      for (const day in schedule) {
        const dayNum = parseInt(day, 10);
        if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;
        
        const shiftDate = new Date(input.year, input.month - 1, dayNum);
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
                const baseDate = new Date(2000, 0, 1);
                const startDate = new Date(baseDate.getTime());
                startDate.setHours(startHour, startMinute, 0, 0);
                const endDate = new Date(baseDate.getTime());
                endDate.setHours(endHour, endMinute, 0, 0);
                const diffMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
                hours = diffMinutes / 60;
                if (hours < 0) hours += 24;
              }
              dailyHours[day] = (dailyHours[day] || 0) + hours;
              weeklyHours[week] = (weeklyHours[week] || 0) + hours;
              monthlyTotal += hours;
            }
          }
        }

        // Sprawdź dzienny limit
        if (dailyHours[day] > employeeLimit.dailyMax) {
          violations.push(`Dzień ${day}: ${dailyHours[day].toFixed(1)}h > limit ${employeeLimit.dailyMax}h`);
        }
      }

      // Sprawdź tygodniowe limity
      for (const week in weeklyHours) {
        if (weeklyHours[week] > employeeLimit.weeklyMax) {
          violations.push(`Tydzień ${week}: ${weeklyHours[week].toFixed(1)}h > limit ${employeeLimit.weeklyMax}h`);
        }
      }

      // Sprawdź miesięczny limit
      if (monthlyTotal > employeeLimit.monthlyMax) {
        violations.push(`Miesiąc: ${monthlyTotal.toFixed(1)}h > limit ${employeeLimit.monthlyMax}h`);
      }

      return {
        isValid: violations.length === 0,
        violations,
        currentHours: {
          daily: dailyHours,
          weekly: weeklyHours,
          monthly: monthlyTotal,
        },
        limits: {
          dailyMax: employeeLimit.dailyMax,
          weeklyMax: employeeLimit.weeklyMax,
          monthlyMax: employeeLimit.monthlyMax,
        },
      };
    } catch (error) {
      logger.error('[Tool:validateEmployeeLimits] Błąd:', error);
      return {
        isValid: false,
        violations: [`Błąd walidacji: ${error instanceof Error ? error.message : 'Nieznany błąd'}`],
        currentHours: { daily: {}, weekly: {}, monthly: 0 },
        limits: { dailyMax: 0, weeklyMax: 0, monthlyMax: 0 },
      };
    }
  }
);

// ============================================================================
// TOOL 2: checkRestPeriod
// ============================================================================

/**
 * Sprawdza czy między dwiema zmianami jest wymagane minimum 11 godzin przerwy
 */
export const checkRestPeriodTool = ai.defineTool(
  {
    name: 'checkRestPeriod',
    description: 'Sprawdza czy jest zachowana wymagana liczba godzin odpoczynku między zmianami',
    inputSchema: z.object({
      employeeId: z.string().describe('ID pracownika'),
      previousShiftEnd: z.string().describe('Koniec poprzedniej zmiany (ISO datetime: "2025-10-15T14:00:00")'),
      nextShiftStart: z.string().describe('Początek następnej zmiany (ISO datetime: "2025-10-15T22:00:00")'),
      requiredHours: z.number().optional().default(11).describe('Wymagana liczba godzin przerwy (domyślnie 11)'),
    }),
    outputSchema: z.object({
      isValid: z.boolean().describe('Czy przerwa jest wystarczająca'),
      hoursBetween: z.number().describe('Rzeczywista liczba godzin między zmianami'),
      requiredHours: z.number().describe('Wymagana liczba godzin przerwy'),
      message: z.string().describe('Komunikat opisowy'),
    }),
  },
  async (input) => {
    try {
      const previousEnd = parseISO(input.previousShiftEnd);
      const nextStart = parseISO(input.nextShiftStart);
      const requiredHours = input.requiredHours || 11;

      if (isNaN(previousEnd.getTime()) || isNaN(nextStart.getTime())) {
        return {
          isValid: false,
          hoursBetween: 0,
          requiredHours,
          message: 'Nieprawidłowy format daty',
        };
      }

      // Oblicz różnicę w godzinach
      const hoursBetween = differenceInHours(nextStart, previousEnd);

      const isValid = hoursBetween >= requiredHours;

      return {
        isValid,
        hoursBetween,
        requiredHours,
        message: isValid
          ? `Przerwa ${hoursBetween.toFixed(1)}h jest wystarczająca (wymagane: ${requiredHours}h)`
          : `Przerwa ${hoursBetween.toFixed(1)}h jest zbyt krótka! Wymagane minimum: ${requiredHours}h. Różnica: ${(requiredHours - hoursBetween).toFixed(1)}h za mało.`,
      };
    } catch (error) {
      logger.error('[Tool:checkRestPeriod] Błąd:', error);
      return {
        isValid: false,
        hoursBetween: 0,
        requiredHours: input.requiredHours || 11,
        message: `Błąd: ${error instanceof Error ? error.message : 'Nieznany błąd'}`,
      };
    }
  }
);

// ============================================================================
// TOOL 3: calculateEmployeeHours
// ============================================================================

/**
 * Oblicza godziny pracy dla pracownika w grafiku
 */
export const calculateEmployeeHoursTool = ai.defineTool(
  {
    name: 'calculateEmployeeHours',
    description: 'Oblicza godziny pracy dla pracownika w grafiku',
    inputSchema: z.object({
      employeeId: z.string().describe('ID pracownika'),
      schedule: z.any().describe('Aktualny grafik'),
      shiftDurations: z.record(z.number()).describe('Czas trwania zmian { "morning": 8, "afternoon": 8, ... }'),
      month: z.number().min(1).max(12).describe('Miesiąc (1-12)'),
      year: z.number().describe('Rok (YYYY)'),
      scheduleParams: z.any().describe('Parametry zmian (ScheduleParameters)'),
    }),
    outputSchema: z.object({
      daily: z.record(z.number()).describe('Godziny dzienne { "1": 8, "2": 16, ... }'),
      weekly: z.array(z.number()).describe('Godziny tygodniowe [40, 38, 42, ...] - jedna wartość per tydzień'),
      monthly: z.number().describe('Łączne godziny miesięczne'),
    }),
  },
  async (input) => {
    try {
      const schedule = input.schedule as Schedule;
      const scheduleParams = input.scheduleParams as ScheduleParameters;
      const shiftDurations = input.shiftDurations as Record<string, number>;
      
      const dailyHours: Record<string, number> = {};
      const weeklyHoursMap: Record<number, number> = {};
      let monthlyTotal = 0;

      for (const day in schedule) {
        const dayNum = parseInt(day, 10);
        if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;
        
        const shiftDate = new Date(input.year, input.month - 1, dayNum);
        const week = getISOWeek(shiftDate);
        
        if (!weeklyHoursMap[week]) weeklyHoursMap[week] = 0;
        if (!dailyHours[day]) dailyHours[day] = 0;

        for (const shiftName in schedule[day]) {
          if (getShiftEmployeeIds(schedule[day][shiftName]).includes(input.employeeId)) {
            // Najpierw spróbuj użyć shiftDurations
            let hours: number | undefined = shiftDurations[shiftName];
            
            // Jeśli brak w shiftDurations, użyj scheduleParams
            if (hours === undefined) {
              const setting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);
              if (setting) {
                hours = setting.hours;
                if (hours === undefined && setting.start && setting.end) {
                  const [startHour, startMinute] = setting.start.split(':').map(Number);
                  const [endHour, endMinute] = setting.end.split(':').map(Number);
                  const baseDate = new Date(2000, 0, 1);
                  const startDate = new Date(baseDate.getTime());
                  startDate.setHours(startHour, startMinute, 0, 0);
                  const endDate = new Date(baseDate.getTime());
                  endDate.setHours(endHour, endMinute, 0, 0);
                  const diffMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
                  hours = diffMinutes / 60;
                  if (hours < 0) hours += 24;
                }
              }
            }

            if (hours !== undefined && hours > 0) {
              dailyHours[day] = (dailyHours[day] || 0) + hours;
              weeklyHoursMap[week] = (weeklyHoursMap[week] || 0) + hours;
              monthlyTotal += hours;
            }
          }
        }
      }

      // Konwertuj weeklyHoursMap do tablicy (posortowanej po tygodniu)
      const weeklyHoursArray = Object.keys(weeklyHoursMap)
        .map(Number)
        .sort((a, b) => a - b)
        .map(week => weeklyHoursMap[week]);

      return {
        daily: dailyHours,
        weekly: weeklyHoursArray,
        monthly: monthlyTotal,
      };
    } catch (error) {
      logger.error('[Tool:calculateEmployeeHours] Błąd:', error);
      return {
        daily: {},
        weekly: [],
        monthly: 0,
      };
    }
  }
);

// ============================================================================
// Helper functions do tworzenia Tools z kontekstem (dla użycia w flows)
// ============================================================================

/**
 * Tworzy validateEmployeeLimitsTool z wstrzykniętym kontekstem
 * Użyj tej funkcji w flow aby przekazać kontekst (employees, scheduleParams, employmentLimits)
 */
export function createValidateEmployeeLimitsToolWithContext(
  employees: Employee[],
  scheduleParams: any,
  employmentLimits: Array<{ etat: number; dailyMax: number; weeklyMax: number; monthlyMax: number }>
) {
  return ai.defineTool(
    {
      name: 'validateEmployeeLimits',
      description: 'Sprawdza czy pracownik nie przekracza limitów godzinowych (daily, weekly, monthly)',
      inputSchema: z.object({
        employeeId: z.string().describe('ID pracownika do sprawdzenia'),
        schedule: z.any().describe('Aktualny (częściowy) grafik do sprawdzenia'),
        month: z.number().min(1).max(12).describe('Miesiąc (1-12)'),
        year: z.number().describe('Rok (YYYY)'),
      }),
      outputSchema: (validateEmployeeLimitsTool as any).outputSchema,
    },
    async (input) => {
      // Wywołaj walidację z wstrzykniętym kontekstem
      const schedule = input.schedule as Schedule;
      const employee = employees.find(e => e.id === input.employeeId);
      
      if (!employee) {
        return {
          isValid: false,
          violations: [`Pracownik ${input.employeeId} nie został znaleziony`],
          currentHours: { daily: {}, weekly: {}, monthly: 0 },
          limits: { dailyMax: 0, weeklyMax: 0, monthlyMax: 0 },
        };
      }

      const employeeLimit = employmentLimits.find(l => l.etat === convertEtatToNumber(employee.etat));

      if (!employeeLimit) {
        return {
          isValid: false,
          violations: [`Brak limitów dla etatu ${employee.etat}`],
          currentHours: { daily: {}, weekly: {}, monthly: 0 },
          limits: { dailyMax: 0, weeklyMax: 0, monthlyMax: 0 },
        };
      }

      const dailyHours: Record<string, number> = {};
      const weeklyHours: Record<string, number> = {};
      let monthlyTotal = 0;
      const violations: string[] = [];

      // Oblicz godziny (kopiuj logikę z validateEmployeeLimitsTool)
      for (const day in schedule) {
        const dayNum = parseInt(day, 10);
        if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;
        
        const shiftDate = new Date(input.year, input.month - 1, dayNum);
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
                const baseDate = new Date(2000, 0, 1);
                const startDate = new Date(baseDate.getTime());
                startDate.setHours(startHour, startMinute, 0, 0);
                const endDate = new Date(baseDate.getTime());
                endDate.setHours(endHour, endMinute, 0, 0);
                const diffMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
                hours = diffMinutes / 60;
                if (hours < 0) hours += 24;
              }
              dailyHours[day] = (dailyHours[day] || 0) + hours;
              weeklyHours[week] = (weeklyHours[week] || 0) + hours;
              monthlyTotal += hours;
            }
          }
        }

        if (dailyHours[day] > employeeLimit.dailyMax) {
          violations.push(`Dzień ${day}: ${dailyHours[day].toFixed(1)}h > limit ${employeeLimit.dailyMax}h`);
        }
      }

      for (const week in weeklyHours) {
        if (weeklyHours[week] > employeeLimit.weeklyMax) {
          violations.push(`Tydzień ${week}: ${weeklyHours[week].toFixed(1)}h > limit ${employeeLimit.weeklyMax}h`);
        }
      }

      if (monthlyTotal > employeeLimit.monthlyMax) {
        violations.push(`Miesiąc: ${monthlyTotal.toFixed(1)}h > limit ${employeeLimit.monthlyMax}h`);
      }

      return {
        isValid: violations.length === 0,
        violations,
        currentHours: {
          daily: dailyHours,
          weekly: weeklyHours,
          monthly: monthlyTotal,
        },
        limits: {
          dailyMax: employeeLimit.dailyMax,
          weeklyMax: employeeLimit.weeklyMax,
          monthlyMax: employeeLimit.monthlyMax,
        },
      };
    }
  );
}

/**
 * Tworzy calculateEmployeeHoursTool z wstrzykniętym kontekstem
 * Użyj tej funkcji w flow aby przekazać kontekst (shiftDurations, scheduleParams)
 */
export function createCalculateEmployeeHoursToolWithContext(
  shiftDurations: Record<string, number>,
  scheduleParams: any
) {
  return ai.defineTool(
    {
      name: 'calculateEmployeeHours',
      description: 'Oblicza godziny pracy dla pracownika w grafiku',
      inputSchema: z.object({
        employeeId: z.string().describe('ID pracownika'),
        schedule: z.any().describe('Aktualny grafik'),
        month: z.number().min(1).max(12).describe('Miesiąc (1-12)'),
        year: z.number().describe('Rok (YYYY)'),
      }),
      outputSchema: (calculateEmployeeHoursTool as any).outputSchema,
    },
    async (input) => {
      // Wywołaj obliczenia z wstrzykniętym kontekstem
      const schedule = input.schedule as Schedule;
      const dailyHours: Record<string, number> = {};
      const weeklyHoursMap: Record<number, number> = {};
      let monthlyTotal = 0;

      for (const day in schedule) {
        const dayNum = parseInt(day, 10);
        if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;
        
        const shiftDate = new Date(input.year, input.month - 1, dayNum);
        const week = getISOWeek(shiftDate);
        
        if (!weeklyHoursMap[week]) weeklyHoursMap[week] = 0;
        if (!dailyHours[day]) dailyHours[day] = 0;

        for (const shiftName in schedule[day]) {
          if (getShiftEmployeeIds(schedule[day][shiftName]).includes(input.employeeId)) {
            let hours: number | undefined = shiftDurations[shiftName];
            
            if (hours === undefined) {
              const setting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);
              if (setting) {
                hours = setting.hours;
                if (hours === undefined && setting.start && setting.end) {
                  const [startHour, startMinute] = setting.start.split(':').map(Number);
                  const [endHour, endMinute] = setting.end.split(':').map(Number);
                  const baseDate = new Date(2000, 0, 1);
                  const startDate = new Date(baseDate.getTime());
                  startDate.setHours(startHour, startMinute, 0, 0);
                  const endDate = new Date(baseDate.getTime());
                  endDate.setHours(endHour, endMinute, 0, 0);
                  const diffMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
                  hours = diffMinutes / 60;
                  if (hours < 0) hours += 24;
                }
              }
            }

            if (hours !== undefined && hours > 0) {
              dailyHours[day] = (dailyHours[day] || 0) + hours;
              weeklyHoursMap[week] = (weeklyHoursMap[week] || 0) + hours;
              monthlyTotal += hours;
            }
          }
        }
      }

      const weeklyHoursArray = Object.keys(weeklyHoursMap)
        .map(Number)
        .sort((a, b) => a - b)
        .map(week => weeklyHoursMap[week]);

      return {
        daily: dailyHours,
        weekly: weeklyHoursArray,
        monthly: monthlyTotal,
      };
    }
  );
}

