'use server';

/**
 * @fileOverview An AI agent that provides schedule optimization suggestions.
 *
 * - aiOptimizationSuggestions - A function that generates schedule optimization suggestions.
 * - AiOptimizationSuggestionsInput - The input type for the aiOptimizationSuggestions function.
 * - AiOptimizationSuggestionsOutput - The return type for the aiOptimizationSuggestions function.
 */

import { logger } from '@/lib/logger';
import {ai, createGenkitWithApiKey} from '@/ai/genkit';
import {genkit, type GenkitOptions} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';
import {z} from 'genkit';
import { loadApiKey } from '@/lib/ai-guidelines';

const AiOptimizationSuggestionsInputSchema = z.object({
  scheduleData: z
    .string()
    .describe(
      'The current schedule data, including shifts and employee assignments.'
    ),
  employeeData: z
    .string()
    .describe('The data of all employees, including their roles and skills.'),
  configurationParameters: z
    .string()
    .describe(
      'Schedule configuration parameters, such as shift times and employee counts for each day of the week.'
    ),
  laborRegulations: z
    .string()
    .describe('Relevant labor regulations that must be adhered to.'),
  apiKey: z.string().optional().describe('Optional Google AI API key.'),
});
export type AiOptimizationSuggestionsInput = z.infer<
  typeof AiOptimizationSuggestionsInputSchema
>;

const AiOptimizationSuggestionsOutputSchema = z.object({
  suggestions: z
    .array(z.string())
    .describe(
      'A list of suggestions for optimizing the schedule, such as weekend arrangements and holiday alerts.'
    ),
  complianceAlerts: z
    .array(z.string())
    .describe(
      'A list of alerts regarding potential compliance issues with labor regulations.'
    ),
});
export type AiOptimizationSuggestionsOutput = z.infer<
  typeof AiOptimizationSuggestionsOutputSchema
>;

export async function aiOptimizationSuggestions(
  input: AiOptimizationSuggestionsInput
): Promise<AiOptimizationSuggestionsOutput> {
  return aiOptimizationSuggestionsFlow(input);
}


const aiOptimizationSuggestionsFlow = ai.defineFlow(
  {
    name: 'aiOptimizationSuggestionsFlow',
    inputSchema: AiOptimizationSuggestionsInputSchema,
    outputSchema: AiOptimizationSuggestionsOutputSchema,
  },
  async input => {
    const { apiKey, ...promptData } = input;

    let aiInstance = ai; // Use the global instance by default

    // Jeśli klucz API jest podany, użyj go
    let keyToUse = apiKey;

    // Jeśli nie ma klucza w input, spróbuj załadować z Firestore
    if (!keyToUse) {
      try {
        keyToUse = await loadApiKey() || undefined;
        logger.debug('[AI Optimization] Klucz API załadowany z Firestore:', !!keyToUse);
      } catch (e) {
        logger.warn('[AI Optimization] Nie udało się załadować klucza z Firestore:', e);
      }
    }

    // Jeśli mamy klucz API, utwórz nową instancję Genkit
    if (keyToUse) {
      aiInstance = createGenkitWithApiKey(keyToUse);
    }
    
    const {output} = await aiInstance.generate({
      model: 'googleai/gemini-2.5-flash',
      output: {schema: AiOptimizationSuggestionsOutputSchema},
      config: {
        temperature: 0.3, // Trochę kreatywności
        maxOutputTokens: 1024, // Krótkie odpowiedzi
        topP: 0.9,
      },
      prompt: `You are an AI assistant designed to provide schedule optimization suggestions based on the provided schedule data, employee data, configuration parameters, and labor regulations. Your output must be in Polish.

      Analyze the provided data and generate a list of suggestions to improve the schedule, focusing on aspects like weekend arrangements, holiday coverage, and overall employee satisfaction.  Also, identify any potential compliance issues with the labor regulations and generate corresponding alerts.

    Current Schedule Data: ${promptData.scheduleData}
    Employee Data: ${promptData.employeeData}
    Configuration Parameters: ${promptData.configurationParameters}
    Labor Regulations: ${promptData.laborRegulations}

    Suggestions should be clear, concise, and actionable, and in Polish.
    Compliance alerts should clearly state the potential violation and the relevant regulation, and be in Polish.

    Output should be structured as a JSON object with 'suggestions' and 'complianceAlerts' fields.  The 'suggestions' field should be a list of strings with optimization suggestions. The 'complianceAlerts' field should be a list of strings with compliance alerts.
    `,
    });
    return output!;
  }
);
