
'use server';

import { generateSchedule } from "@/ai/flows/ai-schedule-generation";
import { generateScheduleWithRetry } from "@/ai/flows/multi-stage-schedule-generation";
import { aiOptimizationSuggestions } from "@/ai/flows/ai-optimization-suggestions";
import { geminiRateLimiter } from "@/lib/rate-limiter";
// DEPRECATED: Legacy single-stage flow (kept for backward compatibility)
// TODO: Remove after multi-stage flow is fully validated in production
import { runScheduleWorkflowChain } from "@/lib/workflows/_DEPRECATED_schedule-workflow-chain";
import { buildAIInputV2, convertAIOutputV2ToSchedule } from "@/lib/ai-input-builder";
import { ScheduleParameters, Employee, LeaveRequest, Schedule, SickLeave, DailyShiftSettings, ShiftRow, ShiftSetting, EmploymentTypeLimit, EmployeeWithLimits, AIObjectives, DailySchedule, AIInputV2, AIGuideline, hasLegacyFormat, SavedSchedule } from "./types";
import { format, isValid, getDaysInMonth } from "date-fns";
import { getEmploymentLimits } from './data';
import { loadGuidelines } from './ai-guidelines';
import { ValidationConfig } from './validation/types';
import { logger } from '@/lib/logger';
import { convertEtatToNumber } from './utils';
import { indexScheduleForRAG } from '@/ai/flows/scheduleRAG'; // ETAP 1: Auto-indexing po zapisaniu

// Domyślne limity zatrudnienia - fallback jeśli Firestore nie odpowiada
const DEFAULT_EMPLOYMENT_LIMITS: EmploymentTypeLimit[] = [
  { id: 'fullTime', etat: 1.0, dailyMax: 10, weeklyMax: 40, monthlyMax: 160, quarterlyMax: 480 },
  { id: 'partTime', etat: 0.75, dailyMax: 8, weeklyMax: 30, monthlyMax: 120, quarterlyMax: 360 }
];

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
                const counts = dailySettings.rows!.map(row => (row as any)[shift as any] as ShiftSetting).map(s => s.count);
                employeeCounts[day][shift] = counts;

                // Pobierz godziny z pierwszego wiersza (domyślnie)
                if (shiftTimes[shift] === undefined) {
                    const firstShift = dailySettings.rows![0][shift as 'morning' | 'middle' | 'afternoon'];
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
        else if (hasLegacyFormat(dailySettings)) {
            employeeCounts[day] = {
                morning: dailySettings.morning.count,
                middle: dailySettings.middle.count,
                afternoon: dailySettings.afternoon.count,
            };

            // Zmienne z legacy format są teraz fully typed
            shifts.forEach(shift => {
                if (shiftTimes[shift] === undefined) {
                    const shiftSetting = dailySettings[shift as keyof Omit<typeof dailySettings, 'rows'>] as ShiftSetting;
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

const formatLeaveDates = (leave: (LeaveRequest | SickLeave)) => {
    if (!leave) return null;
    
    let startDate, endDate;

    if (leave.startDate && typeof (leave.startDate as any).toDate === 'function') {
        startDate = (leave.startDate as any).toDate();
    } else if (leave.startDate) {
        startDate = new Date(leave.startDate as any);
    } else {
         logger.warn(`Invalid start date type for leave ${leave.id}:`, typeof leave.startDate);
         return null;
    }

    if (leave.endDate && typeof (leave.endDate as any).toDate === 'function') {
        endDate = (leave.endDate as any).toDate();
    } else if (leave.endDate) {
        endDate = new Date(leave.endDate as any);
    } else {
         logger.warn(`Invalid end date type for leave ${leave.id}:`, typeof leave.endDate);
         return null;
    }

    if (!isValid(startDate) || !isValid(endDate)) {
  logger.warn(`Invalid leave dates for employee ${leave.employeeId}:`, leave.startDate, leave.endDate);
        return null;
    }

    return {
        employeeId: leave.employeeId,
        start: format(startDate, 'yyyy-MM-dd'),
        end: format(endDate, 'yyyy-MM-dd'),
    }
}

/**
 * Mapuje limity etatu na pracowników, dopasowując po polu `etat`.
 */
function mapEmploymentLimitsToEmployees(
  employees: Employee[],
  limits: EmploymentTypeLimit[]
): EmployeeWithLimits[] {
  return employees.map(emp => {
    const etatNum = convertEtatToNumber(emp.etat);
    const limit = limits.find(l => l.etat === etatNum);

    return {
      ...emp,
      limits: {
        dailyMax: limit?.dailyMax || 10,
        weeklyMax: limit?.weeklyMax || (etatNum === 1 ? 40 : 30),
        monthlyTarget: limit?.monthlyMax || (etatNum === 1 ? 160 : 120), // soft goal
        monthlyMax: limit?.monthlyMax || (etatNum === 1 ? 160 : 120), // P0.1: Hard cap - NIGDY nie przekraczaj!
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
  const objectivesRaw = formData.get("objectives") as string;

  try {
    if (!employeeDataRaw || !scheduleParamsRaw || !month || !year) {
        return { schedule: null, suggestions: null, error: "Brak danych pracowników, parametrów grafiku, miesiąca lub roku." };
    }
    const employees: Employee[] = JSON.parse(employeeDataRaw);
    if (!employees || employees.length === 0) {
        return { schedule: null, suggestions: null, error: "Brak zdefiniowanych pracowników. Dodaj pracowników przed generowaniem grafiku." };
    }

    // Fetch config from Firestore z fallbackami
    const [employmentLimits, aiGuidelines] = await Promise.all([
    getEmploymentLimits().catch(e => {
      logger.warn('[Firestore] Błąd ładowania employmentLimits:', e);
            return DEFAULT_EMPLOYMENT_LIMITS;
        }),
    loadGuidelines().catch(e => {
      logger.warn('[Firestore] Błąd ładowania aiGuidelines:', e);
            return [];
        })
    ]);

    const employeesWithLimits = mapEmploymentLimitsToEmployees(employees, employmentLimits);

    const leaveRequests: LeaveRequest[] = leaveRequestsRaw ? JSON.parse(leaveRequestsRaw) : [];
    const sickLeave: SickLeave[] = sickLeaveRaw ? JSON.parse(sickLeaveRaw) : [];
    
    const absencesForAI = [
        ...leaveRequests.map(l => ({ ...formatLeaveDates(l), type: 'leave' as const })),
        ...sickLeave.map(l => ({ ...formatLeaveDates(l), type: 'sick' as const }))
    ].filter((item): item is { employeeId: string; start: string; end: string; type: 'leave' | 'sick' } => !!item.employeeId && !!item.start && !!item.end);


    const employeeAvailability = employeesWithLimits.map(emp => ({
      employeeId: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      status: emp.status,
      leave: absencesForAI.filter(l => l && l.employeeId === emp.id),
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

    // Build full AIInputV2
    const aiInputV2 = buildAIInputV2(
      employeesWithLimits,
      scheduleParamsParsed,
      absencesForAI,
      publicHolidayDates,
      {} as ValidationConfig,
      objectives,
      parseInt(month),
      parseInt(year),
      aiGuidelines
    );

    // Legacy fallback
    const scheduleParamsForAI = convertNewToOldParams(scheduleParamsParsed);
    const publicHolidaysLegacy = publicHolidayDates.join(', ');

    const aiInput = {
      month,
      year,
      aiInputV2: JSON.stringify(aiInputV2),
      employeeAvailability: JSON.stringify(employeeAvailability),
      employeeRoles: JSON.stringify(employeeRoles),
      shiftParameters: JSON.stringify(scheduleParamsForAI),
      scheduleConstraints: JSON.stringify({ note: "Unikaj przydzielania pracowników w dniach ich urlopu oraz w dni ustawowo wolne od pracy, chyba że jest to absolutnie konieczne." }),
      publicHolidays: publicHolidaysLegacy,
      aiGuidelines: JSON.stringify(aiGuidelines), // Pass guidelines as string
      objectives: JSON.stringify(objectives),
      scheduleParameters: scheduleParamsParsed,
      employees: employeesWithLimits,
    };

    // Wybór trybu generowania na podstawie flagi środowiskowej
    // DEPRECATED: Legacy flow will be removed after multi-stage is validated in production
    const useMultiStage = (process.env.NEXT_PUBLIC_USE_MULTI_STAGE || '').toLowerCase() === 'true';

    if (useMultiStage) {
      // WAŻNE: Czekaj na rate limiter - chroni przed nadmiernymi zapytaniami do Gemini API
      // Limit: 60 requests per minute (Google free tier)
      const rateLimitStatus = await (async () => {
        await geminiRateLimiter.acquire();
        return { acquired: true };
      })();

      if (!rateLimitStatus.acquired) {
        return {
          schedule: null,
          suggestions: null,
          error: 'Zbyt wiele zapytań. Spróbuj ponownie za chwilę.',
        };
      }

      // Pobierz apiKey z formData, lub z env fallback
      const apiKey = formData.get("apiKey") as string | undefined || 
                     process.env.GOOGLE_GENAI_API_KEY || 
                     process.env.GEMINI_API_KEY ||
                     process.env.GOOGLE_GEMINI_API_KEY;

      if (!apiKey) {
        logger.error('[generateScheduleAction] Brak klucza API - ani z formData, ani ze zmiennych środowiskowych');
        return {
          schedule: null,
          suggestions: null,
          error: 'Brak klucza API Gemini. Skonfiguruj klucz API w ustawieniach lub sprawdź zmienne środowiskowe.',
        };
      }

      logger.debug('[generateScheduleAction] Używam klucza API z:', 
        formData.get("apiKey") ? 'formData' : 'zmienne środowiskowe');

      // Uruchom wieloetapowy flow (bez łańcucha workflow), z prostym retry
      const msResult = await generateScheduleWithRetry({
        month,
        year,
        aiInputV2: JSON.stringify(aiInputV2),
        requiresUserReview: false,
        optimizationLevel: 'balanced',
        apiKey, // Przekazujemy apiKey!
      });

      if (msResult.status === 'failed') {
        return {
          schedule: null,
          suggestions: msResult.suggestions ? JSON.stringify(msResult.suggestions) : null,
          error: msResult.error || 'Nie udało się wygenerować grafiku (multi-stage)'.trim(),
          generatedMonth: month,
          generatedYear: year,
          autoFixApplied: false,
          fixes: [],
        };
      }

      const scheduleStr = (msResult.status === 'awaiting_review' ? msResult.draftSchedule : msResult.schedule) || null;

      // Upewnij się, że zwracany JSON jest poprawny
      if (scheduleStr) {
        try { JSON.parse(scheduleStr); } catch (e) {
          logger.error("[Multi-Stage] Invalid JSON schedule: ", scheduleStr);
          return { schedule: null, suggestions: null, error: "Wewnętrzny błąd konwersji grafiku (multi-stage)." };
        }
      }

      return {
        schedule: scheduleStr,
        suggestions: msResult.suggestions ? JSON.stringify(msResult.suggestions) : null,
        error: null,
        generatedMonth: month,
        generatedYear: year,
        autoFixApplied: false,
        fixes: [],
      };
    }

    // DEPRECATED: Legacy single-stage workflow (fallback for safety)
    // Uses old workflow chain until multi-stage is fully validated
    const workflowResult = await runScheduleWorkflowChain(
      aiInput as any,
      {} as ValidationConfig,
      scheduleParamsParsed,
      employeesWithLimits,
      parseInt(month),
      parseInt(year),
      employmentLimits,
      3
    );

    if (!workflowResult.schedule) {
      // Ensure error is always a string (Genkit may return structured error objects)
      let errorMsg = "AI nie wygenerowało grafiku. Możliwe, że podane parametry są niewystarczające lub sprzeczne.";
      if (workflowResult.stats.error) {
        if (typeof workflowResult.stats.error === 'string') {
          errorMsg = workflowResult.stats.error;
        } else if (typeof workflowResult.stats.error === 'object' && workflowResult.stats.error !== null) {
          // Handle structured error objects (e.g., {type, message})
          errorMsg = (workflowResult.stats.error as any).message 
            || JSON.stringify(workflowResult.stats.error)
            || errorMsg;
        }
      }
      return {
        schedule: null,
        suggestions: workflowResult.suggestions ?? null,
        error: errorMsg,
        autoFixApplied: workflowResult.autoFixApplied ?? false,
        fixes: workflowResult.fixes ?? [],
      };
    }

    const scheduleJson = JSON.stringify(workflowResult.schedule);

    try {
      JSON.parse(scheduleJson);
    } catch(e) {
      logger.error("Converted schedule is invalid JSON: ", scheduleJson);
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
    logger.error('[generateScheduleAction] Error:', error instanceof Error ? error.message : String(error));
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
    logger.error('[getOptimizationSuggestionsAction] Error:', error instanceof Error ? error.message : String(error));
        const errorMessage = error instanceof Error ? error.message : "Wystąpił nieznany błąd.";
        return { suggestions: null, alerts: null, error: `Nie udało się pobrać sugestii: ${errorMessage}` };
    }
}

/**
 * ETAP 1: Server Action do indeksowania grafiku do RAG po zapisaniu
 * Wywoływane z schedule/page.tsx po udanym zapisie grafiku
 */
export async function indexScheduleForRAGAction(
  scheduleData: SavedSchedule,
  employeesData: Employee[]
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!scheduleData || !employeesData || employeesData.length === 0) {
      return { success: false, error: 'Brak danych do indeksowania' };
    }

    await indexScheduleForRAG(scheduleData, employeesData);
    
    logger.debug('[RAG Action] Grafik zindeksowany pomyślnie:', `${scheduleData.month}-${scheduleData.year}`);
    return { success: true };
  } catch (error) {
    // Nie blokuj zapisu grafiku jeśli indexing się nie powiedzie
    logger.error('[RAG Action] Błąd indeksowania:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Nieznany błąd indeksowania' 
    };
  }
}
