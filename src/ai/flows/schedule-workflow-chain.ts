'use server';

/**
 * @fileOverview Workflow chain for schedule generation with validation and auto-fix
 *
 * This implements a 3-step chain:
 * 1. Generate raw schedule (Gemini Pro)
 * 2. Validate schedule (existing validator)
 * 3. Auto-fix errors if found (Gemini Pro)
 *
 * Example usage in Genkit workflow chains - similar to n8n but simpler.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {generateSchedule, type GenerateScheduleInput, type GenerateScheduleOutput} from './ai-schedule-generation';
import { logger } from '@/lib/logger';

// Input schema for workflow chain
const ScheduleWorkflowInputSchema = z.object({
  scheduleInput: z.any().describe('Original schedule generation input'),
  maxRetries: z.number().optional().default(2).describe('Max number of auto-fix attempts'),
  enableAutoFix: z.boolean().optional().default(true).describe('Enable automatic error fixing'),
});

// Output schema for workflow chain
const ScheduleWorkflowOutputSchema = z.object({
  schedule: z.string(),
  optimizationSuggestions: z.string().optional(),
  validationScore: z.number().describe('Validation score (0-100)'),
  wasAutoFixed: z.boolean().describe('Whether schedule was auto-fixed'),
  fixAttempts: z.number().describe('Number of fix attempts made'),
  errors: z.array(z.string()).optional().describe('Remaining errors (if any)'),
});

export type ScheduleWorkflowInput = z.infer<typeof ScheduleWorkflowInputSchema>;
export type ScheduleWorkflowOutput = z.infer<typeof ScheduleWorkflowOutputSchema>;

/**
 * WORKFLOW CHAIN: Generate → Validate → Auto-fix
 *
 * This is an example of Genkit's multi-step flow capabilities.
 * Similar to n8n, but simpler and integrated into code.
 */
export const scheduleWorkflowChain = ai.defineFlow(
  {
    name: 'scheduleWorkflowChain',
    inputSchema: ScheduleWorkflowInputSchema,
    outputSchema: ScheduleWorkflowOutputSchema,
  },
  async (input) => {
  let schedule: string = '';
    let suggestions: string | undefined = '';
    let fixAttempts = 0;
    let validationScore = 0;
    let errors: string[] = [];

    // STEP 1: Generate initial schedule
  logger.debug('[Workflow Chain] Step 1: Generating initial schedule...');
    const rawSchedule = await generateSchedule(input.scheduleInput as GenerateScheduleInput);
    schedule = typeof rawSchedule.schedule === 'string'
      ? rawSchedule.schedule
      : JSON.stringify(rawSchedule.schedule);
    suggestions = rawSchedule.optimizationSuggestions;

    // STEP 2: Validate schedule
  logger.debug('[Workflow Chain] Step 2: Validating schedule...');
    const validation = await validateScheduleSimple(schedule, input.scheduleInput);
    validationScore = validation.score;
    errors = validation.errors;

    // STEP 3: Auto-fix if enabled and errors found
    if (input.enableAutoFix && errors.length > 0 && fixAttempts < input.maxRetries!) {
  logger.debug(`[Workflow Chain] Step 3: Auto-fixing ${errors.length} errors...`);

      while (fixAttempts < input.maxRetries! && errors.length > 0) {
        fixAttempts++;

        // Call AI to fix errors
        const fixedSchedule = await autoFixScheduleErrors(
          schedule,
          errors,
          input.scheduleInput
        );

        schedule = fixedSchedule.schedule;

        // Re-validate
        const revalidation = await validateScheduleSimple(schedule, input.scheduleInput);
        validationScore = revalidation.score;
        errors = revalidation.errors;

  logger.debug(`[Workflow Chain] Fix attempt ${fixAttempts}: ${errors.length} errors remaining`);

        // Stop if validation score is good enough
        if (validationScore >= 90) break;
      }
    }

    return {
      schedule,
      optimizationSuggestions: suggestions,
      validationScore,
      wasAutoFixed: fixAttempts > 0,
      fixAttempts,
      errors: errors.length > 0 ? errors : undefined,
    };
  }
);

/**
 * Simple validation function (placeholder for now)
 * In production, this should call the existing validator
 */
async function validateScheduleSimple(
  scheduleJson: string,
  context: any
): Promise<{ score: number; errors: string[] }> {
  try {
    const schedule = JSON.parse(scheduleJson);
    const errors: string[] = [];

    // Basic validation checks
    const daysInMonth = context.daysInMonth || 31;
    const scheduleKeys = Object.keys(schedule);

    // Check if all days are present
    for (let day = 1; day <= daysInMonth; day++) {
      if (!scheduleKeys.includes(String(day))) {
        errors.push(`Missing day ${day}`);
      }
    }

    // Check if any invalid days (> daysInMonth)
    scheduleKeys.forEach(day => {
      const dayNum = parseInt(day);
      if (dayNum > daysInMonth) {
        errors.push(`Invalid day ${day} (month has only ${daysInMonth} days)`);
      }
    });

    // Calculate score (simple: 100 - (errors * 10))
    const score = Math.max(0, 100 - (errors.length * 10));

    return { score, errors };
  } catch (error) {
    return {
      score: 0,
      errors: [`Invalid JSON: ${error instanceof Error ? error.message : 'Unknown error'}`]
    };
  }
}

/**
 * Auto-fix schedule errors using AI
 */
async function autoFixScheduleErrors(
  scheduleJson: string,
  errors: string[],
  context: any
): Promise<{ schedule: string }> {
  const AutoFixOutputSchema = z.object({
    schedule: z.string().describe('The fixed schedule as JSON string'),
    fixesApplied: z.string().describe('Description of fixes applied (in Polish)'),
  });

  const prompt = `Jesteś ekspertem od naprawiania błędów w grafikach pracy.

OBECNY GRAFIK (z błędami):
${scheduleJson}

ZNALEZIONE BŁĘDY:
${errors.map((err, i) => `${i + 1}. ${err}`).join('\n')}

KONTEKST:
- Miesiąc: ${context.month}/${context.year}
- Dni w miesiącu: ${context.daysInMonth}

Twoje zadanie:
1. Napraw wszystkie wymienione błędy
2. Zachowaj strukturę JSON: {"1": {"morning": {"assignedEmployeeIds": [...]}, ...}, ...}
3. NIE zmieniaj niczego poza naprawą błędów
4. Zwróć poprawiony grafik

Pamiętaj:
- Klucze dni to stringi "1" do "${context.daysInMonth}"
- Każdy dzień ma: morning, middle, afternoon
- Każda zmiana ma: assignedEmployeeIds (array of strings)
`;

  const {output} = await ai.generate({
    model: 'googleai/gemini-2.5-pro',
    output: {schema: AutoFixOutputSchema},
    prompt,
  });

  return { schedule: output!.schedule };
}

/**
 * Example usage (not exported, just for documentation):
 *
 * const result = await scheduleWorkflowChain({
 *   scheduleInput: {
 *     month: '10',
 *     year: '2025',
 *     employeeAvailability: '...',
 *     // ... other params
 *   },
 *   maxRetries: 2,
 *   enableAutoFix: true
 * });
 *
 * console.log(`Validation score: ${result.validationScore}%`);
 * console.log(`Was auto-fixed: ${result.wasAutoFixed}`);
 * console.log(`Fix attempts: ${result.fixAttempts}`);
 * if (result.errors) {
 *   console.log(`Remaining errors: ${result.errors.join(', ')}`);
 * }
 */
