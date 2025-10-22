'use server';

import { generateSchedule } from "@/ai/flows/ai-schedule-generation";
import { aiOptimizationSuggestions } from "@/ai/flows/ai-optimization-suggestions";
import { runScheduleWorkflowChain } from "@/lib/workflows/schedule-workflow-chain";
import { buildAIInputV2, convertAIOutputV2ToSchedule } from "@/lib/ai-input-builder";
import { ScheduleParameters, Employee, LeaveRequest, Schedule, SickLeave, DailyShiftSettings, ShiftRow, ShiftSetting, EmploymentTypeLimit, EmployeeWithLimits, AIObjectives, DailySchedule, AIInputV2 } from "./types";
import { format, isValid, getDaysInMonth } from "date-fns";
import type { ValidationConfig } from "@/lib/validation/types";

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
      {
        id: `supervisor-${Date.now()}`,
        type: 'supervisor',
        morning: { start: '00:00', end: '00:00', count: 0 },
        middle: { start: '00:00', end: '00:00', count: 0 },
        afternoon: { start: '00:00', end: '00:00', count: 0 },
      },
    ],
  };
}

function convertNewToOldParams(newParams: ScheduleParameters) {
    const shiftTimes: { [key: string]: { start: string; end: string } } = {};
    const employeeCounts: { [day: string]: { [shift: string]: number | number[] } } = {};
    const shiftRowsByDay: { [day: string]: ShiftRow[] } = {};

    const shifts = ['morning', 'middle', 'afternoon'];

    const days = Object.keys(newParams).filter(key => key !== 'id') as Array<keyof Omit<ScheduleParameters, 'id'>>;

    // Przetwórz każdy dzień
    days.forEach(day => {
        if (!newParams[day]) return;

        const dailySettings = newParams[day];

        // Obsługuj nowy format (z rows)
        if (dailySettings.rows && Array.isArray(dailySettings.rows)) {
            shiftRowsByDay[day] = dailySettings.rows;

            // Dla każdej zmiany, zsumuj counts ze wszystkich wierszy
            employeeCounts[day] = {};
            shifts.forEach(shift => {
                const counts = dailySettings.rows!.map(row => row[shift as keyof ShiftRow] as ShiftSetting).map(s => s.count);
                employeeCounts[day][shift] = counts;

                // Pobierz godziny z pierwszego wiersza (domyślnie)
                if (shiftTimes[shift] === undefined) {
                    const firstShift = dailySettings.rows![0]?.[shift as keyof ShiftRow] as ShiftSetting;
                    if (firstShift) {
                        shiftTimes[shift] = {
                            start: firstShift.start,
                            end: firstShift.end,
                        };
                    }
                }
            });
        }
        // Fallback dla starego formatu (backward compatibility)
        else if (dailySettings.morning && dailySettings.middle && dailySettings.afternoon) {
            employeeCounts[day] = {
                morning: dailySettings.morning.count,
                middle: dailySettings.middle.count,
                afternoon: dailySettings.afternoon.count,
            };

            shifts.forEach(shift => {
                if (shiftTimes[shift] === undefined) {
                    const shiftSetting = dailySettings[shift as keyof DailyShiftSettings] as ShiftSetting;
                    if (shiftSetting) {
                        shiftTimes[shift] = {
                            start: shiftSetting.start,
                            end: shiftSetting.end,
                        };
                    }
                }
            });
        }
    });

    return { shiftTimes, employeeCounts, shiftRowsByDay };
}

const formatLeaveDates = (leave: (LeaveRequest | SickLeave)[]) => {
    if (!leave) return [];
    return leave.map(l => {
        let startDate, endDate;

        // Handle Firebase Timestamp, string, or Date object
        if (l.startDate && typeof (l.startDate as any).toDate === 'function') {
            startDate = (l.startDate as any).toDate();
        } else if (l.startDate) {
            startDate = new Date(l.startDate as any);
        } else {
             console.warn(`Invalid start date type for leave ${l.id}:`, typeof l.startDate);
             return null;
        }

        if (l.endDate && typeof (l.endDate as any).toDate === 'function') {
            endDate = (l.endDate as any).toDate();
        } else if (l.endDate) {
            endDate = new Date(l.endDate as any);
        } else {
             console.warn(`Invalid end date type for leave ${l.id}:`, typeof l.endDate);
             return null;
        }

        if (!isValid(startDate) || !isValid(endDate)) {
            console.warn(`Invalid leave dates for employee ${l.employeeId}:`, l.startDate, l.endDate);
            return null;
        }

        return {
            employeeId: l.employeeId,
            start: format(startDate, 'yyyy-MM-dd'),
            end: format(endDate, 'yyyy-MM-dd'),
        }
    }).filter((item): item is { employeeId: string; start: string; end: string; } => item !== null);
}

/**
 * Mapuje limity etatu na pracowników, dopasowując po polu `etat`.
 * Konwertuje etat pracownika ('Pełen' → 1, '0,75' → 0.75) i znajduje odpowiedni limit.
 */
function mapEmploymentLimitsToEmployees(
  employees: Employee[],
  limits: EmploymentTypeLimit[]
): EmployeeWithLimits[] {
  return employees.map(emp => {
    // Konwersja etatu z formatu string ('Pełen', '0,75') na number (1, 0.75)
    let etatNum: number;
    if (emp.etat === 'Pełen') {
      etatNum = 1;
    } else if (emp.etat === '0,75') {
      etatNum = 0.75;
    } else {
      // Fallback: próba parsowania jako liczba
      const etatStr = String(emp.etat || '1');
      etatNum = parseFloat(etatStr.replace(',', '.'));
      if (isNaN(etatNum)) {
        etatNum = 1; // Domyślnie pełen etat
      }
    }

    // Znajdź odpowiedni limit dla danego etatu
    const limit = limits.find(l => l.etat === etatNum);

    return {
      ...emp,
      limits: {
        dailyMax: limit?.dailyMax || 10,
        weeklyMax: limit?.weeklyMax || (etatNum === 1 ? 40 : 30),
        monthlyTarget: limit?.monthlyMax || (etatNum === 1 ? 160 : 120),
        quarterlyMax: limit?.quarterlyMax || (etatNum === 1 ? 480 : 360),
      },
    };
  });
}

export async function generateScheduleAction(
  prevState: any,
  formData: FormData
): Promise<{ schedule: string | null; suggestions: string | null; error: string | null; generatedMonth?: string; generatedYear?: string; autoFixApplied?: boolean; fixes?: any[] }> {
  const employeeDataRaw = formData.get("employeeData") as string;
  const scheduleParamsRaw = formData.get("scheduleParams") as string;
  const leaveRequestsRaw = formData.get("leaveRequests") as string;
  const sickLeaveRaw = formData.get("sickLeave") as string;
  const month = formData.get("month") as string;
  const year = formData.get("year") as string;
  const aiGuidelines = formData.get("aiGuidelines") as string;
  const validationConfigRaw = formData.get("validationConfig") as string;
  const employmentLimitsRaw = formData.get("employmentLimits") as string;
  const objectivesRaw = formData.get("objectives") as string;

  try {
    if (!employeeDataRaw || !scheduleParamsRaw || !month || !year) {
        return { schedule: null, suggestions: null, error: "Brak danych pracowników, parametrów grafiku, miesiąca lub roku." };
    }
    const employees: Employee[] = JSON.parse(employeeDataRaw);
    if (!employees || employees.length === 0) {
        return { schedule: null, suggestions: null, error: "Brak zdefiniowanych pracowników. Dodaj pracowników przed generowaniem grafiku." };
    }

    // Pobierz limity etatu i zmapuj na pracowników
    const employmentLimits: EmploymentTypeLimit[] = employmentLimitsRaw ? JSON.parse(employmentLimitsRaw) : [];
    const employeesWithLimits = mapEmploymentLimitsToEmployees(employees, employmentLimits);

    const leaveRequests: LeaveRequest[] = leaveRequestsRaw ? JSON.parse(leaveRequestsRaw) : [];
    const sickLeave: SickLeave[] = sickLeaveRaw ? JSON.parse(sickLeaveRaw) : [];
    const allAbsences = [...leaveRequests, ...sickLeave];

    const formattedLeaveRequests = formatLeaveDates(allAbsences);

    // Mapuj na format AIInput v2 z typem (leave | sick)
    const absencesForAI = [
      ...leaveRequests.map(l => {
        const formatted = formatLeaveDates([l]);
        return formatted.length > 0 ? { ...formatted[0], type: 'leave' as const } : null;
      }),
      ...sickLeave.map(l => {
        const formatted = formatLeaveDates([l]);
        return formatted.length > 0 ? { ...formatted[0], type: 'sick' as const } : null;
      })
    ].filter((item): item is { employeeId: string; start: string; end: string; type: 'leave' | 'sick' } => item !== null);

    // Dodaj limity do danych pracowników dla AI
    const employeeAvailability = employeesWithLimits.map(emp => ({
      employeeId: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      status: emp.status,
      leave: formattedLeaveRequests.filter(l => l && l.employeeId === emp.id),
      limits: emp.limits,
    }));

    const employeeRoles = employeesWithLimits.map(emp => ({
        employeeId: emp.id,
        role: emp.role
    }));

    const scheduleParamsParsed: ScheduleParameters = JSON.parse(scheduleParamsRaw);
    if (!scheduleParamsParsed) {
        return { schedule: null, suggestions: null, error: "Brak parametrów grafiku. Skonfiguruj ustawienia zmian." };
    }

    const validationConfig = validationConfigRaw ? JSON.parse(validationConfigRaw) : null;

    // Parse objectives (cele optymalizacyjne)
    const objectives: AIObjectives = objectivesRaw ? JSON.parse(objectivesRaw) : {
      perEmployeeTarget: true,
      minimizeDeviation: true,
      balanceStrategy: 'prefer_fte_1_first',
    };

    const publicHolidayDates = [
        "2025-01-01", "2025-01-06", "2025-04-20", "2025-04-21", "2025-05-01", "2025-05-03",
        "2025-06-08", "2025-06-19", "2025-08-15", "2025-11-01", "2025-11-11", "2025-12-25", "2025-12-26"
    ];

    // Etap 7.4: Buduj pełny AIInputV2
    const aiInputV2 = buildAIInputV2(
      employeesWithLimits,
      scheduleParamsParsed,
      absencesForAI,
      publicHolidayDates,
      validationConfig,
      objectives,
      parseInt(month),
      parseInt(year)
    );

    // Fallback na stary format dla backward compatibility
    const scheduleParamsForAI = convertNewToOldParams(scheduleParamsParsed);
    const publicHolidaysLegacy = publicHolidayDates.join(', ');

    // Etap 8.3-8.5: Użyj workflow chain zamiast bezpośredniego generateSchedule
    const aiInput = {
      month,
      year,
      // NEW (Etap 7.4): Wysyłaj pełny AIInputV2
      aiInputV2: JSON.stringify(aiInputV2),
      // LEGACY: Stare parametry dla backward compatibility
      employeeAvailability: JSON.stringify(employeeAvailability),
      employeeRoles: JSON.stringify(employeeRoles),
      shiftParameters: JSON.stringify(scheduleParamsForAI),
      scheduleConstraints: JSON.stringify({ note: "Unikaj przydzielania pracowników w dniach ich urlopu oraz w dni ustawowo wolne od pracy, chyba że jest to absolutnie konieczne." }),
      publicHolidays: publicHolidaysLegacy,
      aiGuidelines: aiGuidelines,
      validationConfig: validationConfig,
      objectives: JSON.stringify(objectives),
      scheduleParameters: scheduleParamsParsed,  // NEW: Dla workflow chain
      employees: employeesWithLimits,            // NEW: Dla workflow chain
    };

    // Etap 8.3: Użyj workflow chain
    const validationCfg = (validationConfig || { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false }) as ValidationConfig;
    const workflowResult = await runScheduleWorkflowChain(
      aiInput as any,
      validationCfg,
      scheduleParamsParsed,
      employeesWithLimits,
      parseInt(month),
      parseInt(year),
      3
    );

    // Obsłuż wynik workflow chain
    if (!workflowResult.schedule) {
      const errorMsg = workflowResult.stats.error || "AI nie wygenerowało grafiku. Możliwe, że podane parametry są niewystarczające lub sprzeczne.";
      return {
        schedule: null,
        suggestions: workflowResult.suggestions ?? null,
        error: errorMsg,
        autoFixApplied: workflowResult.autoFixApplied ?? false,
        fixes: workflowResult.fixes ?? [],
      };
    }

    // Konwertuj Schedule z powrotem do JSON string dla kompatybilności z frontend
    const scheduleJson = JSON.stringify(workflowResult.schedule);

    try {
      JSON.parse(scheduleJson);
    } catch(e) {
      console.error("Converted schedule is invalid JSON: ", scheduleJson);
      return { schedule: null, suggestions: null, error: "Wewnętrzny błąd konwersji grafiku. Spróbuj wygenerować ponownie." };
    }

    return {
      schedule: scheduleJson,
      suggestions: workflowResult.suggestions ?? null,
      error: null,
      generatedMonth: month,
      generatedYear: year,
      autoFixApplied: workflowResult.autoFixApplied ?? false,
      fixes: workflowResult.fixes ?? [],
    };
  } catch (error) {
    console.error('[generateScheduleAction] Error:', error instanceof Error ? error.message : String(error));
    const errorMessage = error instanceof Error ? error.message : "Wystąpił nieznany błąd.";
    return { schedule: null, suggestions: null, error: `Nie udało się wygenerować grafiku: ${errorMessage}` };
  }
}

export async function getOptimizationSuggestionsAction(
    prevState: any,
    formData: FormData
) {
    const scheduleData = formData.get("scheduleData") as string;
    const employeeDataRaw = formData.get("employeeData") as string;
    const configParamsRaw = formData.get("configParams") as string;
    const laborRegulations = formData.get("laborRegulations") as string;
    const apiKey = formData.get("apiKey") as string | undefined;

    try {
        if (!employeeDataRaw || !configParamsRaw) {
            return { suggestions: null, alerts: null, error: "Brak danych pracowników lub parametrów konfiguracyjnych." };
        }
        
        const employees: Employee[] = JSON.parse(employeeDataRaw);
        const employeeDetails = employees.map(emp => ({
            id: emp.id,
            name: `${emp.firstName} ${emp.lastName}`,
            role: emp.role,
            status: emp.status,
            etat: emp.etat,
        }));
        
        const newConfigParams: ScheduleParameters = JSON.parse(configParamsRaw);
        const oldConfigParams = convertNewToOldParams(newConfigParams);

        const result = await aiOptimizationSuggestions({
            scheduleData,
            employeeData: JSON.stringify(employeeDetails),
            configurationParameters: JSON.stringify(oldConfigParams),
            laborRegulations: laborRegulations || JSON.stringify({
                "informacja": "Domyślne prawo pracy",
                "dobowy_odpoczynek_godziny": 11,
                "tygodniowy_odpoczynek_godziny": 35,
                "max_godzin_tygodniowo": 40
            }),
            apiKey: apiKey,
        });

        return { suggestions: result.suggestions || null, alerts: result.complianceAlerts || null, error: null };
    } catch (error) {
        console.error('[getOptimizationSuggestionsAction] Error:', error instanceof Error ? error.message : String(error));
        const errorMessage = error instanceof Error ? error.message : "Wystąpił nieznany błąd.";
        return { suggestions: null, alerts: null, error: `Nie udało się pobrać sugestii: ${errorMessage}` };
    }
}

