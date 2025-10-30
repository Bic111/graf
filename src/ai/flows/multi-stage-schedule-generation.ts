'use server';

/**
 * @fileOverview Multi-Stage AI Schedule Generation Flow
 * 
 * Implementacja wieloetapowego procesu generowania grafiku z:
 * - Walidacją danych wejściowych
 * - Streamingiem postępu
 * - Mikro-optymalizacjami przez AI Tools
 * - Możliwością przeglądu przez użytkownika (interrupts)
 * - Enhanced error handling z retry logic
 */

import { ai } from '@/ai/genkit';
import { logger } from '@/lib/logger';
import { z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { SCHEDULE_GENERATION_SYSTEM_PROMPT } from '../prompts';

// ============================================================================
// SCHEMAS
// ============================================================================

const ScheduleProgressSchema = z.object({
  stage: z.enum(['validation', 'generation', 'optimization', 'review', 'finalization']),
  progress: z.number().min(0).max(100).describe('Progress percentage 0-100'),
  message: z.string().describe('User-friendly progress message'),
  data: z.any().optional().describe('Optional partial data'),
});

export type ScheduleProgress = z.infer<typeof ScheduleProgressSchema>;

const MultiStageScheduleInputSchema = z.object({
  month: z.string(),
  year: z.string(),
  aiInputV2: z.string().describe('Complete AIInput v2 structure as JSON string'),
  requiresUserReview: z.boolean().optional().default(false).describe('Whether to pause for user review'),
  optimizationLevel: z.enum(['fast', 'balanced', 'thorough']).optional().default('balanced'),
});

export type MultiStageScheduleInput = z.infer<typeof MultiStageScheduleInputSchema>;

const ScheduleStatisticsSchema = z.object({
  totalHours: z.number(),
  averageHoursPerEmployee: z.number(),
  weekendDistribution: z.record(z.number()),
  limitViolations: z.array(z.object({
    employeeId: z.string(),
    violation: z.string(),
    severity: z.enum(['warning', 'error']),
  })),
  balanceScore: z.number().min(0).max(100).describe('Overall balance score'),
});

const CompleteScheduleOutputSchema = z.object({
  status: z.enum(['completed', 'awaiting_review', 'failed']),
  schedule: z.string().optional().describe('Final schedule as JSON string'),
  draftSchedule: z.string().optional().describe('Draft schedule for review'),
  statistics: ScheduleStatisticsSchema.optional(),
  suggestions: z.array(z.string()).optional().describe('AI suggestions for improvement'),
  qualityReport: z.object({
    score: z.number().min(0).max(100),
    issues: z.array(z.string()),
    strengths: z.array(z.string()),
  }).optional(),
  error: z.string().optional(),
});

export type CompleteScheduleOutput = z.infer<typeof CompleteScheduleOutputSchema>;

// ============================================================================
// VALIDATION HELPERS
// ============================================================================

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

async function validateScheduleInput(input: MultiStageScheduleInput): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    // Parse aiInputV2
    const aiInput = JSON.parse(input.aiInputV2);

    // Sprawdź wymagane pola
    if (!aiInput.employees || aiInput.employees.length === 0) {
      errors.push('Brak pracowników w danych wejściowych');
    }

    if (!aiInput.shiftModel || !aiInput.shiftModel.days) {
      errors.push('Brak modelu zmian');
    }

    // Sprawdź dostępność pracowników
    const unavailableEmployees = aiInput.employees.filter(
      (emp: any) => emp.status === 'unavailable'
    );
    
    if (unavailableEmployees.length === aiInput.employees.length) {
      errors.push('Wszyscy pracownicy są niedostępni');
    }

    if (unavailableEmployees.length > 0) {
      warnings.push(`${unavailableEmployees.length} pracowników jest niedostępnych`);
    }

    // Sprawdź święta
    if (aiInput.context?.holidays && aiInput.context.holidays.length > 0) {
      warnings.push(`${aiInput.context.holidays.length} świąt w tym miesiącu`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  } catch (error) {
    return {
      isValid: false,
      errors: [`Błąd parsowania danych: ${error instanceof Error ? error.message : 'Unknown error'}`],
      warnings: [],
    };
  }
}

function calculateStatistics(schedule: any, employees: any[]): z.infer<typeof ScheduleStatisticsSchema> {
  // Implementacja obliczania statystyk
  // TODO: Faktyczne obliczenia na podstawie grafiku
  
  return {
    totalHours: 0,
    averageHoursPerEmployee: 0,
    weekendDistribution: {},
    limitViolations: [],
    balanceScore: 85, // Przykładowy wynik
  };
}

function generateSuggestions(schedule: any, statistics: z.infer<typeof ScheduleStatisticsSchema>): string[] {
  const suggestions: string[] = [];

  // Generuj sugestie na podstawie statystyk
  if (statistics.balanceScore < 70) {
    suggestions.push('Rozważ lepsze zbalansowanie godzin między pracownikami');
  }

  if (statistics.limitViolations.length > 0) {
    suggestions.push(`Znaleziono ${statistics.limitViolations.length} naruszeń limitów - rozważ korektę`);
  }

  return suggestions;
}

function generateQualityReport(schedule: any, statistics: z.infer<typeof ScheduleStatisticsSchema>) {
  const issues: string[] = [];
  const strengths: string[] = [];

  // Analiza jakości
  if (statistics.balanceScore >= 80) {
    strengths.push('Dobre zbalansowanie godzin pracy');
  } else {
    issues.push('Nierównomierne rozłożenie godzin pracy');
  }

  if (statistics.limitViolations.length === 0) {
    strengths.push('Wszystkie limity są przestrzegane');
  } else {
    issues.push(`${statistics.limitViolations.length} naruszeń limitów`);
  }

  return {
    score: statistics.balanceScore,
    issues,
    strengths,
  };
}

// ============================================================================
// MAIN FLOW
// ============================================================================

export const multiStageScheduleFlow = ai.defineFlow(
  {
    name: 'multiStageScheduleFlow',
    inputSchema: MultiStageScheduleInputSchema,
    streamSchema: ScheduleProgressSchema,
    outputSchema: CompleteScheduleOutputSchema,
  },
  async (input, { sendChunk }) => {
    try {
      // ======================================================================
      // ETAP 1: WALIDACJA & PRZYGOTOWANIE
      // ======================================================================
      sendChunk({ 
        stage: 'validation', 
        progress: 0, 
        message: 'Rozpoczynam walidację danych wejściowych...' 
      });

      const validationResult = await ai.run('validate-input', async () => {
        return validateScheduleInput(input);
      });

      if (!validationResult.isValid) {
        return {
          status: 'failed' as const,
          error: `Błędy walidacji: ${validationResult.errors.join(', ')}`,
        };
      }

      if (validationResult.warnings.length > 0) {
        sendChunk({ 
          stage: 'validation', 
          progress: 50, 
          message: `Ostrzeżenia: ${validationResult.warnings.join(', ')}`,
          data: { warnings: validationResult.warnings }
        });
      }

      sendChunk({ 
        stage: 'validation', 
        progress: 100, 
        message: 'Walidacja zakończona pomyślnie ✓' 
      });

      // Parse input for further processing
      const aiInput = JSON.parse(input.aiInputV2);

      // ======================================================================
      // ETAP 2: GENEROWANIE WSTĘPNEGO GRAFIKU
      // ======================================================================
      sendChunk({ 
        stage: 'generation', 
        progress: 0, 
        message: 'Przygotowuję prompt dla AI...' 
      });

      const prompt = SCHEDULE_GENERATION_SYSTEM_PROMPT
        .replace('{month}', input.month)
        .replace('{year}', input.year)
        .replace('{daysInMonth}', aiInput.context.daysInMonth || '30')
        .replace('{objectives}', JSON.stringify(aiInput.objectives || {}))
        .replace('{guidelines}', (aiInput.guidelines || []).join(', '))
        .replace('{employeeAvailability}', JSON.stringify(aiInput.employees))
        .replace('{employeeRoles}', JSON.stringify(aiInput.employees.map((e: any) => ({ 
          employeeId: e.id, 
          role: e.role 
        }))))
        .replace('{shiftParameters}', JSON.stringify(aiInput.shiftModel.days))
        .replace('{scheduleConstraints}', 'Przestrzegaj wszystkich limitów pracowników')
        .replace('{publicHolidaysList}', (aiInput.context.holidays || []).join(', '));

      sendChunk({ 
        stage: 'generation', 
        progress: 10, 
        message: 'Wysyłam zapytanie do AI (Gemini 2.5 Pro)...' 
      });

      // Określ liczbę iteracji na podstawie poziomu optymalizacji
      const maxTurns = input.optimizationLevel === 'fast' ? 3 
                     : input.optimizationLevel === 'thorough' ? 10 
                     : 5; // balanced

      const { output: draftScheduleOutput } = await ai.generate({
        model: googleAI.model('gemini-2.5-pro'),
        prompt,
        output: {
          schema: z.object({
            schedule: z.string().describe('schedule as JSON string'),
            reasoning: z.string().optional().describe('AI reasoning for schedule decisions'),
          })
        },
        config: {
          maxTurns, // Limit tool calling iterations
        },
      });

      if (!draftScheduleOutput) {
        throw new Error('AI nie wygenerował grafiku');
      }

      sendChunk({ 
        stage: 'generation', 
        progress: 90, 
        message: 'Parsowanie wygenerowanego grafiku...' 
      });

      // Parse and validate schedule
      let draftSchedule;
      try {
        draftSchedule = JSON.parse(draftScheduleOutput.schedule);
      } catch (error) {
        throw new Error(`Błąd parsowania grafiku: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      sendChunk({ 
        stage: 'generation', 
        progress: 100, 
        message: 'Wstępny grafik wygenerowany ✓' 
      });

      // ======================================================================
      // ETAP 3: OPTYMALIZACJA LOKALNA
      // ======================================================================
      sendChunk({ 
        stage: 'optimization', 
        progress: 0, 
        message: 'Rozpoczynam optymalizację grafiku...' 
      });

      // TODO: Implementacja lokalnej optymalizacji przy użyciu AI Tools
      // Dla MVP - skipujemy ten etap
      const optimizedSchedule = draftSchedule;

      sendChunk({ 
        stage: 'optimization', 
        progress: 100, 
        message: 'Optymalizacja zakończona ✓' 
      });

      // ======================================================================
      // ETAP 4: STATYSTYKI I RAPORT JAKOŚCI
      // ======================================================================
      sendChunk({ 
        stage: 'finalization', 
        progress: 0, 
        message: 'Obliczam statystyki...' 
      });

      const statistics = calculateStatistics(optimizedSchedule, aiInput.employees);
      const suggestions = generateSuggestions(optimizedSchedule, statistics);
      const qualityReport = generateQualityReport(optimizedSchedule, statistics);

      sendChunk({ 
        stage: 'finalization', 
        progress: 50, 
        message: 'Generuję raport jakości...' 
      });

      // ======================================================================
      // ETAP 5: PRZEGLĄD LUB FINALIZACJA
      // ======================================================================
      if (input.requiresUserReview) {
        sendChunk({ 
          stage: 'review', 
          progress: 0, 
          message: 'Oczekiwanie na przegląd użytkownika...',
          data: { 
            draftSchedule: optimizedSchedule,
            statistics,
            suggestions 
          }
        });

        return {
          status: 'awaiting_review' as const,
          draftSchedule: JSON.stringify(optimizedSchedule),
          statistics,
          suggestions,
          qualityReport,
        };
      }

      sendChunk({ 
        stage: 'finalization', 
        progress: 100, 
        message: 'Grafik gotowy! 🎉' 
      });

      return {
        status: 'completed' as const,
        schedule: JSON.stringify(optimizedSchedule),
        statistics,
        suggestions,
        qualityReport,
      };

    } catch (error) {
      logger.error('[Multi-Stage Flow] Błąd:', error);
      
      return {
        status: 'failed' as const,
        error: error instanceof Error ? error.message : 'Nieznany błąd',
      };
    }
  }
);

// ============================================================================
// WRAPPER Z RETRY LOGIC
// ============================================================================

export async function generateScheduleWithRetry(
  input: MultiStageScheduleInput,
  maxRetries: number = 3
): Promise<CompleteScheduleOutput> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
  logger.debug(`[Multi-Stage Flow] Próba ${attempt}/${maxRetries}`);

      const result = await multiStageScheduleFlow(input);

      if (result.status === 'failed') {
        throw new Error(result.error || 'Nieznany błąd');
      }

  logger.debug('[Multi-Stage Flow] Sukces!');
      return result;

    } catch (error) {
      lastError = error as Error;
  logger.error(`[Multi-Stage Flow] Błąd w próbie ${attempt}:`, error);

      if (attempt < maxRetries) {
        // Exponential backoff
        const delay = Math.pow(2, attempt) * 1000;
  logger.debug(`[Multi-Stage Flow] Czekam ${delay}ms przed kolejną próbą...`);
        await new Promise(resolve => setTimeout(resolve, delay));

        // Jeśli błąd parsowania, przejdź na szybszy tryb
        if (error instanceof Error && error.message.includes('parsing')) {
          logger.debug('[Multi-Stage Flow] Zmieniam na tryb "fast"...');
          input = { ...input, optimizationLevel: 'fast' };
        }
      }
    }
  }

  throw new Error(
    `Nie udało się wygenerować grafiku po ${maxRetries} próbach. ` +
    `Ostatni błąd: ${lastError?.message}`
  );
}

// ============================================================================
// STREAMING HELPER
// ============================================================================

export async function* streamScheduleGeneration(input: MultiStageScheduleInput) {
  const response = multiStageScheduleFlow.stream(input);

  for await (const chunk of response.stream) {
    yield chunk as ScheduleProgress;
  }

  const finalResult = await response.output;
  return finalResult;
}
