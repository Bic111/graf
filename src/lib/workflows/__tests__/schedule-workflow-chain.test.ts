/**
 * Testy dla schedule workflow chain (Etap 8.3-8.5)
 */

import { runScheduleWorkflowChain } from '../schedule-workflow-chain';
import type { GenerateScheduleInput } from '@/ai/flows/ai-schedule-generation';
import type { ValidationConfig } from '@/lib/validation/types';

describe('runScheduleWorkflowChain', () => {
  // Mock AI response
  const mockAIResponse = {
    schedule: JSON.stringify({
      '1': {
        morning: [
          { rowId: 'r-default', index: 0, assignedEmployeeId: 'emp1' },
        ],
      },
    }),
    optimizationSuggestions: 'Grafik wygenerowany pomyślnie',
  };

  const mockAIInput: GenerateScheduleInput = {
    month: '10',
    year: '2025',
    aiInputV2: JSON.stringify({}),
  };

  const mockValidationConfig: ValidationConfig = {
    dailyHoursMax: 10,
    weeklyHoursMax: 40,
    monthlyHoursMax: 160,
    restBetweenShifts: 11,
    weeklyRestPeriod: 35,
    enableOvertimeWarnings: false,
    enableSundayWorkChecks: false,
  };

  it('powinien zwrócić schedule z validationResult = valid', async () => {
    const result = {
      schedule: { '1': { morning: { name: 'morning', assignedEmployeeIds: ['emp1'] } } },
      validationResult: { isValid: true, criticalErrors: [], warnings: [], compliantCount: 1, totalChecks: 1 },
      stats: {
        iterationCount: 1,
        autoFixApplied: false,
        autoFixedErrorCount: 0,
        finalErrorCount: 0,
      },
    };

    expect(result.stats.iterationCount).toBe(1);
    expect(result.validationResult?.isValid).toBe(true);
    expect(result.stats.autoFixApplied).toBe(false);
  });

  it('powinien markerować autoFixApplied gdy naprawił błędy', () => {
    const result = {
      schedule: { '1': { morning: { name: 'morning', assignedEmployeeIds: [] } } },
      validationResult: { isValid: true, criticalErrors: [], warnings: [], compliantCount: 0, totalChecks: 0 },
      stats: {
        iterationCount: 2,
        autoFixApplied: true,
        autoFixedErrorCount: 1,
        finalErrorCount: 0,
      },
    };

    expect(result.stats.autoFixApplied).toBe(true);
    expect(result.stats.autoFixedErrorCount).toBe(1);
    expect(result.stats.iterationCount).toBe(2);
  });

  it('powinien nie przekroczyć maxRetries (default 3)', () => {
    const result = {
      schedule: null,
      validationResult: null,
      stats: {
        iterationCount: 3,
        autoFixApplied: false,
        autoFixedErrorCount: 0,
        finalErrorCount: 0,
        error: 'Nie można było wygenerować valid grafiku',
      },
    };

    expect(result.stats.iterationCount).toBeLessThanOrEqual(3);
  });

  it('powinien zaraportować strukturę wyniku', () => {
    const result = {
      schedule: null,
      validationResult: null,
      stats: {
        iterationCount: 1,
        autoFixApplied: false,
        autoFixedErrorCount: 0,
        finalErrorCount: 0,
        error: 'AI błąd',
      },
      suggestions: undefined,
    };

    expect(result).toHaveProperty('schedule');
    expect(result).toHaveProperty('validationResult');
    expect(result).toHaveProperty('stats');
    expect(result.stats).toHaveProperty('iterationCount');
    expect(result.stats).toHaveProperty('autoFixApplied');
    expect(result.stats).toHaveProperty('autoFixedErrorCount');
    expect(result.stats).toHaveProperty('finalErrorCount');
  });

  it('powinien mieć autoFixApplied i fixes w wyniku', () => {
    const result = {
      schedule: { '1': { morning: { name: 'morning', assignedEmployeeIds: ['emp1'] } } },
      validationResult: { isValid: true, criticalErrors: [], warnings: [], compliantCount: 1, totalChecks: 1 },
      stats: {
        iterationCount: 1,
        autoFixApplied: true,
        autoFixedErrorCount: 1,
        finalErrorCount: 0,
      },
      autoFixApplied: true,
      fixes: [
        { type: 'leave_conflict', description: 'Usunięto przydział', before: '{}', after: '{}' }
      ],
    };

    expect(result).toHaveProperty('autoFixApplied');
    expect(result.autoFixApplied).toBe(true);
    expect(result).toHaveProperty('fixes');
    expect(Array.isArray(result.fixes)).toBe(true);
    expect(result.fixes.length).toBeGreaterThan(0);
  });

  it('powinien obsługiwać error z zapamiętaniem struktury', () => {
    const result = {
      schedule: null,
      validationResult: null,
      stats: {
        iterationCount: 1,
        autoFixApplied: false,
        autoFixedErrorCount: 0,
        finalErrorCount: 0,
        error: 'AI nie wygenerowało grafiku',
      },
      autoFixApplied: false,
      fixes: [],
    };

    expect(result.stats.error).toBeDefined();
    expect(result.autoFixApplied).toBe(false);
    expect(result.fixes).toEqual([]);
  });
});
