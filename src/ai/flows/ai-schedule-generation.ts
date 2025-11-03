'use server';

/**
 * @fileOverview Generates a draft employee schedule using AI based on employee availability, roles, and shift parameters.
 *
 * - generateSchedule - A function that generates the schedule.
 * - GenerateScheduleInput - The input type for the generateSchedule function.
 * - GenerateScheduleOutput - The return type for the generateSchedule function.
 */

import {ai, createGenkitWithApiKey} from '@/ai/genkit';
import { logger } from '@/lib/logger';
import { getDaysInMonth } from 'date-fns';
import {z} from 'genkit';
import { SCHEDULE_GENERATION_SYSTEM_PROMPT } from '../prompts';
import { loadApiKey } from '@/lib/ai-guidelines';

// Schemat pojedynczego przypisania (zredukowany opis, by uprościć constraints)
const ShiftAssignmentSchema = z.object({
  rowId: z.string().describe("row id"),
  index: z.number().describe("slot index"),
  assignedEmployeeId: z.string().nullable().describe("employee id or null"),
  requiredRole: z.string().optional().describe("required role"),
});

// Schemat jednego dnia (zwięzły opis)
const DailyScheduleSchema = z.object({
  morning: z.array(ShiftAssignmentSchema).describe("morning"),
  middle: z.array(ShiftAssignmentSchema).describe("middle"),
  afternoon: z.array(ShiftAssignmentSchema).describe("afternoon"),
}).describe("day schedule");

// WORKAROUND: Gemini wymaga jawnych properties dla OBJECT type
// Zamiast z.record (które nie ma properties), zwracamy schedule jako STRING JSON
// i parsujemy po stronie serwera. To omija błąd "should be non-empty for OBJECT type".

const GenerateScheduleInputSchema = z.object({
  month: z.string().describe("The month for which to generate the schedule (e.g., '7' for July)."),
  year: z.string().describe("The year for which to generate the schedule (e.g., '2024')."),
  daysInMonth: z.number().optional().describe("The number of days in the given month."),
  // NEW (Etap 7.4): Full AIInput v2 structure - preferred over individual fields
  aiInputV2: z.string().optional().describe("Complete AIInput v2 structure as JSON string. If provided, other individual fields are ignored. Format: { schemaVersion, context, employees, absences, shiftModel, guidelines, objectives }"),
  // LEGACY (pre-Etap 7.4): Individual fields - kept for backward compatibility
  employeeAvailability: z
    .string()
    .optional()
    .describe(
      'Employee availability data, including employee IDs, name, status, leave dates, and individual limits (dailyMax, weeklyMax, monthlyTarget, quarterlyMax). Represented in JSON format.'
    ),
  employeeRoles: z
    .string()
    .optional()
    .describe(
      'Employee roles and skills data, including employee IDs and their assigned roles. Represented in JSON format.'
    ),
  shiftParameters: z
    .string()
    .optional()
    .describe(
      'Configured shift parameters, such as shift times, employee counts for each day of the week, and any specific requirements. Represented in JSON format.'
    ),
  scheduleConstraints: z
    .string()
    .optional()
    .describe(
      'Any additional schedule constraints, such as labor regulations or specific employee requests. Represented in JSON format. The AI should not schedule employees on their leave days.'
    ),
  publicHolidays: z
    .string()
    .optional()
    .describe('A list of public holidays in Poland. The AI should consider these as non-working days for most employees unless specified otherwise.'),
  aiGuidelines: z.string().optional().describe("Additional guidelines from the user for the AI to consider."),
  objectives: z.string().optional().describe("Optimization objectives (JSON): perEmployeeTarget (aim for monthlyTarget), minimizeDeviation (minimize deviations from targets), balanceStrategy (prefer_full_time_first|uniform|prefer_part_time_first)."),
});
export type GenerateScheduleInput = z.infer<typeof GenerateScheduleInputSchema>;

const GenerateScheduleOutputSchema = z.object({
  schedule: z.string().describe('schedule as JSON string'),
  optimizationSuggestions: z.string().optional().describe('suggestions as JSON string'),
});
export type GenerateScheduleOutput = z.infer<typeof GenerateScheduleOutputSchema>;

export async function generateSchedule(input: GenerateScheduleInput): Promise<GenerateScheduleOutput> {
  return generateScheduleFlow(input);
}

const generateScheduleFlow = ai.defineFlow(
  {
    name: 'generateScheduleFlow',
    inputSchema: GenerateScheduleInputSchema,
    outputSchema: GenerateScheduleOutputSchema,
  },
  async input => {
    const daysInMonth = getDaysInMonth(new Date(parseInt(input.year), parseInt(input.month) - 1));

    // Etap 7.4: Obsługa nowego AIInputV2 formatu
    // Jeśli aiInputV2 zostało przekazane, użyj go, w przeciwnym razie bud z legacy parametrów
    let aiInput: any;
    if (input.aiInputV2) {
      try {
        aiInput = JSON.parse(input.aiInputV2);
      } catch (e) {
        logger.error('Failed to parse aiInputV2:', e);
        aiInput = null;
      }
    }

    // Fallback do legacy parametrów jeśli aiInputV2 nie istnieje
    const useAIInputV2 = !!aiInput;
    const employeeAvailability = useAIInputV2 ? JSON.stringify(aiInput.employees) : input.employeeAvailability;
    const shiftParameters = useAIInputV2 ? JSON.stringify(aiInput.shiftModel.days) : input.shiftParameters;
    const objectives = useAIInputV2 ? aiInput.objectives : (input.objectives || JSON.stringify({ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_full_time_first' }));
    const guidelines = useAIInputV2 ? aiInput.guidelines.join(', ') : (input.aiGuidelines || '');
    const publicHolidaysList = useAIInputV2 ? aiInput.context.holidays.join(', ') : (input.publicHolidays || '');

    const prompt = SCHEDULE_GENERATION_SYSTEM_PROMPT
      .replace('{month}', input.month)
      .replace('{year}', input.year)
      .replace('{daysInMonth}', String(daysInMonth))
      .replace('{objectives}', typeof objectives === 'string' ? objectives : JSON.stringify(objectives))
      .replace('{guidelines}', guidelines)
      .replace('{employeeAvailability}', employeeAvailability || '[]')
      .replace('{employeeRoles}', useAIInputV2 ? JSON.stringify(aiInput.employees.map((e: any) => ({ employeeId: e.id, role: e.role }))) : input.employeeRoles || '[]')
      .replace('{shiftParameters}', shiftParameters || '{}')
      .replace('{scheduleConstraints}', input.scheduleConstraints || 'Brak')
      .replace('{publicHolidaysList}', publicHolidaysList);

    try {
      logger.debug('[AI] Rozpoczynam generowanie grafiku');
      logger.debug('[AI] Model:', 'googleai/gemini-2.5-pro');

      // Pobierz klucz API z Firestore
      let apiKeyFromFirestore: string | null = null;
      try {
        apiKeyFromFirestore = await loadApiKey();
        logger.debug('[AI] Klucz API załadowany z Firestore:', !!apiKeyFromFirestore);
      } catch (e) {
        logger.warn('[AI] Nie udało się załadować klucza z Firestore, używam fallback:', e);
      }

      // Wybierz instancję Genkit - z Firestore lub globalną
      const aiInstance = apiKeyFromFirestore ? createGenkitWithApiKey(apiKeyFromFirestore) : ai;

  logger.debug('[AI] Liczba pracowników:', useAIInputV2 ? aiInput.employees.length : 'nieznana');
  logger.debug('[AI] Miesiąc/Rok:', input.month, '/', input.year);

      const { output } = await aiInstance.generate({
        model: 'googleai/gemini-2.5-pro',
        output: { schema: GenerateScheduleOutputSchema },
        prompt,
        config: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          topP: 0.85,
        },
      });

      logger.debug('[AI] Grafik wygenerowany pomyślnie');
      return output as unknown as GenerateScheduleOutput;

    } catch (error) {
      logger.error('[AI] Błąd podczas generowania grafiku:', error);

      // Bardziej szczegółowy komunikat błędu
      if (error && typeof error === 'object' && 'code' in error) {
        const grpcCode = (error as any).code;
        if (grpcCode === 5) {
          throw new Error(
            'Błąd NOT_FOUND (kod 5): Sprawdzić czy:\n' +
            '1. Klucz API jest prawidłowy w Firestore (config/ai-config)\n' +
            '2. Model gemini-2.5-pro jest dostępny dla Twojego API key\n' +
            '3. Projekt Google Cloud ma włączony Gemini API\n' +
            'Szczegóły: ' + (error as any).message
          );
        }
      }

      throw error;
    }
  }
);

/**
 * Normalizes a schedule to AIOutput v2 format.
 * If the schedule is already in v2 format (with rowId/index), returns as-is.
 * If it's in old format (assignedEmployeeIds), converts it using shift parameters.
 */
function normalizeScheduleToAIOutputV2(
  schedule: Record<string, Record<string, any>>,
  _shiftParametersJson: string
): Record<string, Record<string, any>> {
  try {
    // Check if this is already v2 format (check first day and first shift)
    const firstDayKeys = Object.keys(schedule);
    if (firstDayKeys.length > 0 && schedule[firstDayKeys[0]]) {
      const firstShiftKeys = Object.keys(schedule[firstDayKeys[0]]);
      if (firstShiftKeys.length > 0 && Array.isArray(schedule[firstDayKeys[0]][firstShiftKeys[0]])) {
        const firstAssignment = (schedule[firstDayKeys[0]][firstShiftKeys[0]] as any[]);
        if (firstAssignment && typeof firstAssignment === 'object' && 'rowId' in firstAssignment) {
          // Already v2 format
          return schedule;
        }
      }
    }

    // Convert from old format to v2
    const converted: Record<string, Record<string, any>> = {};

    Object.entries(schedule).forEach(([day, shifts]) => {
      converted[day] = {};
      Object.entries(shifts as Record<string, any>).forEach(([shiftName, shiftData]) => {
        if (Array.isArray(shiftData?.assignedEmployeeIds)) {
          // Old format: convert to v2
          const assignments = shiftData.assignedEmployeeIds.map((empId: string, index: number) => ({
            rowId: 'r-default', // Fallback to default row if not specified
            index,
            assignedEmployeeId: empId,
          }));
          converted[day][shiftName] = assignments;
        } else if (Array.isArray(shiftData)) {
          // Already in array format (partial v2)
          converted[day][shiftName] = shiftData;
        } else {
          // Unknown format, set empty array
          converted[day][shiftName] = [];
        }
      });
    });

    return converted;
  } catch (e) {
    logger.warn('Failed to normalize schedule:', e);
    return schedule;
  }
}
