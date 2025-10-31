/**
 * ⚠️ DEPRECATED: Legacy Single-Stage Schedule Workflow Chain
 * 
 * This file contains the OLD single-stage workflow implementation.
 * It is kept for backward compatibility and as a fallback while the new
 * multi-stage flow is being validated in production.
 * 
 * DO NOT USE for new features. Use multi-stage-schedule-generation.ts instead.
 * 
 * TODO: Remove this file after multi-stage flow is validated (after ~1 week in production)
 * 
 * ---
 * 
 * Schedule Workflow Chain (Etap 8.3-8.5)
 *
 * Flow: AI generate → validate → auto-fix → re-validate → (retry if errors and retries < max)
 *
 * Maksymalnie 3 iteracje generowania aby uniknąć infinite loops.
 */

import { generateSchedule } from '@/ai/flows/ai-schedule-generation';
import { validateSchedule } from '@/lib/validation/validator';
import { autoFixSchedule } from '@/lib/validation/auto-fix';
import { optimizeScheduleBalance } from '@/lib/optimization/balance-optimizer';
import { convertAIOutputV2ToSchedule } from '@/lib/ai-input-builder';
import type { GenerateScheduleInput } from '@/ai/flows/ai-schedule-generation';
import type { Schedule, EmployeeWithLimits } from '@/lib/types';
import type { ValidationResult, ValidationConfig } from '@/lib/validation/types';
import { logger } from '@/lib/logger';

export interface WorkflowChainResult {
  schedule: Schedule | null;
  validationResult: ValidationResult | null;
  stats: {
    iterationCount: number;
    autoFixApplied: boolean;
    autoFixedErrorCount: number;
    finalErrorCount: number;
    error?: string;
  };
  suggestions?: string;
  fixes?: any[];
  // Top-level convenience flag for UI/tests
  autoFixApplied?: boolean;
}

/**
 * Uruchamia workflow chain: AI → validate → auto-fix → [balance-optimize] → re-validate
 */
export async function runScheduleWorkflowChain(
  aiInput: GenerateScheduleInput,
  validationConfig: ValidationConfig,
  scheduleParams: any,
  employees: EmployeeWithLimits[],
  month: number,
  year: number,
  employmentLimits: any[],
  maxRetries: number = 3,
  enableBalanceOptimization: boolean = false
): Promise<WorkflowChainResult> {
  let schedule: Schedule | null = null;
  let validationResult: ValidationResult | null = null;
  let iterationCount = 0;
  let autoFixApplied = false;
  let autoFixedErrorCount = 0;
  let collectedFixes: any[] = [];

  try {
    while (iterationCount < maxRetries) {
      iterationCount++;

      const aiOutput = await generateSchedule(aiInput as any);
      if (!aiOutput || !aiOutput.schedule) {
        return {
          schedule: null,
          validationResult: null,
          stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: 0, error: 'AI nie wygenerowało grafiku' },
          suggestions: aiOutput?.optimizationSuggestions ?? undefined,
        };
      }

      // parse and convert (aiOutput.schedule może być string lub obiektem)
      try {
        let aiScheduleObj: any;
        if (typeof aiOutput.schedule === 'string') {
          aiScheduleObj = JSON.parse(aiOutput.schedule);
        } else {
          aiScheduleObj = aiOutput.schedule;
        }
        schedule = convertAIOutputV2ToSchedule(aiScheduleObj);
      } catch (e) {
        return {
          schedule: null,
          validationResult: null,
          stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: 0, error: 'Błąd parsowania AI output' },
          autoFixApplied,
          fixes: collectedFixes,
        };
      }

      // validate
      validationResult = validateSchedule(schedule as any, employees as any, [], [], validationConfig, scheduleParams, employmentLimits, month, year);
      if (validationResult.isValid) {
  return { schedule, validationResult, stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: 0 }, suggestions: aiOutput.optimizationSuggestions ?? undefined, autoFixApplied, fixes: collectedFixes };
      }

      // auto-fix
      const allErrors = [...(validationResult.criticalErrors || []), ...(validationResult.warnings || [])];
      const fixResult = autoFixSchedule(schedule as any, allErrors || []);
      if (fixResult && fixResult.fixedCount && fixResult.fixedCount > 0) {
        autoFixApplied = true;
        autoFixedErrorCount += fixResult.fixedCount;
        schedule = fixResult.schedule;
        if (fixResult.fixes) collectedFixes.push(...fixResult.fixes);

        // revalidate
        validationResult = validateSchedule(schedule as any, employees as any, [], [], validationConfig, scheduleParams, employmentLimits, month, year);
        if (validationResult.isValid) {
          return { schedule, validationResult, stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: 0 }, suggestions: aiOutput.optimizationSuggestions ?? undefined, autoFixApplied, fixes: collectedFixes };
        }
      }

      // optional balance optimization
      if (enableBalanceOptimization && schedule && validationResult.isValid === false) {
        try {
          const balanceResult = await optimizeScheduleBalance(schedule as any, employees as any, scheduleParams, employmentLimits, month, year, validationConfig, 10);
          if (balanceResult.moveCount > 0) {
            schedule = balanceResult.schedule;
            validationResult = validateSchedule(schedule as any, employees as any, [], [], validationConfig, scheduleParams, employmentLimits, month, year);
            if (validationResult.isValid) {
              return { schedule, validationResult, stats: { iterationCount, autoFixApplied, autoFixedErrorCount: autoFixedErrorCount + balanceResult.moveCount, finalErrorCount: 0 }, suggestions: aiOutput.optimizationSuggestions ?? undefined, autoFixApplied, fixes: collectedFixes };
            }
          }
        } catch (e) {
          logger.warn('Balance optimization failed:', e);
        }
      }

      // if critical errors remain and can retry, append guidance and continue
      if ((validationResult?.criticalErrors?.length || 0) > 0 && iterationCount < maxRetries) {
        const errorSummary = (validationResult?.criticalErrors || []).slice(0, 5).map(e => `${e.employeeId}: ${e.description}`).join('; ');
        if ((aiInput as any).aiGuidelines) {
          (aiInput as any).aiGuidelines = `${(aiInput as any).aiGuidelines}\n\nPoprzednia próba miała błędy: ${errorSummary}. Spróbuj je naprawić.`;
        }
        continue;
      }

      break;
    }

  return { schedule, validationResult, stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: validationResult?.criticalErrors?.length ?? 0 }, suggestions: undefined, fixes: collectedFixes, autoFixApplied };
  } catch (error) {
    logger.error('Workflow chain error:', error);
  return { schedule: null, validationResult: null, stats: { iterationCount, autoFixApplied, autoFixedErrorCount, finalErrorCount: 0, error: error instanceof Error ? error.message : 'Nieznany błąd' }, autoFixApplied, fixes: collectedFixes };
  }
}

export default runScheduleWorkflowChain;
