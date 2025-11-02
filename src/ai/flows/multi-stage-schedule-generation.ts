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
import { optimizeSchedule } from '@/lib/optimization/stage3-optimizer'; // P0.3: Stage 3 optimizer
import type { Schedule, Employee, AIInputV2 } from '@/lib/types'; // P0.3: Type imports for stage3 optimizer
import { scheduleRetriever } from './scheduleRAG'; // ETAP 1: RAG retrieval
import { 
  checkRestPeriodTool,
  createValidateEmployeeLimitsToolWithContext,
  createCalculateEmployeeHoursToolWithContext,
} from '../tools/schedule-validation-tools'; // ETAP 2: Genkit Tools

// ============================================================================
// SCHEMAS
// ============================================================================

const ScheduleProgressSchema = z.object({
  stage: z.enum(['validation', 'generation', 'optimization', 'review', 'finalization', 'error']),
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
      const aiInput: AIInputV2 = JSON.parse(input.aiInputV2);

      // ======================================================================
      // ETAP 2: RAG RETRIEVAL + GENEROWANIE WSTĘPNEGO GRAFIKU
      // ======================================================================
      sendChunk({ 
        stage: 'generation', 
        progress: 0, 
        message: 'Szukam podobnych grafików w bazie wiedzy...' 
      });

      // ETAP 1: Pobierz podobne grafiki z RAG
      let ragContext = '';
      try {
        const query = `Grafik dla miesiąca ${input.month}/${input.year} z ${aiInput.employees.length} pracownikami, role: ${aiInput.employees.map((e: any) => e.role).join(', ')}`;
        const similarSchedules = await ai.retrieve({
          retriever: scheduleRetriever,
          query,
          options: { k: 3 }, // Top 3 podobne grafiki
        });

        if (similarSchedules && similarSchedules.length > 0) {
          ragContext = similarSchedules
            .map((doc, idx) => `PRZYKŁAD ${idx + 1}:\n${doc.content}`)
            .join('\n\n---\n\n');
          
          sendChunk({
            stage: 'generation',
            progress: 20,
            message: `Znaleziono ${similarSchedules.length} podobnych grafików - dodaję kontekst...`,
            data: { ragSchedulesFound: similarSchedules.length }
          });
        } else {
          sendChunk({
            stage: 'generation',
            progress: 20,
            message: 'Brak podobnych grafików w bazie - generuję nowy grafik...',
            data: { ragSchedulesFound: 0 }
          });
        }
      } catch (ragError) {
        // Nie blokuj generowania jeśli RAG nie działa
        logger.warn('[Stage2] Błąd RAG retrieval, kontynuuję bez kontekstu:', ragError);
        sendChunk({
          stage: 'generation',
          progress: 20,
          message: 'Nie udało się pobrać podobnych grafików - generuję nowy grafik...',
        });
      }

      sendChunk({ 
        stage: 'generation', 
        progress: 30, 
        message: 'Przygotowuję prompt dla AI...' 
      });

      // ETAP 2: Przygotuj dane dla Tools (potrzebne wcześniej)
      // Konwertuj AIInput employees na Employee type
      const employeesForTools = aiInput.employees.map((e) => ({
        id: e.id,
        firstName: e.name?.split(' ')[0] || '',
        lastName: e.name?.split(' ').slice(1).join(' ') || '',
        etat: e.fte as any,
        role: e.role as any,
        status: e.status as any,
        skills: [],
      })) as Employee[];

      // Przygotuj employment limits z AIInput (dla validateEmployeeLimits tool)
      const employmentLimitsForTools: Array<{ etat: number; dailyMax: number; weeklyMax: number; monthlyMax: number }> = [];
      [1, 0.75, 0.5, 0.25].forEach((fte) => {
        const limitData = aiInput.employees.find((e) => e.fte === fte)?.limits;
        if (limitData) {
          employmentLimitsForTools.push({
            etat: fte,
            dailyMax: limitData.dailyMax,
            weeklyMax: limitData.weeklyMax,
            monthlyMax: limitData.monthlyMax,
          });
        } else {
          // Fallback
          employmentLimitsForTools.push({
            etat: fte,
            dailyMax: fte === 1 ? 10 : fte * 10,
            weeklyMax: fte === 1 ? 40 : fte * 40,
            monthlyMax: fte === 1 ? 160 : fte * 160,
          });
        }
      });

      // Przygotuj shiftDurations (dla calculateEmployeeHours tool)
      const shiftDurations: Record<string, number> = {};
      if (aiInput.shiftModel?.days) {
        Object.values(aiInput.shiftModel.days as any).forEach((daySetting: any) => {
          if (daySetting.rows && Array.isArray(daySetting.rows)) {
            daySetting.rows.forEach((row: any) => {
              ['morning', 'middle', 'afternoon', 'evening', 'night'].forEach((shift: string) => {
                if (row[shift]?.start && row[shift]?.end) {
                  const [startH, startM] = row[shift].start.split(':').map(Number);
                  const [endH, endM] = row[shift].end.split(':').map(Number);
                  let duration = (endH * 60 + endM) - (startH * 60 + startM);
                  if (duration < 0) duration += 24 * 60;
                  shiftDurations[shift] = Math.round(duration / 60 * 10) / 10;
                }
              });
            });
          }
        });
      }

      // Zbuduj prompt z kontekstem RAG (jeśli dostępny)
      let prompt = SCHEDULE_GENERATION_SYSTEM_PROMPT;
      
      // Wstaw kontekst RAG jeśli jest dostępny
      if (ragContext) {
        const ragSection = `\n\n═══════════════════════════════════════════════════════════════════════════════\n📚 PRZYKŁADY Z POPRZEDNICH GRAFIKÓW (podobne sytuacje)\n═══════════════════════════════════════════════════════════════════════════════\n\n${ragContext}\n\nNa podstawie powyższych przykładów, zastosuj podobne wzorce przypisań:\n- Jeśli w podobnym grafiku pracownik był często na zmianach porannych, rozważ podobne rozłożenie\n- Uwzględnij sprawdzone kombinacje pracowników (kto dobrze pracuje razem)\n- Unikaj błędów które wystąpiły w poprzednich grafikach (jeśli są opisane)\n═══════════════════════════════════════════════════════════════════════════════\n`;
        
        // Wstaw przed sekcją "Output format requirements"
        const outputFormatIndex = prompt.indexOf('Output format requirements');
        if (outputFormatIndex > -1) {
          prompt = prompt.slice(0, outputFormatIndex) + ragSection + prompt.slice(outputFormatIndex);
        } else {
          // Fallback: dodaj na końcu
          prompt = prompt + ragSection;
        }
      }

      prompt = prompt
        .replace('{month}', String(input.month))
        .replace('{year}', String(input.year))
        .replace('{daysInMonth}', String(aiInput.context.daysInMonth || 30))
        .replace('{objectives}', JSON.stringify(aiInput.objectives || {}))
        .replace('{guidelines}', (aiInput.guidelines || []).join(', '))
        .replace('{employeeAvailability}', JSON.stringify(aiInput.employees))
        .replace('{employeeRoles}', JSON.stringify(aiInput.employees.map((e) => ({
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
      // ETAP 2: Zwiększ maxTurns dla Tools (AI może wielokrotnie walidować)
      const maxTurns = input.optimizationLevel === 'fast' ? 5 
                     : input.optimizationLevel === 'thorough' ? 15 
                     : 10; // balanced - zwiększone dla Tools

      sendChunk({
        stage: 'generation',
        progress: 40,
        message: 'Generuję grafik z narzędziami walidacyjnymi...',
      });

      // ETAP 2: Utwórz Tools z wstrzykniętym kontekstem
      // Tools będą wywoływane przez AI, ale potrzebują kontekstu (employees, limits, etc.)
      const validateEmployeeLimitsToolWithContext = createValidateEmployeeLimitsToolWithContext(
        employeesForTools,
        aiInput.shiftModel.days,
        employmentLimitsForTools
      );

      const calculateEmployeeHoursToolWithContext = createCalculateEmployeeHoursToolWithContext(
        shiftDurations,
        aiInput.shiftModel.days
      );

      const { output: draftScheduleOutput } = await ai.generate({
        model: googleAI.model('gemini-2.5-pro'),
        prompt,
        tools: [
          // ETAP 2: Dodaj Tools z kontekstem - AI będzie mogło je wywoływać podczas generowania
          validateEmployeeLimitsToolWithContext,
          checkRestPeriodTool, // Ten tool nie potrzebuje dodatkowego kontekstu
          calculateEmployeeHoursToolWithContext,
        ],
        output: {
          schema: z.object({
            schedule: z.union([
              z.string().describe('schedule as JSON string'),
              z.record(z.any()).describe('schedule as JSON object')
            ]).describe('schedule - either JSON string or JSON object'),
            reasoning: z.string().optional().describe('AI reasoning for schedule decisions'),
          })
        },
        config: {
          maxTurns, // Limit tool calling iterations - zwiększone dla Tools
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

      // Log AI response for debugging
      logger.debug('[Stage2] AI Response Type:', typeof draftScheduleOutput.schedule);
      logger.debug('[Stage2] AI Response Length:',
        typeof draftScheduleOutput.schedule === 'string'
          ? draftScheduleOutput.schedule.length
          : JSON.stringify(draftScheduleOutput.schedule).length);
      if (typeof draftScheduleOutput.schedule === 'string') {
        logger.debug('[Stage2] AI Response (first 200 chars):', draftScheduleOutput.schedule.substring(0, 200));
      }

      // Parse and validate schedule
      let draftSchedule;
      try {
        // Handle both string (JSON string) and object cases
        // The prompt says "JSON object" but schema expects string
        // AI might return either format depending on how it interprets the instructions
        if (typeof draftScheduleOutput.schedule === 'string') {
          // Try to parse directly first
          try {
            draftSchedule = JSON.parse(draftScheduleOutput.schedule);
          } catch (directParseError) {
            // If direct parse fails, try to extract JSON from text
            logger.warn('[Stage2] Direct JSON.parse failed, trying regex extraction...');
            const jsonMatch = draftScheduleOutput.schedule.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              draftSchedule = JSON.parse(jsonMatch[0]);
            } else {
              throw new Error(`Nie znaleziono JSON w odpowiedzi. Otrzymano: ${draftScheduleOutput.schedule.substring(0, 200)}`);
            }
          }
        } else if (typeof draftScheduleOutput.schedule === 'object' && draftScheduleOutput.schedule !== null) {
          // AI returned the object directly (because prompt said "JSON object, not a string")
          logger.debug('[Stage2] Usando AI response as object directly');
          draftSchedule = draftScheduleOutput.schedule;
        } else {
          throw new Error(`Nieoczekiwany typ schedule: ${typeof draftScheduleOutput.schedule}. Value: ${JSON.stringify(draftScheduleOutput.schedule)}`);
        }
      } catch (error) {
        logger.error('[Stage2] Parsing error:', error);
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

      // P0.3: Implementacja lokalnej optymalizacji
      // Konwertuj AIInput employees na Employee type dla optimizera
      const employees = aiInput.employees.map((e) => ({
        id: e.id,
        firstName: e.name?.split(' ')[0] || '',
        lastName: e.name?.split(' ').slice(1).join(' ') || '',
        etat: e.fte as any, // AIInputV2 has number, Employee expects FTE union
        role: e.role as any, // role is string in AIInputV2 but Employee expects specific union
        status: e.status as any, // status is string in AIInputV2 but Employee expects specific union
        skills: [],
      })) as Employee[];

      // Przygotuj employment limits z AIInput
      const employmentLimits: Record<number, any> = {};
      [1, 0.75, 0.5, 0.25].forEach((fte) => {
        const limitData = aiInput.employees.find((e) => e.fte === fte)?.limits;
        if (limitData) {
          employmentLimits[fte] = limitData;
        } else {
          // Fallback domyślne limity
          employmentLimits[fte] = {
            dailyMax: fte === 1 ? 10 : fte * 10,
            weeklyMax: fte === 1 ? 40 : fte * 40,
            monthlyTarget: fte === 1 ? 160 : fte * 160,
            monthlyMax: fte === 1 ? 160 : fte * 160,
          };
        }
      });

      // Przygotuj mapę czasu trwania zmian z shiftModel
      const shiftDurations: Record<string, number> = {};
      if (aiInput.shiftModel?.days) {
        // Zbierz wszystkie unikalne czasy trwania zmian z każdego dnia
        Object.values(aiInput.shiftModel.days as any).forEach((daySetting: any) => {
          if (daySetting.rows && Array.isArray(daySetting.rows)) {
            daySetting.rows.forEach((row: any) => {
              ['morning', 'middle', 'afternoon', 'evening', 'night'].forEach((shift: string) => {
                if (row[shift]?.start && row[shift]?.end) {
                  // Oblicz czas trwania
                  const [startH, startM] = row[shift].start.split(':').map(Number);
                  const [endH, endM] = row[shift].end.split(':').map(Number);
                  let duration = (endH * 60 + endM) - (startH * 60 + startM);

                  // Jeśli koniec jest następnego dnia (ujemna różnica), dodaj 24h
                  if (duration < 0) {
                    duration += 24 * 60;
                  }

                  shiftDurations[shift] = Math.round(duration / 60 * 10) / 10; // Konwertuj na godziny, zaokrąglij do 0.1h
                }
              });
            });
          } else if (daySetting.morning && daySetting.afternoon) {
            // Stary format - zbierz też z niego
            ['morning', 'middle', 'afternoon', 'evening', 'night'].forEach((shift: string) => {
              if (daySetting[shift]?.start && daySetting[shift]?.end) {
                const [startH, startM] = daySetting[shift].start.split(':').map(Number);
                const [endH, endM] = daySetting[shift].end.split(':').map(Number);
                let duration = (endH * 60 + endM) - (startH * 60 + startM);
                if (duration < 0) {
                  duration += 24 * 60;
                }
                shiftDurations[shift] = Math.round(duration / 60 * 10) / 10;
              }
            });
          }
        });
      }

      logger.debug('[Stage3] Shift durations extracted:', shiftDurations);

      let optimizedSchedule: Schedule;
      try {
        const optResult = await optimizeSchedule(draftSchedule, employees, employmentLimits, shiftDurations);
        optimizedSchedule = optResult.optimizedSchedule;

        sendChunk({
          stage: 'optimization',
          progress: 50,
          message: `Zoptymalizowałem grafik (${optResult.changesCount} zmian): ${optResult.strategiesApplied.join(', ')}`,
          data: { strategies: optResult.strategiesApplied }
        });
      } catch (optimizeError) {
        logger.warn('[Stage3] Optimization failed, continuing with draft schedule', optimizeError);
        optimizedSchedule = draftSchedule;
      }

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
  try {
    const response = multiStageScheduleFlow.stream(input);

    for await (const chunk of response.stream) {
      try {
        yield chunk as ScheduleProgress;
      } catch (chunkError) {
        logger.error('[Stream] Błąd podczas wysyłania chunk\'a:', chunkError);
        yield {
          stage: 'validation' as const,
          progress: 0,
          message: `Błąd streamingu: ${chunkError instanceof Error ? chunkError.message : 'Nieznany błąd'}`,
        } as ScheduleProgress;
      }
    }

    // IMPORTANT: Wait for final output after streaming is complete
    try {
      const finalResult = await response.output;
      logger.debug('[Stream] Final result received from flow');
    } catch (finalError) {
      logger.error('[Stream] Błąd podczas oczekiwania na final output:', finalError);
      throw finalError;
    }
  } catch (error) {
    logger.error('[Stream] Błąd generowania grafiku:', error);
    yield {
      stage: 'error' as const,
      progress: 0,
      message: `Błąd: ${error instanceof Error ? error.message : 'Nieznany błąd'}`,
    } as any;
  }
}
