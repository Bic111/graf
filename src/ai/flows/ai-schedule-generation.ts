'use server';

/**
 * @fileOverview Generates a draft employee schedule using AI based on employee availability, roles, and shift parameters.
 *
 * - generateSchedule - A function that generates the schedule.
 * - GenerateScheduleInput - The input type for the generateSchedule function.
 * - GenerateScheduleOutput - The return type for the generateSchedule function.
 */

import {ai} from '@/ai/genkit';
import { getDaysInMonth } from 'date-fns';
import {z} from 'genkit';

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
  validationConfig: z.any().optional().describe("Validation rules configuration that the AI must follow as a top priority. Represented in JSON format."),
  objectives: z.string().optional().describe("Optimization objectives (JSON): perEmployeeTarget (aim for monthlyTarget), minimizeDeviation (minimize deviations from targets), balanceStrategy (prefer_fte_1_first|uniform|prefer_part_time_first)."),
});
export type GenerateScheduleInput = z.infer<typeof GenerateScheduleInputSchema>;

const GenerateScheduleOutputSchema = z.object({
  schedule: z.record(
    z.object({
      morning: z.array(
        z.object({
          rowId: z.string(),
          index: z.number(),
          assignedEmployeeId: z.string().nullable(),
          requiredRole: z.string().optional(),
        })
      ),
      middle: z.array(
        z.object({
          rowId: z.string(),
          index: z.number(),
          assignedEmployeeId: z.string().nullable(),
          requiredRole: z.string().optional(),
        })
      ),
      afternoon: z.array(
        z.object({
          rowId: z.string(),
          index: z.number(),
          assignedEmployeeId: z.string().nullable(),
          requiredRole: z.string().optional(),
        })
      ),
    })
  ).describe('AIOutput v2 schedule structure with multi-row support.'),
  optimizationSuggestions: z
    .string()
    .optional()
    .describe(
      'AI schedule optimization suggestions, such as weekend arrangements and holiday alerts, in JSON format. This could be a JSON string of an array of strings, or an object with a "suggestions" property containing an array of strings. All suggestions must be in Polish.'
    ),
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
        console.error('Failed to parse aiInputV2:', e);
        aiInput = null;
      }
    }

    // Fallback do legacy parametrów jeśli aiInputV2 nie istnieje
    const useAIInputV2 = !!aiInput;
    const employeeAvailability = useAIInputV2 ? JSON.stringify(aiInput.employees) : input.employeeAvailability;
    const shiftParameters = useAIInputV2 ? JSON.stringify(aiInput.shiftModel.days) : input.shiftParameters;
    const validationRules = useAIInputV2 ? aiInput.shiftModel.rules : input.validationConfig;
    const objectives = useAIInputV2 ? aiInput.objectives : (input.objectives || JSON.stringify({ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_fte_1_first' }));
    const guidelines = useAIInputV2 ? aiInput.guidelines.join(', ') : (input.aiGuidelines || '');
    const publicHolidaysList = useAIInputV2 ? aiInput.context.holidays.join(', ') : (input.publicHolidays || '');

    const prompt = `You are an AI scheduling assistant designed to generate employee schedules. Your task is to generate a schedule exclusively for the month of ${input.month}/${input.year}. This specific month has exactly ${daysInMonth} days. Your output must be in Polish where applicable (suggestions).

  HIERARCHIA PRIORYTETÓW:
  1. KRYTYCZNE ZASADY WALIDACJI (NAJWYŻSZY PRIORYTET) - NIENARUSZALNE: ${JSON.stringify(validationRules)}
  2. CELE OPTYMALIZACYJNE (WYSOKI PRIORYTET): ${typeof objectives === 'string' ? objectives : JSON.stringify(objectives)}
  3. DODATKOWE WYTYCZNE OD UŻYTKOWNIKA (ŚREDNI PRIORYTET): ${guidelines}
  4. Optymalizacja pokrycia zmian - ważne, ale elastyczne.

  Here is the data you must use:
  - Employee Availability (including leave dates and individual limits): ${employeeAvailability}
  - Employee Roles: ${useAIInputV2 ? JSON.stringify(aiInput.employees.map((e: any) => ({ employeeId: e.id, role: e.role }))) : input.employeeRoles}
  - Shift Parameters (defines needs for Monday, Tuesday, etc.): ${shiftParameters}
  - Schedule Constraints (if any): ${input.scheduleConstraints}
  - Public Holidays in Poland: ${publicHolidaysList}

  INSTRUKCJE CELÓW OPTYMALIZACYJNYCH:
  - Każdy pracownik ma swoje indywidualne limity godzinowe zawarte w Employee Availability (limits):
    * dailyMax: maksymalna liczba godzin dziennie (NIE PRZEKRACZAJ)
    * weeklyMax: maksymalna liczba godzin tygodniowo (NIE PRZEKRACZAJ)
    * monthlyTarget: docelowa liczba godzin w miesiącu (CEL OPTYMALIZACYJNY - dąż do osiągnięcia ±5%)
    * quarterlyMax: maksymalna liczba godzin kwartalnie (informacyjnie)
  - Strategia balansu (balanceStrategy):
    * "prefer_fte_1_first": Preferuj przydzielanie zmian dla pracowników z pełnym etatem (1.0) przed pracownikami z etatem 0.75
    * "uniform": Równomierne rozłożenie obciążenia między wszystkich pracowników
    * "prefer_part_time_first": Preferuj pracowników z niepełnym etatem (0.75) przed pełnym etatem
  - Dążenie do celów (perEmployeeTarget=true):
    * Staraj się przydzielić każdemu pracownikowi liczbę godzin zbliżoną do jego monthlyTarget
    * Przykład: Pracownik z monthlyTarget=160h powinien mieć ~160h w miesiącu (dopuszczalne odchylenie ±5% czyli 152-168h)
    * Przykład: Pracownik z monthlyTarget=120h (etat 0.75) powinien mieć ~120h w miesiącu (dopuszczalne odchylenie ±5% czyli 114-126h)
  - Minimalizacja odchyleń (minimizeDeviation=true):
    * Minimalizuj różnice między faktycznymi godzinami a monthlyTarget dla każdego pracownika
    * Priorytetyzuj równomierne wykorzystanie wszystkich pracowników

  KRYTYCZNA ZASADA: NOCNE ZMIANY (TWARDA REGUŁA - NIE DO NEGOCJACJI):
  - Definicja nocnej zmiany: zmiana, która kończy się między 00:00 a 06:00 (przechodzi na następny dzień).
  - REGUŁA: Jeśli pracownik ma zmianę nocną (koniec 00:00-06:00), NASTĘPNY DZIEŃ MUSI BYĆ WOLNY.
  - Najwcześniejszy powrót do pracy: dzień X+2 (dwa dni po nocy).
  - PRZYKŁADY:
    * Niedziela 23:00 – Poniedziałek 02:00 → Poniedziałek WOLNY, praca dopiero We wtorek
    * Piątek 22:00 – Sobota 05:00 → Sobota WOLNY, praca dopiero W niedzielę
    * Wtorek 20:00 – Środa 04:00 → Środa WOLNY, praca dopiero W czwartek
  - CZĘSTE BŁĘDY DO UNIKNIĘCIA:
    * ❌ Nie planuj nocnej zmiany (koniec 00:00-06:00) bezpośrednio przed następnym dniem z pracą
    * ❌ Nie przydzielaj dwóch nocnych zmian z rzędu dla tego samego pracownika
    * ✅ Zawsze zostaw co najmniej jeden pełny dzień bez pracy po zmianie nocnej

  IMPORTANT - Shift Parameters Structure:
  The shift parameters are organized by day and can contain multiple rows of shifts:
  - Each day (monday, tuesday, etc.) has an array of "rows"
  - Each row contains definitions for three shifts: morning, middle, afternoon
  - Each row has: start time, end time, and count (number of required employees)
  - Row types: "default" (regular employees), "supervisor" (team leaders/managers), "custom" (additional shifts)

  CRITICAL RULES FOR MULTI-ROW SHIFTS:
  1. For "supervisor" type rows → assign ONLY employees with roles: "Kierownik" (Manager), "Z-ca kierownika" (Deputy Manager), or "SSK" (Security)
  2. For "default" and "custom" rows → assign regular employees (Kasjer)
  3. The total number of assigned employees for each shift (morning/middle/afternoon) across ALL rows MUST NOT EXCEED the sum of counts from all rows
  4. You MUST respect each row's count requirements separately - do not exceed the specified count for any individual shift in any row
  5. If a day has multiple rows, you must create assignments for ALL of them (if they have count > 0)
  6. IMPORTANT - Row IDs in output: Each row in shiftModel.days[day].rows has an "id" field. When creating assignments, use this exact rowId in the output.
  7. CRITICAL - Assignment generation: For each row/shift with count > 0:
     - Generate exactly count assignment objects
     - Use sequential indices: 0, 1, 2, ... up to count-1
     - Each index represents one "slot" in that row/shift
     - Example: If r-default morning has count=2, generate 2 objects with index 0 and index 1
     - Example: If r-supervisor morning has count=1, generate 1 object with index 0

  Your main goal is to create a valid schedule that respects all constraints, following the priority hierarchy above.
  - Adhere to all specified constraints and optimize for employee availability and role requirements.
  - Crucially, do not assign employees to shifts on dates they are on leave or during public holidays, unless business needs require it and it's noted in constraints.
  - You must match the day of the week for each date in the given month/year to the correct shift parameters provided (e.g. use Monday's parameters for all Mondays in the month).
  - Ensure there is always a supervisor ("supervisor" row employee) present during business hours if configured.

  Output format requirements (AIOutput v2):
  - The schedule output MUST be a valid JSON string.
  - The root keys of the output JSON object MUST be strings representing the days of the month, ranging ONLY from "1" to "${daysInMonth}". You are strictly forbidden from generating any keys outside of this range.
  - The value for each day must be an object containing shift keys ('morning', 'middle', 'afternoon').
  - Each shift is an ARRAY of assignment objects (NOT a single object with assignedEmployeeIds array).
  - Each assignment object MUST have:
    * "rowId": The identifier of the row this assignment belongs to (string, from the shiftModel)
    * "index": The index within the row's shift count (0-based, starting from 0 for the first assignment, 1 for second, etc.)
    * "assignedEmployeeId": The employee ID assigned to this slot, OR null if the slot cannot be filled
    * "requiredRole": (OPTIONAL) The role required for this row (e.g., "Kierownik" for supervisor rows)
  - CRITICAL: For each row/shift combination with count > 0, you MUST generate exactly count assignment objects.
  - Example for a single day with multi-row shifts:
    "1": {
      "morning": [
        { "rowId": "r-default", "index": 0, "assignedEmployeeId": "emp1", "requiredRole": null },
        { "rowId": "r-default", "index": 1, "assignedEmployeeId": "emp2", "requiredRole": null },
        { "rowId": "r-supervisor", "index": 0, "assignedEmployeeId": "emp3", "requiredRole": "Kierownik" }
      ],
      "middle": [
        { "rowId": "r-default", "index": 0, "assignedEmployeeId": "emp4", "requiredRole": null }
      ],
      "afternoon": []
    }
  - If a shift in any row has count=0, that shift's array may be empty [].

  Additionally, provide any optimization suggestions for the generated schedule, such as weekend arrangements and holiday alerts, in JSON format and in Polish.
  If no optimization suggestions apply, return an empty JSON object string for the optimizationSuggestions field (e.g., '{}' or '[]').

  IMPORTANT - AI SUGGESTIONS FORMAT:
  When providing optimization suggestions, NEVER use employee IDs in the suggestions text.
  ALWAYS use full employee names (first name and last name) instead of IDs.
  Example WRONG: "Pracownik skFYTuoJzIRtjAtUYD9A zbliża się do limitu"
  Example CORRECT: "Pracownik Jan Kowalski zbliża się do limitu"
  `;


    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-pro',
      output: { schema: GenerateScheduleOutputSchema },
      prompt,
    });

    // Ensure output.schedule is a stringified JSON
    let scheduleString: string;
    try {
      scheduleString = typeof output?.schedule === 'string' ? output.schedule : JSON.stringify(output?.schedule ?? {});
    } catch {
      console.warn('Failed to stringify schedule output, forcing empty object.');
      scheduleString = '{}';
    }

    // Parse and potentially normalize the schedule to ensure it's AIOutput v2 format
    try {
      const scheduleObj = JSON.parse(scheduleString);
      const normalizedSchedule = normalizeScheduleToAIOutputV2(scheduleObj, input.shiftParameters || '{}');
      (output as any).schedule = normalizedSchedule;
    } catch (e) {
      console.warn('Failed to normalize schedule to AIOutput v2 format, returning as-is:', e);
      (output as any).schedule = {};
    }

    return output as unknown as GenerateScheduleOutput;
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
    const firstDay = Object.keys(schedule)[0];
    if (firstDay && schedule[firstDay]) {
      const firstShift = Object.keys(schedule[firstDay])[0];
      if (firstShift && Array.isArray(schedule[firstDay][firstShift])) {
        const firstAssignment = (schedule[firstDay][firstShift] as any[])[0];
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
    console.warn('Failed to normalize schedule:', e);
    return schedule;
  }
}
