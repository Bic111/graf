import { describe, it, expect, jest } from '@jest/globals';
import { runScheduleWorkflowChain } from '../../src/lib/workflows/schedule-workflow-chain';
import { validateSchedule } from '../../src/lib/validation/validator';
import { autoFixSchedule } from '../../src/lib/validation/auto-fix';
import { generateSchedule } from '../../src/ai/flows/ai-schedule-generation';

// Types
interface ValidationResult {
  isValid: boolean;
  criticalErrors?: Array<{
    type: string;
    employeeId: string;
  }>;
}

interface AutoFixResult {
  schedule: any;
  fixes?: Array<{
    type: string;
    description: string;
    before: string;
    after: string;
  }>;
}

// Mock dependencies
jest.mock('../../src/lib/validation/validator');
jest.mock('../../src/lib/validation/auto-fix');
jest.mock('../../src/ai/flows/ai-schedule-generation');

const mockValidateSchedule = validateSchedule as unknown as jest.Mock;
const mockAutoFixSchedule = autoFixSchedule as unknown as jest.Mock;
const mockGenerateSchedule = generateSchedule as unknown as jest.Mock;

const mockSchedule = {
  "1": {
    "morning": { "assignedEmployeeIds": ["emp1"] },
  }
};

describe('Schedule Workflow Chain', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return valid schedule without auto-fix if validation passes on first try', async () => {
    const aiInput = {};
    const validationConfig = { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35 } as any;
    mockGenerateSchedule.mockResolvedValueOnce({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: null });
    mockValidateSchedule.mockReturnValueOnce({ isValid: true });

    const result = await runScheduleWorkflowChain(aiInput as any, validationConfig, {}, [], 1, 2025, 3, false);
    
    expect(result.schedule).toBe(mockSchedule);
    expect(result.autoFixApplied).toBe(false);
    expect(mockValidateSchedule).toHaveBeenCalledTimes(1);
    expect(mockAutoFixSchedule).not.toHaveBeenCalled();
  });

  it('should attempt auto-fix and return fixed schedule if successful', async () => {
    const input = { schedule: mockSchedule };
    const fixedSchedule = {
      "1": {
        "morning": { "assignedEmployeeIds": ["emp2"] },
      }
    };
    
    const aiInput = {};
    const validationConfig = { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35 } as any;
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: null });
    mockValidateSchedule
      .mockReturnValueOnce({ isValid: false })
      .mockReturnValueOnce({ isValid: true });

    mockAutoFixSchedule.mockReturnValueOnce({ schedule: fixedSchedule, fixedCount: 1, unfixableErrors: [] });

    const result = await runScheduleWorkflowChain(aiInput as any, validationConfig, {}, [], 1, 2025, 3, false);
    
    expect(result.schedule).toBe(fixedSchedule);
    expect(result.autoFixApplied).toBe(true);
    expect(mockValidateSchedule).toHaveBeenCalledTimes(2);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(1);
  });

  it('should stop after max retries even if validation still fails', async () => {
    const input = { schedule: mockSchedule };
    
    const aiInput = {};
    const validationConfig = { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35 } as any;
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: null });
    mockValidateSchedule.mockReturnValue({ isValid: false });
    mockAutoFixSchedule.mockReturnValue({ schedule: mockSchedule, fixedCount: 1, unfixableErrors: [] });

    const result = await runScheduleWorkflowChain(aiInput as any, validationConfig, {}, [], 1, 2025, 3, false);
    
    expect(mockValidateSchedule).toHaveBeenCalledTimes(3);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(3);
    expect(result.autoFixApplied).toBe(false);
  });

  it('should stop if auto-fix returns null or unchanged schedule', async () => {
    const input = { schedule: mockSchedule };
    
  const aiInput = {};
  const validationConfig = { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35 } as any;
  mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: null });
  mockValidateSchedule.mockReturnValue({ isValid: false });
  mockAutoFixSchedule.mockReturnValueOnce({ schedule: mockSchedule, fixedCount: 0, unfixableErrors: [] });

  const result = await runScheduleWorkflowChain(aiInput as any, validationConfig, {}, [], 1, 2025, 3, false);
    
    expect(mockValidateSchedule).toHaveBeenCalledTimes(1);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(1);
    expect(result.schedule).toBe(mockSchedule);
    expect(result.autoFixApplied).toBe(false);
  });

  it('should track and return fix details', async () => {
    const input = { schedule: mockSchedule };
    const fixedSchedule = {
      "1": {
        "morning": { "assignedEmployeeIds": ["emp2"] },
      }
    };
    
    const aiInput = {};
    const validationConfig = { dailyHoursMax: 10, weeklyHoursMax: 40, monthlyHoursMax: 160, restBetweenShifts: 11, weeklyRestPeriod: 35 } as any;
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: null });
    mockValidateSchedule
      .mockReturnValueOnce({ isValid: false, criticalErrors: [{ type: 'REST_PERIOD', employeeId: 'emp1', id: 'e1', severity: 'critical', description: 'x', date: new Date() }] })
      .mockReturnValueOnce({ isValid: true });
    mockAutoFixSchedule.mockReturnValueOnce({ schedule: fixedSchedule, fixedCount: 1, unfixableErrors: [], fixes: [{ type: 'REST_PERIOD', description: 'Naprawiono konflikt odpoczynku', before: JSON.stringify(mockSchedule, null, 2), after: JSON.stringify(fixedSchedule, null, 2) }] });

    const result = await runScheduleWorkflowChain(aiInput as any, validationConfig, {}, [], 1, 2025, 3, false);
    
    expect(result.autoFixApplied).toBe(true);
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes![0].type).toBe('REST_PERIOD');
  });
});